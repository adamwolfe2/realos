"use client";

import * as React from "react";
import Cal from "@calcom/embed-react";
import { Check, ArrowRight, ArrowLeft, Loader2 } from "lucide-react";
import { MODULE_CATALOG } from "@/components/intake/constants";
import type { IntakeModules } from "@/components/intake/types";
import { parseCalSlug } from "./cal-demo-modal";

// ---------------------------------------------------------------------------
// DemoQualifyWizard — the /book-demo flow.
//
//   Step 1  Who you are: name, email, property website.
//   Step 2  What would move the needle: feature cards (multi-select from
//           the same MODULE_CATALOG the sales intake uses).
//   Step 3  Inline Cal.com embed — Norman's booking link
//           (NEXT_PUBLIC_CAL_BOOK_URL), prefilled with name + email.
//
// On Step 2 → 3 we POST /api/onboarding, which writes an IntakeSubmission
// (visible in /admin/intakes), fires the Slack ping, and emails the
// prospect — so the lead is captured with their feature interests even if
// they never complete the booking. Company name is derived from the
// website domain; the call is where details get filled in.
// ---------------------------------------------------------------------------

type Step = 1 | 2 | 3;

const demoModuleKeys = new Set<keyof IntakeModules>([
  "website",
  "leadCapture",
  "chatbot",
  "seo",
  "referrals",
]);
const demoModules = MODULE_CATALOG.filter(({ key }) => demoModuleKeys.has(key));

