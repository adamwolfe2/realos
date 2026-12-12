// ---------------------------------------------------------------------------
// Canonical sample portfolio for every public marketing illustration.
//
// One property (Student Central (Sample), Berkeley, CA) plus two sister
// buildings in the same metro. Every artifact and walkthrough screen reads
// from here so the numbers add up everywhere: leads, tours, applications,
// leases, spend, cost per lease and occupancy. __tests__/sample-portfolio
// pins the arithmetic. Marketing math is invented on purpose and always
// labelled "Sample data"; the real proof asset is Telegraph Commons.
//
// LeaseStack tracks ads. It never manages ads or makes creative, so no
// insight in this file asks the operator to produce or refresh creative.
// ---------------------------------------------------------------------------

export const SAMPLE_PROPERTY = {
  name: "Student Central (Sample)",
  shortName: "Student Central",
  city: "Berkeley, CA",
  initials: "SC",
  units: 96,
  leased: 87,
  onNotice: 3,
  rentRollK: 168.4,
} as const;

/** Occupancy as a whole percent (87 of 96 = 91%). */
export const SAMPLE_OCCUPANCY_PCT = Math.round(
  (SAMPLE_PROPERTY.leased / SAMPLE_PROPERTY.units) * 100,
);

export type SamplePortfolioBuilding = {
  name: string;
  location: string;
  units: number;
  leased: number;
  trend: "up" | "down" | "flat";
  tag?: string;
};

/** Student Central plus two sister sample buildings, all in Berkeley. */
export const SAMPLE_PORTFOLIO: SamplePortfolioBuilding[] = [
  {
    name: SAMPLE_PROPERTY.shortName,
    location: SAMPLE_PROPERTY.city,
    units: SAMPLE_PROPERTY.units,
    leased: SAMPLE_PROPERTY.leased,
    trend: "up",
    tag: "Sample",
  },
  { name: "Ashby Flats", location: "Berkeley, CA", units: 64, leased: 58, trend: "flat" },
  { name: "Channing Lofts", location: "Berkeley, CA", units: 48, leased: 41, trend: "up" },
];

export type SampleChannelKey = "google" | "meta" | "organic" | "referral" | "direct";

export type SampleChannel = {
  key: SampleChannelKey;
  label: string;
  /** Short label used in dense tables. */
  short: string;
  leads: number;
  tours: number;
  applications: number;
  leases: number;
  /** Tracked media spend, trailing 28 days. null = no media spend. */
  spend: number | null;
};

/**
 * Trailing 28 days, first-touch attribution. Zillow and Apartments.com are
 * not tracked (see SAMPLE_NOT_TRACKED); walk-ins land under Direct.
 */
export const SAMPLE_CHANNELS: SampleChannel[] = [
  { key: "google", label: "Google Ads", short: "Google Ads", leads: 60, tours: 12, applications: 4, leases: 2, spend: 2880 },
  { key: "meta", label: "Meta", short: "Meta", leads: 45, tours: 7, applications: 2, leases: 1, spend: 2700 },
  { key: "organic", label: "Organic search", short: "Organic", leads: 30, tours: 6, applications: 3, leases: 1, spend: null },
  { key: "referral", label: "Resident referral", short: "Referral", leads: 17, tours: 3, applications: 1, leases: 0, spend: null },
  { key: "direct", label: "Direct / brand", short: "Direct", leads: 16, tours: 3, applications: 1, leases: 0, spend: null },
];

/** Sources the product cannot see yet. Shown as "not tracked", never with numbers. */
export const SAMPLE_NOT_TRACKED = ["Zillow", "Apartments.com"] as const;

/** How the same 168 leads arrived (capture method, not first-touch source). */
export const SAMPLE_CAPTURE = [
  { label: "Site form", leads: 71 },
  { label: "Chatbot", leads: 58 },
  { label: "Pop-up", leads: 39 },
] as const;

/** Fixed en-US so server and browser render the same text (no hydration mismatch). */
export const fmt = (n: number) => n.toLocaleString("en-US");

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export const SAMPLE_TOTALS = {
  leads: sum(SAMPLE_CHANNELS.map((c) => c.leads)),
  tours: sum(SAMPLE_CHANNELS.map((c) => c.tours)),
  applications: sum(SAMPLE_CHANNELS.map((c) => c.applications)),
  leases: sum(SAMPLE_CHANNELS.map((c) => c.leases)),
  spend: sum(SAMPLE_CHANNELS.map((c) => c.spend ?? 0)),
  visitors: 12480,
  organicSessions: 4780,
};

