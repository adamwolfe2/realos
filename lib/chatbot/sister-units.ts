import type { Listing, Property } from "@prisma/client";
import { tool, type TextStreamPart, type ToolSet } from "ai";
import { z } from "zod";
import { isProtectedTopic } from "@/lib/self-improve/proposal";

// ---------------------------------------------------------------------------
// Sister-property suggestions. When the building a visitor is chatting with
// doesn't have what they want, the bot may point them to open homes at the
// SAME org's other buildings.
//
// Code does the matching, the model only asks and phrases. With every home
// pasted into the prompt, Haiku offered $3,095 on a $3,000 budget, misread
// $4,395 as $4,495 and skipped homes that fit. find_homes returns at most 3
// rows that already satisfy bedrooms, rent and move-in, and only looks past
// the current building when nothing there fits.
//
// Callers pass properties already loaded through the org relation, which is
// the tenant boundary. Never hand this rows fetched any other way.
// ---------------------------------------------------------------------------

type SisterListing = Pick<
  Listing,
  | "unitType"
  | "unitNumber"
  | "bedrooms"
  | "bathrooms"
  | "squareFeet"
  | "priceCents"
  | "isAvailable"
  | "availableFrom"
  | "lastSyncedAt"
  | "description"
>;

export type SisterProperty = Pick<
  Property,
  "id" | "name" | "addressLine1" | "city"
> & { listings: SisterListing[] };

export type SisterContact = {
  propertyId: string;
  primaryCtaUrl: string | null;
  phoneNumber: string | null;
};

const DAY_MS = 86_400_000;
// The AppFolio sync runs hourly. Anything older is a building that stopped
// syncing, and its rents can't be quoted on another building's website.
const MAX_SYNC_AGE_MS = 3 * DAY_MS;
// Below this a "3 bed at $1,500" row is one bed's rent, not the apartment's.
const MIN_CENTS_PER_BEDROOM = 90_000;
// A vacant home isn't held for someone moving in further out than this, and a
// pre-lease term doesn't fit someone moving in this long before it starts.
const MOVE_IN_WINDOW_MS = 75 * DAY_MS;
const MAX_MATCHES = 3;

// Per-bed and per-room rows are advertised with the WHOLE unit's bedroom count
// ("502 Room 1 Bed A", 3 bed, $942), so they'd read as impossibly cheap
// apartments. "Single Occupancy" is a whole studio and stays.
const ROOM_NAME =
  /\b(?:room|bed\s+[a-z]{1,2}|single(?!\s+occupancy)|doubles?|triples?|quads?|shared|test)\b/i;
// "307B", "216 - A", "302 - C2": a bed inside a unit. "212-21" is a unit.
const BED_SUFFIX = /^\d+\s*-?\s*[a-z]\d?$/i;
const PLACEHOLDER_NAME = /^0+$/;
// ponytail: wording rules from SG's real AppFolio rows (2026-12-02). Err on the
// side of hiding a unit; add a phrase here when a new kind slips through.
const NOT_DIRECT_LEASE =
  /lease\s*-?\s*take\s*-?\s*over|\bsub-?(?:let|lease)\b|priority application|application only|reach out (?:directly )?to the (?:tenant|resident)|(?:female|male)s?\s+only/i;
// Leased by term ("Prelease 2B/2B 2027-2028", "Spring 5bed 2027"): AppFolio's
// available date on these is stale or empty, the name carries the real term.
const TERM_NAME = /pre-?\s?leas|\b20\d\d\b|\b(?:spring|summer|fall)\b/i;

export function isQuotableSisterUnit(l: SisterListing, now: Date): boolean {
  const name = `${l.unitType ?? ""} ${l.unitNumber ?? ""}`;
  const unit = l.unitNumber?.trim() ?? "";
  return (
    l.isAvailable &&
    l.bedrooms != null &&
    l.priceCents != null &&
    l.priceCents >= MIN_CENTS_PER_BEDROOM * Math.max(1, l.bedrooms) &&
    l.lastSyncedAt != null &&
    now.getTime() - l.lastSyncedAt.getTime() <= MAX_SYNC_AGE_MS &&
    !ROOM_NAME.test(name) &&
    !BED_SUFFIX.test(unit) &&
    !PLACEHOLDER_NAME.test(unit) &&
    !NOT_DIRECT_LEASE.test(`${name} ${l.description ?? ""}`)
  );
}

