import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  OWNERS_NOTE,
  buildDemoIntakePayload,
} from "@/components/marketing/demo-intake-payload";

const read = (file: string) =>
  fs.readFileSync(path.resolve(process.cwd(), file), "utf8");

const base = {
  name: "  Test Person ",
  email: " Test@Example.com ",
  website: "example-management.com",
};

// Fields the /api/onboarding zod schema accepts (app/api/onboarding/route.ts).
const SCHEMA_KEYS = [
  "companyName",
  "websiteUrl",
  "propertyType",
  "primaryContactName",
  "primaryContactEmail",
  "selectedModules",
  "currentVendor",
];

describe("book-demo intake payload", () => {
  it("never sets biggestPainPoint, which the day-4 nurture email quotes to the prospect", () => {
    const owners = buildDemoIntakePayload({
      ...base,
      variant: "owners",
      selected: new Set(),
    });
    const topics = buildDemoIntakePayload({
      ...base,
      variant: "default",
      selected: new Set(["topic:attribution", "topic:ownerReport", "chatbot"]),
    });
    for (const payload of [owners, topics]) {
      expect(JSON.parse(JSON.stringify(payload))).not.toHaveProperty(
        "biggestPainPoint",
      );
      expect(Object.keys(payload).every((k) => SCHEMA_KEYS.includes(k))).toBe(
        true,
      );
    }
  });

  it("sends the owners variant with no modules and an internal note", () => {
    const payload = buildDemoIntakePayload({
      ...base,
      variant: "owners",
      // A stray selection must not leak into the owners payload.
      selected: new Set(["chatbot", "topic:attribution"]),
    });
    expect(payload).toEqual({
      companyName: "Example Management",
      websiteUrl: "https://example-management.com",
      propertyType: "RESIDENTIAL",
      primaryContactName: "Test Person",
      primaryContactEmail: "test@example.com",
      selectedModules: [],
      currentVendor: OWNERS_NOTE,
    });
    expect(OWNERS_NOTE.length).toBeLessThanOrEqual(200);
  });

  it("strips display-only topics from the module keys and names them in the note", () => {
    const payload = buildDemoIntakePayload({
      ...base,
      variant: "default",
      selected: new Set(["topic:attribution", "topic:ownerReport", "chatbot"]),
    });
    expect(payload.selectedModules).toEqual(["chatbot"]);
    expect(payload.currentVendor).toBe(
      "Demo request: wants to see Ad attribution and lease matching; Monday owner report",
    );
    expect(payload.currentVendor?.length).toBeLessThanOrEqual(200);
  });

  it("omits the note when no display-only topic was picked", () => {
    const payload = buildDemoIntakePayload({
      ...base,
      variant: "default",
      selected: new Set(["chatbot"]),
    });
    expect(JSON.parse(JSON.stringify(payload))).not.toHaveProperty(
      "currentVendor",
    );
  });

  // The note is safe in `currentVendor` only while nothing prospect-facing
  // reads that field. These fail if someone starts quoting it.
  it("keeps currentVendor out of every prospect-facing email", () => {
    expect(read("app/api/cron/intake-nurture/route.ts")).not.toContain(
      "currentVendor",
    );

    const emails = read("lib/email/onboarding-emails.ts");
    const agencyStart = emails.indexOf(
      "export async function notifyAgencyOfIntake",
    );
    const agencyEnd = emails.indexOf("export async function", agencyStart + 1);
    expect(agencyStart).toBeGreaterThan(-1);
    expect(agencyEnd).toBeGreaterThan(agencyStart);
    const outsideAgencyEmail =
      emails.slice(0, agencyStart) + emails.slice(agencyEnd);
    expect(outsideAgencyEmail).not.toContain("currentVendor");

    expect(read("lib/integrations/slack.ts")).not.toContain("currentVendor");
  });
});