/** The 28 days before the window above. */
export const SAMPLE_PRIOR = { leads: 147, tours: 29, leases: 2, spend: 5936 };

/** Percent change, rounded to a whole percent. */
export const pctChange = (now: number, prior: number) =>
  Math.round(((now - prior) / prior) * 100);

export const SAMPLE_DELTAS = {
  leads: pctChange(SAMPLE_TOTALS.leads, SAMPLE_PRIOR.leads), // 14
  tours: pctChange(SAMPLE_TOTALS.tours, SAMPLE_PRIOR.tours), // 7
  spend: pctChange(SAMPLE_TOTALS.spend, SAMPLE_PRIOR.spend), // -6
};

/** All-in: tracked media spend divided by every lease, organic included. */
export const SAMPLE_COST_PER_LEASE = Math.round(SAMPLE_TOTALS.spend / SAMPLE_TOTALS.leases);
export const SAMPLE_PRIOR_COST_PER_LEASE = Math.round(SAMPLE_PRIOR.spend / SAMPLE_PRIOR.leases);

export const costPerLead = (c: SampleChannel) => (c.spend === null ? null : Math.round(c.spend / c.leads));
export const costPerTour = (c: SampleChannel) => (c.spend === null ? null : Math.round(c.spend / c.tours));
export const costPerChannelLease = (c: SampleChannel) =>
  c.spend === null || c.leases === 0 ? null : Math.round(c.spend / c.leases);

export const channel = (key: SampleChannelKey) => {
  const c = SAMPLE_CHANNELS.find((x) => x.key === key);
  if (!c) throw new Error(`Unknown sample channel: ${key}`);
  return c;
};

/**
 * Whole-percent shares that always sum to 100 (largest remainder), so the
 * bars and labels never show 101%.
 */
export function wholeShares(values: number[]): number[] {
  const total = sum(values);
  const raw = values.map((v) => (v / total) * 100);
  const floors = raw.map(Math.floor);
  let left = 100 - sum(floors);
  const order = raw
    .map((r, i) => ({ i, rem: r - Math.floor(r) }))
    .sort((a, b) => b.rem - a.rem);
  for (const { i } of order) {
    if (left <= 0) break;
    floors[i] += 1;
    left -= 1;
  }
  return floors;
}

export const SAMPLE_LEAD_SHARES = wholeShares(SAMPLE_CHANNELS.map((c) => c.leads));

/** Meta cost per tour in the prior 28 days; rose 22% to the current figure. */
export const SAMPLE_META_COST_PER_TOUR_PRIOR = 316;
export const SAMPLE_META_COST_PER_TOUR_RISE = pctChange(
  costPerTour(channel("meta")) ?? 0,
  SAMPLE_META_COST_PER_TOUR_PRIOR,
);

/** Weekend chatbot conversations vs tours they booked, trailing 28 days. */
export const SAMPLE_WEEKEND = { chats: 11, tours: 2 };

/** One sample week (Mon Nov 30 to Sun Dec 6, 2026), inside the 28 days. */
export const SAMPLE_WEEK = {
  label: "Week 49 · Mon Nov 30 → Sun Dec 6",
  leads: 41,
  tours: 8,
  applications: 3,
  leases: 1,
};

/**
 * Tracking-style insights. Each one points at a number the dashboard shows
 * and asks the operator to review it. None asks for creative or ad changes
 * made by LeaseStack.
 */
export const SAMPLE_INSIGHTS = {
  metaCostPerTour: `Meta cost per tour rose ${SAMPLE_META_COST_PER_TOUR_RISE}%: $${costPerTour(channel("meta"))} vs $${costPerTour(channel("google"))} on Google Ads. Review the budget split.`,
  missingSource: `${channel("direct").tours} of ${SAMPLE_TOTALS.tours} tours have no source. Walk-ins and portal inquiries are not tracked, so log the source at the front desk.`,
  weekend: `${SAMPLE_WEEKEND.tours} of ${SAMPLE_WEEKEND.chats} weekend chats booked a tour. Review the weekend tour hours.`,
} as const;