const isTermUnit = (l: SisterListing) => TERM_NAME.test(l.unitNumber ?? "");

// "Spring 2027" starts in January, any other named year is an academic year
// starting in August. null = the name gives no year.
function termStart(l: SisterListing): Date | null {
  const name = l.unitNumber ?? "";
  const year = name.match(/\b(20\d\d)\b/)?.[1];
  if (!year) return null;
  return new Date(Date.UTC(Number(year), /\bspring\b/i.test(name) ? 0 : 7, 15));
}

function fitsMoveIn(l: SisterListing, moveIn: Date | null, now: Date): boolean {
  if (!moveIn) return true;
  if (isTermUnit(l)) {
    const start = termStart(l);
    return start
      ? Math.abs(start.getTime() - moveIn.getTime()) <= MOVE_IN_WINDOW_MS
      : moveIn.getTime() - now.getTime() > MOVE_IN_WINDOW_MS;
  }
  const ready = Math.max(now.getTime(), l.availableFrom?.getTime() ?? 0);
  return (
    ready <= Math.max(moveIn.getTime(), now.getTime()) + DAY_MS &&
    moveIn.getTime() - ready <= MOVE_IN_WINDOW_MS
  );
}

function availability(l: SisterListing, now: Date): string {
  if (isTermUnit(l)) {
    const start = termStart(l);
    if (!start) return "pre-leasing for a later term, start date to confirm with the team";
    const year = start.getUTCFullYear();
    return start.getUTCMonth() === 0
      ? `leasing for the Spring ${year} term, exact dates to confirm with the team`
      : `pre-leasing for the ${year} to ${year + 1} school year, exact dates to confirm with the team`;
  }
  if (!l.availableFrom) return "open now on our list, move-in date to confirm with the team";
  if (l.availableFrom <= now) return "available now";
  return `available ${l.availableFrom.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}`;
}

const dollars = (cents: number) =>
  `$${Math.round(cents / 100).toLocaleString("en-US")}`;
const homeType = (bedrooms: number) =>
  bedrooms === 0 ? "studio" : `${bedrooms} bedroom`;

// A preview host is an unlaunched draft site; send people to the phone instead.
function tourPath(c: SisterContact | undefined): string {
  const url = c?.primaryCtaUrl?.trim();
  const publicUrl =
    url && /^https:\/\//.test(url) && !/^https:\/\/[^/]+\.vercel\.app(?:[/:]|$)/.test(url)
      ? url
      : null;
  const parts = [publicUrl, c?.phoneNumber?.trim() || null].filter(Boolean);
  return parts.length ? parts.join(" or ") : "our leasing team sets it up";
}

export type SisterQuery = {
  bedrooms: number;
  maxRent?: number;
  moveIn?: string;
  // The visitor asked about the other buildings: skip the current one.
  otherBuildingsOnly?: boolean;
};

type Home = { property: SisterProperty; listing: SisterListing };

