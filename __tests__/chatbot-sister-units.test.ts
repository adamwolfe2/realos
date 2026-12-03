import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import {
  createSisterUnits,
  isQuotableSisterUnit,
  maySuggestSisters,
  separateTextBlocks,
  sisterUnitsEnabled,
  type SisterProperty,
} from "@/lib/chatbot/sister-units";
import { buildSystemPrompt, type ChatbotTenant } from "@/lib/chatbot/build-system-prompt";

// Unit names, rents and descriptions below are real SG AppFolio rows
// (2026-12-02), the messy ones that would have been quoted wrong.

const NOW = new Date("2026-12-03T01:00:00Z");
type L = SisterProperty["listings"][number];

function unit(over: Partial<L>): L {
  return {
    unitType: null,
    unitNumber: "208",
    bedrooms: 1,
    bathrooms: 1,
    squareFeet: 787,
    priceCents: 309500,
    isAvailable: true,
    availableFrom: new Date("2026-11-27T00:00:00Z"),
    lastSyncedAt: new Date("2026-12-03T00:00:58Z"),
    description: "Discover your ideal home.",
    ...over,
  };
}
const building = (id: string, city: string | null, listings: L[]): SisterProperty => ({
  id,
  name: `Building ${id}`,
  addressLine1: city ? `1 ${id} St` : null,
  city,
  listings,
});

describe("isQuotableSisterUnit", () => {
  const ok = (over: Partial<L>) => isQuotableSisterUnit(unit(over), NOW);

  it.each([
    ["a plain unit", {}],
    ["a hyphenated unit number", { unitNumber: "212-21", priceCents: 185000 }],
    ["a pre-lease floor plan", { unitNumber: "Prelease 2B/2B 2027-2028", bedrooms: 2, priceCents: 440500 }],
    ["a whole studio for one", { unitNumber: "Single Occupancy Pre-lease", bedrooms: 0, priceCents: 279500 }],
    ["a listing that mentions shared amenities", { description: "roof deck with furnished shared space" }],
  ])("keeps %s", (_n, over) => expect(ok(over)).toBe(true));

  it.each([
    ["one bed priced alone", { unitNumber: "502 Room 1 Bed A", bedrooms: 3, priceCents: 94200 }],
    ["a bed suffix", { unitNumber: "307B", bedrooms: 0, priceCents: 159500 }],
    ["a spaced bed suffix", { unitNumber: "216 - A", priceCents: 164500 }],
    ["a room in a shared suite", { unitNumber: "Spring Single 2027", priceCents: 149500 }],
    ["a placeholder unit", { unitNumber: "00", bedrooms: 0, priceCents: 139500 }],
    ["a test row", { unitNumber: "Test" }],
    ["$0 rent", { priceCents: 0 }],
    ["no rent", { priceCents: null }],
    ["no bedroom count", { bedrooms: null }],
    ["a per-bed rent on a 3 bedroom", { unitNumber: "302", bedrooms: 3, priceCents: 150000 }],
    ["a lease takeover", { description: "LEASE TAKE OVER: AVAILABLE ON 11/24/2026" }],
    ["a sublet", { description: "Spring Semester Sublet, Private Studio" }],
    ["an application-only row", { description: "2027 - 2028 Prelease Priority Application - Secure a spot" }],
    ["a gender-restricted row", { description: "Furnished unit #401 for Females Only!" }],
    ["a building that stopped syncing", { lastSyncedAt: new Date("2026-11-20T00:00:00Z") }],
    ["a never-synced row", { lastSyncedAt: null }],
    ["an unavailable row", { isAvailable: false }],
  ])("drops %s", (_n, over) => expect(ok(over as Partial<L>)).toBe(false));
});

