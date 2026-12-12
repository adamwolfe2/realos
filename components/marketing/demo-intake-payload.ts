// ---------------------------------------------------------------------------
// The /book-demo wizard's POST body for /api/onboarding, as a pure function
// so it can be unit-tested without a server (the local env points at the
// production database).
//
// Where the internal note goes, and why (2026-12-11):
// The wizard needs to tell ops what the prospect asked for (the owners
// variant, or the display-only topics). It must NOT use `biggestPainPoint`:
// the day-4 nurture email (app/api/cron/intake-nurture/route.ts) quotes that
// field back to the prospect as "You mentioned ... as your biggest
// challenge". The note goes in `currentVendor` instead, an existing optional
// string (max 200) in the route's schema that is only ever read by:
//   - app/api/onboarding/route.ts            saves it, passes it to the ops email
//   - lib/email/onboarding-emails.ts         notifyAgencyOfIntake (internal ops inbox)
//   - app/admin/intakes/[id]/page.tsx        the admin intake detail page
// No prospect-facing email, cron or Slack message reads it. The test in
// __tests__/demo-intake-payload.test.ts fails if that stops being true.
// The admin row is labelled "Current vendor", so every note starts with
// "Demo request:" to make clear it is not a vendor name.
// ---------------------------------------------------------------------------

/**
 * "owners" is the /book-demo?door=new-doors variant for management firms:
 * company website instead of property website, no topic step.
 */
export type DemoWizardVariant = "default" | "owners";

/**
 * Display-only topics shown first on step 2. They are not module keys (the
 * shared MODULE_CATALOG has no attribution or owner-report entry and
 * /api/onboarding drops unknown keys), so a selection travels in the note.
 */
export const extraTopics = [
  {
    key: "topic:attribution",
    label: "Ad attribution and lease matching",
    desc: "See which Google and Meta campaigns produced signed leases in your PMS.",
  },
  {
    key: "topic:ownerReport",
    label: "Monday owner report",
    desc: "A weekly report for owners: leads, tours and leases traced to source.",
  },
] as const;

const NOTE_PREFIX = "Demo request:";

export const OWNERS_NOTE = `${NOTE_PREFIX} Win new owners, call to review LinkedIn connection counts (from /win-new-doors).`;

// "telegraph-commons.com" → "Telegraph Commons". Best-effort display name
// for the IntakeSubmission row; the admin queue needs SOMETHING readable
// and we deliberately keep the form at three fields.
export function companyNameFromWebsite(raw: string): string {
  try {
    const host = new URL(raw.startsWith("http") ? raw : `https://${raw}`)
      .hostname;
    const label = host.replace(/^www\./, "").split(".")[0] ?? host;
    const words = label.split(/[-_]+/).filter(Boolean);
    if (words.length === 0) return host;
    return words
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  } catch {
    return raw.trim() || "Unknown";
  }
}

export function normalizeWebsiteUrl(raw: string): string | undefined {
  const t = raw.trim();
  if (!t) return undefined;
  const candidate = t.startsWith("http") ? t : `https://${t}`;
  try {
    new URL(candidate);
    return candidate;
  } catch {
    return undefined;
  }
}

// The ops note, or undefined when there is nothing to say (the field is
// optional in the API schema, and JSON.stringify drops undefined).
function opsNote(
  variant: DemoWizardVariant,
  selected: ReadonlySet<string>,
): string | undefined {
  if (variant === "owners") return OWNERS_NOTE;
  const labels = extraTopics
    .filter((t) => selected.has(t.key))
    .map((t) => t.label);
  return labels.length > 0
    ? `${NOTE_PREFIX} wants to see ${labels.join("; ")}`
    : undefined;
}

export type DemoIntakePayload = {
  companyName: string;
  websiteUrl: string;
  propertyType: "RESIDENTIAL";
  primaryContactName: string;
  primaryContactEmail: string;
  selectedModules: string[];
  currentVendor?: string;
};

export function buildDemoIntakePayload(input: {
  variant: DemoWizardVariant;
  name: string;
  email: string;
  website: string;
  selected: ReadonlySet<string>;
}): DemoIntakePayload {
  const { variant, name, email, website, selected } = input;
  return {
    companyName: companyNameFromWebsite(website),
    websiteUrl: normalizeWebsiteUrl(website) ?? "",
    propertyType: "RESIDENTIAL",
    primaryContactName: name.trim(),
    primaryContactEmail: email.trim().toLowerCase(),
    selectedModules:
      variant === "owners"
        ? []
        : Array.from(selected).filter((k) => !k.startsWith("topic:")),
    currentVendor: opsNote(variant, selected),
  };
}