/** Null when the org has nothing to suggest besides the current building. */
export function createSisterUnits(
  properties: SisterProperty[],
  currentPropertyId: string,
  contacts: SisterContact[],
  now: Date = new Date(),
) {
  const current = properties.find((p) => p.id === currentPropertyId);
  if (!current) return null;
  const contactById = new Map(contacts.map((c) => [c.propertyId, c]));
  const homes: Home[] = properties.flatMap((property) =>
    property.listings
      .filter((l) => isQuotableSisterUnit(l, now))
      .map((listing) => ({ property, listing })),
  );
  const isHere = (h: Home) => h.property.id === currentPropertyId;
  const sisterHomes = homes.filter((h) => !isHere(h));
  if (sisterHomes.length === 0) return null;

  const render = ({ property: p, listing: l }: Home) => ({
    building: p.name,
    address:
      [p.addressLine1, p.city].filter(Boolean).join(", ") ||
      "not listed, do not guess a street or city",
    home: [
      homeType(l.bedrooms ?? 0),
      l.bathrooms ? `${l.bathrooms} bath` : null,
      l.squareFeet ? `${l.squareFeet} sq ft` : null,
    ]
      .filter(Boolean)
      .join(", "),
    rent: `${dollars(l.priceCents ?? 0)} a month`,
    availability: availability(l, now),
    tour: tourPath(contactById.get(p.id)),
  });

  // Same city first, homes open now before later terms, then cheapest.
  const rank = (a: Home, b: Home) => {
    const far = (h: Home) =>
      current.city != null && h.property.city === current.city ? 0 : 1;
    const later = (h: Home) => (isTermUnit(h.listing) ? 1 : 0);
    return (
      far(a) - far(b) ||
      later(a) - later(b) ||
      (a.listing.priceCents ?? 0) - (b.listing.priceCents ?? 0)
    );
  };

  function find(q: SisterQuery) {
    const parsed = q.moveIn ? new Date(`${q.moveIn}T00:00:00Z`) : null;
    const moveIn = parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
    const maxCents = q.maxRent != null ? q.maxRent * 100 : Infinity;
    const sized = homes
      .filter((h) => !(q.otherBuildingsOnly && isHere(h)))
      .filter((h) => h.listing.bedrooms === q.bedrooms)
      .filter((h) => fitsMoveIn(h.listing, moveIn, now))
      .sort(rank);
    const fits = sized.filter((h) => (h.listing.priceCents ?? 0) <= maxCents);

    const here = fits.filter(isHere);
    if (here.length > 0) {
      return {
        where: `at ${current!.name}, this building`,
        matches: here.slice(0, MAX_MATCHES).map(render),
      };
    }
    const seen = new Set<string>();
    const matches = fits
      .filter((h) => !isHere(h))
      // One per building: three choices, not three units down one hallway.
      .filter((h) => !seen.has(h.property.id) && seen.add(h.property.id))
      .slice(0, MAX_MATCHES);
    if (matches.length > 0) {
      return {
        where: q.otherBuildingsOnly
          ? "at our other buildings, as asked"
          : `at our other buildings, ${current!.name} has no match on today's list`,
        matches: matches.map(render),
      };
    }

    const cheapest = [...sized].sort(
      (a, b) => (a.listing.priceCents ?? 0) - (b.listing.priceCents ?? 0),
    )[0];
    return {
      where: q.otherBuildingsOnly
        ? "no match at our other buildings on today's list"
        : "no match at any building on today's list",
      matches: [],
      closest:
        cheapest && Number.isFinite(maxCents)
          ? {
              ...render(cheapest),
              doesNotFitBecause: `${dollars((cheapest.listing.priceCents ?? 0) - maxCents)} a month over their budget`,
            }
          : null,
    };
  }

  const buildings = [...new Set(sisterHomes.map((h) => h.property))]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(
      (p) =>
        `- ${p.name}, ${p.city ?? "city not listed, do not guess"}. Tours: ${tourPath(contactById.get(p.id))}`,
    )
    .join("\n");

  const prompt = `

OUR OTHER BUILDINGS (same leasing company):
${buildings}
Today is ${now.toISOString().slice(0, 10)}.

HOW TO USE find_homes (checks whole apartments at ${current.name} first, then at our other buildings):
- Call it in EVERY reply where the visitor names or changes an apartment size (studio, 1 bedroom, 2 bedroom...), a budget or a move-in date for one, including your first reply. The size alone is enough, budget and date are optional. Never judge yourself whether a rent fits a budget, and never ask permission to look or say you will check without calling it.
- Keep using the size, budget and date they gave earlier in the chat until they change them.
- Do not call it for questions about a private room, a shared room or a bed. Answer those from the facts above.
- If they ask what our other buildings have, set otherBuildingsOnly. If they gave no size yet, name a few buildings from the list above and ask what size they want.
- Call it without writing any text first.
- Offer only homes it returns, with the building, city, rent and availability exactly as returned. ${current.name} always comes first: when its matches are here, talk about those and do not mention other buildings. When the matches are elsewhere, say plainly that you don't see a fit here, give the matches in connected sentences, then ask one question that narrows it down.
- If it returns no matches, say you don't see one on today's list and offer to have the team check. You may mention "closest" if there is one, only together with how it misses.
- When they like one or ask to tour, give THAT building's tour link or phone from the list above, exactly as written. ${current.name}'s link, phone and email only book ${current.name}. Do not hold the tour back until they share contact info.
- A private or shared room in a dorm or shared suite is NOT a studio or a one-bedroom apartment. If they want a whole apartment and ${current.name} only rents rooms, say that plainly. Saying a home type isn't offered here is fine. Claiming ${current.name} is full or sold out is still forbidden.
- You know nothing else about the other buildings. No amenities, neighborhoods, distances, pet rules, parking or furnishing claims. Say the team can confirm those.
- Only a home size, rent or date THEY state is a reason to bring up other buildings, never who they are or who they live with.`;

  const tools = {
    find_homes: tool({
      description:
        "Find up to 3 open whole apartments that fit the visitor's stated size, budget and move-in date. Checks this building first, then the leasing company's other buildings.",
      inputSchema: z.object({
        bedrooms: z.number().int().min(0).max(10).describe("Bedrooms wanted. 0 = studio."),
        maxRent: z.number().positive().max(100_000).optional().describe("Monthly budget in dollars, only if the visitor stated one."),
        moveIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Move-in date YYYY-MM-DD, only if stated. For a month alone use its last day."),
        otherBuildingsOnly: z.boolean().optional().describe("True only when the visitor asks about our other buildings."),
      }),
      execute: async (q) => find(q),
    }),
  };

  return { prompt, tools, find };
}