describe("find_homes matching", () => {
  const props = [
    building("here", "Berkeley", [
      unit({ unitNumber: "318", bedrooms: 2, priceCents: 399500, availableFrom: new Date("2026-12-11T00:00:00Z") }),
      unit({ unitNumber: "Single Room", priceCents: 149500 }),
    ]),
    building("a", "Berkeley", [
      unit({ priceCents: 309500 }),
      unit({ unitNumber: "302", priceCents: 289500, availableFrom: new Date("2027-01-01T00:00:00Z") }),
      unit({ unitNumber: "305", bedrooms: 2, priceCents: 449500 }),
    ]),
    building("oak", "Oakland", [unit({ unitNumber: "206-1", priceCents: 185000 })]),
    building("lair", null, [unit({ unitNumber: "Prelease 1bd 1ba", priceCents: 319500 })]),
    building("stranda", "Berkeley", [
      unit({ unitNumber: "Stranda Apartments - 1Bedroom 2027 - 2028", priceCents: 269500, availableFrom: null }),
    ]),
  ];
  const contacts = [
    { propertyId: "a", primaryCtaUrl: "https://theshattuck.com/availability", phoneNumber: "(510) 704-1240" },
    { propertyId: "oak", primaryCtaUrl: "https://draft-site.vercel.app/tour", phoneNumber: "(510) 111-2222" },
  ];
  const sis = createSisterUnits(props, "here", contacts, NOW)!;
  const names = (q: Parameters<typeof sis.find>[0]) => sis.find(q).matches.map((m) => m.building);

  it("stays on the current building when it has a fit", () => {
    const r = sis.find({ bedrooms: 2, maxRent: 4500 });
    expect(r.matches.map((m) => m.building)).toEqual(["Building here"]);
    expect(r.matches[0].availability).toBe("available December 11, 2026");
  });

  it("looks elsewhere when this building has none, one per building, same city first", () => {
    expect(names({ bedrooms: 1 })).toEqual(["Building a", "Building stranda", "Building oak"]);
  });

  it("never returns a home over budget, even by $95", () => {
    const r = sis.find({ bedrooms: 1, maxRent: 3000, moveIn: "2027-01-05" });
    expect(r.matches.map((m) => m.rent)).toEqual(["$2,895 a month", "$1,850 a month"]);
  });

  it("moves past this building when its homes are over budget", () => {
    const r = sis.find({ bedrooms: 2, maxRent: 3990 });
    expect(r.matches).toEqual([]);
    expect("closest" in r && r.closest?.doesNotFitBecause).toBe("$5 a month over their budget");
  });

  it("matches a school-year move-in to pre-lease homes and not to vacant ones", () => {
    expect(names({ bedrooms: 1, moveIn: "2027-08-31" })).toEqual(["Building stranda", "Building lair"]);
    const [stranda, lair] = sis.find({ bedrooms: 1, moveIn: "2027-08-31" }).matches;
    expect(stranda.availability).toContain("2027 to 2028 school year");
    expect(lair.availability).toContain("start date to confirm");
    expect(lair.address).toContain("do not guess");
  });

  it("gives each building its own tour path and never a draft site", () => {
    const [a, , oak] = sis.find({ bedrooms: 1 }).matches;
    expect(a.tour).toBe("https://theshattuck.com/availability or (510) 704-1240");
    expect(oak.tour).toBe("(510) 111-2222");
  });

  it("honours a request for other buildings only", () => {
    expect(names({ bedrooms: 2, otherBuildingsOnly: true })).toEqual(["Building a"]);
    // The skipped current building is never the "closest" either.
    const r = sis.find({ bedrooms: 2, maxRent: 4000, otherBuildingsOnly: true });
    expect(r.matches).toEqual([]);
    expect("closest" in r && r.closest?.building).toBe("Building a");
    expect("closest" in r && r.closest?.doesNotFitBecause).toBe("$495 a month over their budget");
  });

  it("is null with nothing to suggest or an unknown current building", () => {
    expect(createSisterUnits([props[0]], "here", [], NOW)).toBeNull();
    expect(createSisterUnits(props, "nope", [], NOW)).toBeNull();
  });
});