// Display-only topics shown first on step 2. They are not module keys (the
// shared MODULE_CATALOG has no attribution or owner-report entry and
// /api/onboarding drops unknown keys), so a selection is sent in the
// existing free-text `biggestPainPoint` field, which the admin intake queue
// and the ops email already show.
const extraTopics = [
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

const topics: ReadonlyArray<{ key: string; label: string; desc: string }> = [
  ...extraTopics,
  ...demoModules.map((m) => ({
    key: m.key as string,
    label: m.label,
    desc:
      m.key === "leadCapture"
        ? "Collect renter inquiries through popups and inline forms."
        : m.desc,
  })),
];

// "owners" is the /book-demo?door=new-doors variant for management firms:
// company website instead of property website, no topic step, and the
// intake row says the call is about LinkedIn connection counts.
export type DemoWizardVariant = "default" | "owners";

const OWNERS_NOTE =
  "Win new owners: call to review LinkedIn connection counts (from /win-new-doors).";

// "telegraph-commons.com" → "Telegraph Commons". Best-effort display name
// for the IntakeSubmission row; the admin queue needs SOMETHING readable
// and we deliberately keep the form at three fields.
function companyNameFromWebsite(raw: string): string {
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

function normalizeWebsiteUrl(raw: string): string | undefined {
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

export function DemoQualifyWizard({
  variant = "default",
}: {
  variant?: DemoWizardVariant;
}) {
  const owners = variant === "owners";
  const [step, setStep] = React.useState<Step>(1);
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [website, setWebsite] = React.useState("");
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const calSlug = parseCalSlug(process.env.NEXT_PUBLIC_CAL_BOOK_URL);

  const step1Valid =
    name.trim().length >= 2 &&
    /.+@.+\..+/.test(email.trim()) &&
    website.trim().length >= 4;

  function toggleModule(key: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  async function submitAndAdvance() {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: companyNameFromWebsite(website),
          websiteUrl: normalizeWebsiteUrl(website) ?? "",
          propertyType: "RESIDENTIAL",
          primaryContactName: name.trim(),
          primaryContactEmail: email.trim().toLowerCase(),
          selectedModules: owners
            ? []
            : Array.from(selected).filter((k) => !k.startsWith("topic:")),
          biggestPainPoint: owners ? OWNERS_NOTE : wantsToSee(selected),
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(data.error ?? "Could not save your answers. Try again.");
        return;
      }
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
    } finally {
      setSubmitting(false);
    }
  }

  // ── Step 3: the booking ─────────────────────────────────────────────
  if (step === 3) {
    return (
      <div key="step-3" className="ls-page-fade">
        <StepHeader
          step={3}
          steps={owners ? [1, 3] : [1, 2, 3]}
          title="Pick a time"
          subtitle={
            owners
              ? "15 minutes on your LinkedIn connection counts. No payment before the call."
              : "15 minutes, focused on exactly what you picked."
          }
        />
        {calSlug ? (
          <div
            className="overflow-hidden rounded-[6px] border"
            style={{ borderColor: "#E2E8F0", minHeight: 560 }}
          >
            <Cal
              calLink={calSlug}
              style={{ width: "100%", height: "100%", minHeight: 560 }}
              config={{
                layout: "month_view",
                name: name.trim(),
                email: email.trim().toLowerCase(),
              }}
            />
          </div>
        ) : (
          // Env var missing (preview builds) — never strand the prospect.
          <div
            className="rounded-[6px] border p-8 text-center"
            style={{ borderColor: "#E2E8F0" }}
          >
            <p className="text-[15px] font-semibold" style={{ color: "#1E2A3A" }}>
              Your answers are in.
            </p>
            <p className="mt-2 text-[13px]" style={{ color: "#64748B" }}>
              Scheduling is temporarily unavailable. We&apos;ll email you at{" "}
              <span className="font-medium">{email.trim()}</span> to set up
              the call.
            </p>
          </div>
        )}
      </div>
    );
  }

  // ── Step 2: feature cards ───────────────────────────────────────────
  if (step === 2) {
    return (
      <div key="step-2" className="ls-page-fade">
        <StepHeader
          step={2}
          title="What would you like to see?"
          subtitle="Choose one or more topics for your demo."
        />
        <div className="ls-stagger grid grid-cols-1 gap-3 sm:grid-cols-2">
          {topics.map((m) => {
            const active = selected.has(m.key);
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => toggleModule(m.key)}
                aria-pressed={active}
                className="rounded-[4px] border p-4 text-left transition-all"
                style={{
                  borderColor: active ? "#0f62fe" : "#E2E8F0",
                  backgroundColor: active ? "#EFF6FF" : "#FFFFFF",
                  boxShadow: active
                    ? "0 0 0 1px #0f62fe inset"
                    : "none",
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className="text-[14px] font-semibold"
                    style={{ color: "#1E2A3A" }}
                  >
                    {m.label}
                  </span>
                  <span
                    className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors"
                    style={{
                      borderColor: active ? "#0f62fe" : "#CBD5E1",
                      backgroundColor: active ? "#0f62fe" : "#FFFFFF",
                    }}
                  >
                    {active ? (
                      <Check className="h-3 w-3" style={{ color: "#FFFFFF" }} />
                    ) : null}
                  </span>
                </div>
                <p
                  className="mt-1.5 text-[12.5px] leading-relaxed"
                  style={{ color: "#64748B" }}
                >
                  {m.desc}
                </p>
              </button>
            );
          })}
        </div>

        {error ? (
          <p className="mt-3 text-[13px]" style={{ color: "#DC2626" }}>
            {error}
          </p>
        ) : null}

        <div className="mt-6 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setStep(1)}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium"
            style={{ color: "#64748B" }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
          <button
            type="button"
            onClick={submitAndAdvance}
            disabled={submitting || selected.size === 0}
            className="btn-primary gap-2 disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : null}
            Next, pick a time
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // ── Step 1: contact + property ──────────────────────────────────────
  return (
    <div key="step-1" className="ls-page-fade">
      <StepHeader
        step={1}
        steps={owners ? [1, 3] : [1, 2, 3]}
        title="Tell us who you are"
        subtitle={
          owners
            ? "Enter your details, then pick a time."
            : "Enter your details, choose what to see, then pick a time."
        }
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!step1Valid) return;
          if (owners) void submitAndAdvance();
          else setStep(2);
        }}
        className="grid grid-cols-1 gap-4"
      >
        <WizardField
          label="Your name"
          value={name}
          onChange={setName}
          placeholder="Jordan Smith"
          type="text"
          autoComplete="name"
        />
        <WizardField
          label="Work email"
          value={email}
          onChange={setEmail}
          placeholder="you@company.com"
          type="email"
          autoComplete="email"
        />
        <WizardField
          label={owners ? "Company website" : "Property website"}
          value={website}
          onChange={setWebsite}
          placeholder={owners ? "e.g. yourcompany.com" : "e.g. telegraphcommons.com"}
          type="text"
          autoComplete="url"
        />
        {error ? (
          <p className="text-[13px]" style={{ color: "#DC2626" }}>
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={!step1Valid || submitting}
          className="mt-1 btn-primary gap-2 disabled:opacity-50"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {owners ? "Next, pick a time" : "Next"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}

// Selected display-only topics as one line for the intake row, or undefined
// when none were picked (the field is optional in the API schema).
function wantsToSee(selected: ReadonlySet<string>): string | undefined {
  const labels = extraTopics.filter((t) => selected.has(t.key)).map((t) => t.label);
  return labels.length > 0 ? `Wants to see: ${labels.join("; ")}` : undefined;
}

function StepHeader({
  step,
  steps = [1, 2, 3],
  title,
  subtitle,
}: {
  step: Step;
  steps?: Step[];
  title: string;
  subtitle: string;
}) {
  return (
    <div className="mb-6">
      <div className="mb-3 flex items-center gap-1.5">
        {steps.map((s) => (
          // Each bar FILLS left-to-right as its step is reached, instead of
          // the old instant color swap.
          <span
            key={s}
            className="h-1 w-8 overflow-hidden rounded-full"
            style={{ backgroundColor: "#E2E8F0" }}
          >
            <span
              className="block h-full w-full origin-left rounded-full transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
              style={{
                backgroundColor: "#0f62fe",
                transform: s <= step ? "scaleX(1)" : "scaleX(0)",
              }}
            />
          </span>
        ))}
      </div>
      <h2
        className="text-[22px] font-semibold tracking-[-0.01em]"
        style={{ color: "#1E2A3A" }}
      >
        {title}
      </h2>
      <p className="mt-1 text-[13.5px]" style={{ color: "#64748B" }}>
        {subtitle}
      </p>
    </div>
  );
}

function WizardField({
  label,
  value,
  onChange,
  placeholder,
  type,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  type: string;
  autoComplete: string;
}) {
  return (
    <label className="block">
      <span
        className="mb-1.5 block text-[12px] font-semibold uppercase tracking-[0.08em]"
        style={{ color: "#475569" }}
      >
        {label}
      </span>
      <input
        type={type}
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        maxLength={200}
        className="h-11 w-full rounded-[2px] border px-3 text-[14px] outline-none transition-colors focus:border-[#0f62fe] focus-visible:ring-2 focus-visible:ring-[#0f62fe]/30"
        style={{
          borderColor: "#CBD5E1",
          color: "#1E2A3A",
          backgroundColor: "#FFFFFF",
        }}
      />
    </label>
  );
}
