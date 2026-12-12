// ---------------------------------------------------------------------------
// /start chooser logic. Pure: three answers in, an ordered path of doors out.
//
//   need   picks the first door
//   role   decides whether the management-company door belongs in the path
//          at all (it is only for people who manage buildings for owners)
//   size   decides the entry: self-serve for small portfolios, a demo for
//          five or more properties (portfolio pricing)
//
// Covered by __tests__/start-recommend.test.ts.
// ---------------------------------------------------------------------------

export const NEEDS = ["proof", "leads", "owners"] as const;
export const ROLES = ["own", "manage", "both"] as const;
export const SIZES = ["one", "few", "many"] as const;

export type Need = (typeof NEEDS)[number];
export type Role = (typeof ROLES)[number];
export type Size = (typeof SIZES)[number];
export type Answers = { need?: Need; role?: Role; size?: Size };

export type Recommendation = {
  /** Doors in the order to open them. The first is the recommendation. */
  path: Need[];
  /** True when the visitor asked for the owners door but only fills their own buildings. */
  redirected: boolean;
  entry: "self-serve" | "demo";
};

/** Query-string values are untrusted: accept only a known answer. */
export function parseAnswer<T extends string>(
  value: string | string[] | undefined,
  allowed: readonly T[],
): T | undefined {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : undefined;
}

export function recommend({ need, role, size }: Answers): Recommendation | null {
  if (!need) return null;

  const managesForOwners = role === "manage" || role === "both";
  const redirected = need === "owners" && role === "own";
  const first: Need = redirected ? "proof" : need;

  const rest = NEEDS.filter(
    (door) => door !== first && (door !== "owners" || managesForOwners),
  );

  return {
    path: [first, ...rest],
    redirected,
    entry: size === "many" ? "demo" : "self-serve",
  };
}