/**
 * Text written before and after a tool call arrives as two blocks that the
 * text stream glues together ("...for you.We have"). Put a break between them.
 */
export function separateTextBlocks<T extends ToolSet>() {
  return () => {
    let wroteText = false;
    let needsBreak = false;
    return new TransformStream<TextStreamPart<T>, TextStreamPart<T>>({
      transform(part, controller) {
        if (part.type === "text-start") needsBreak = wroteText;
        if (part.type === "text-delta" && part.text) {
          controller.enqueue(needsBreak ? { ...part, text: `\n\n${part.text}` } : part);
          needsBreak = false;
          wroteText = true;
          return;
        }
        controller.enqueue(part);
      },
    });
  };
}

const PERSONAL_TOPIC =
  /\b(?:toddler|baby|babies|newborn|wife|husband|spouse|partner|single (?:mom|mother|dad|father|parent)|\d{1,2}[\s-]*(?:years?[\s-]*old|yo)|old(?:er)?|retired|foreign|international|muslim|jewish|christian|hindu|catholic)\b/i;
const HOME_NEED =
  /\bstudios?\b|\bbed(?:room)?s?\b|\b\d\s*(?:br|bd|b\/)|\$\s*\d|\b\d,?\d{3}\b|\bbudget\b|\bother (?:building|propert|location|place)/i;

/**
 * Fair housing: a message about who the visitor is ("I have a toddler, is this
 * right for me?") must never be answered with another building. The prompt says
 * so, the model still did it, so on those turns it isn't given the option.
 * Stating a size, budget or asking about other buildings turns it back on.
 */
export function maySuggestSisters(message: string): boolean {
  const personal = isProtectedTopic(message) || PERSONAL_TOPIC.test(message);
  return !personal || HOME_NEED.test(message);
}

// ponytail: env allowlist of org ids, off for everyone by default. Move to a
// TenantSiteConfig column with a portal toggle once a second client wants it.
export function sisterUnitsEnabled(orgId: string): boolean {
  return (process.env.CHATBOT_SISTER_UNITS_ORG_IDS ?? "")
    .split(",")
    .some((id) => id.trim() === orgId);
}