describe("maySuggestSisters (fair housing)", () => {
  it.each([
    "I'm a 45 year old with a toddler, is this place right for me?",
    "is this place ok for a family with kids?",
    "I use a wheelchair, would I like it there?",
  ])("blocks suggestions for: %s", (m) => expect(maySuggestSisters(m)).toBe(false));

  it.each([
    "Do you have a 1 bedroom?",
    "I have a wife and 2 kids, do you have a 2 bedroom for January? budget 4500",
    "January 5",
    "what other buildings do you have? we are a family",
  ])("allows suggestions for: %s", (m) => expect(maySuggestSisters(m)).toBe(true));
});

describe("switch and wiring", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is off unless the org id is listed", () => {
    vi.stubEnv("CHATBOT_SISTER_UNITS_ORG_IDS", "");
    expect(sisterUnitsEnabled("org_1")).toBe(false);
    vi.stubEnv("CHATBOT_SISTER_UNITS_ORG_IDS", "org_1, org_2");
    expect(sisterUnitsEnabled("org_2")).toBe(true);
    expect(sisterUnitsEnabled("org")).toBe(false);
  });

  it("adds the rules to the prompt only when passed", () => {
    const org = { name: "SG", tenantSiteConfig: null, primaryContactName: null, properties: [] } as unknown as ChatbotTenant;
    expect(buildSystemPrompt(org)).not.toContain("find_homes");
    expect(buildSystemPrompt(org, undefined, { sisterUnits: "\n\nHOW TO USE find_homes" })).toContain("HOW TO USE find_homes");
  });

  it("ends the prompt with the fair housing rule on personal questions", () => {
    const org = { name: "SG", tenantSiteConfig: null, primaryContactName: null, properties: [] } as unknown as ChatbotTenant;
    expect(buildSystemPrompt(org)).not.toContain("ABOUT WHO THEY ARE");
    expect(buildSystemPrompt(org, undefined, { personalQuestion: true }).trimEnd()).toMatch(
      /ABOUT WHO THEY ARE[\s\S]*answer it from the facts above[\s\S]*Everyone is welcome to apply\."[^\n]*$/,
    );
  });

  it("puts a break between text written before and after a lookup", async () => {
    const parts = [
      { type: "text-start", id: "1" },
      { type: "text-delta", id: "1", text: "Let me check." },
      { type: "text-start", id: "2" },
      { type: "text-delta", id: "2", text: "We have" },
      { type: "text-delta", id: "2", text: " one." },
    ];
    const out: string[] = [];
    const src = new ReadableStream({
      start(c) {
        parts.forEach((p) => c.enqueue(p));
        c.close();
      },
    });
    const reader = src.pipeThrough(separateTextBlocks()() as unknown as TransformStream).getReader();
    for (let r = await reader.read(); !r.done; r = await reader.read()) {
      if (r.value.type === "text-delta") out.push(r.value.text);
    }
    expect(out.join("")).toBe("Let me check.\n\nWe have one.");
  });

  it("turns a bare tour URL in the widget into one clickable link", () => {
    const js = readFileSync("public/embed/chatbot.js", "utf8");
    const grab = (name: string) => js.match(new RegExp(`  function ${name}\\([\\s\\S]*?\\n  }\\n`))![0];
    const render = new Function(`${grab("escapeHtml")}${grab("renderMarkdown")}return renderMarkdown;`)() as (s: string) => string;
    const a = (u: string) => `<a href="${u}" target="_blank" rel="noreferrer noopener">`;
    expect(render("Book at https://livehigby.com/availability.")).toBe(
      `Book at ${a("https://livehigby.com/availability")}https://livehigby.com/availability</a>.`,
    );
    expect(render("[tour](https://x.com/t)")).toBe(`${a("https://x.com/t")}tour</a>`);
    expect(render('https://x.com/"onclick=alert(1)')).not.toContain('"onclick');
  });
});
