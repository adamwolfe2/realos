import "server-only";
import { prisma } from "@/lib/db";
import { campaignLeadKeys, sourceFromCampaignKey } from "@/lib/integrations/ad-lead-source";
import { attributionColumns, attributionFromReportedSource } from "@/lib/attribution/touch";
import {
  AuditAction,
  BackendPlatform,
  LeadMatchDecisionStatus,
  LeadMatchMethod,
  LeadSource,
  LeadStatus,
  Prisma,
} from "@prisma/client";
import {
  appfolioRestClient,
  fetchAllPages,
  fetchAppfolioV1Showings,
  mapLeadPayload,
  mapListingPayload,
  mapTenantPayload,
  mapResidentPayload,
  mapLeasePayload,
  mapDelinquencyPayload,
  mapWorkOrderPayload,
  mapPropertyPayload,
  mapApplicationPayload,
  mapShowingPayload,
  type MappedLead,
  type MappedTenant,
  type MappedResident,
  type MappedLease,
  type MappedWorkOrder,
  type MappedApplication,
  type MappedShowing,
} from "./appfolio";
import {
  endLeasesAbsentFromRentRoll,
  INACTIVE_SWEEP_LIMIT,
  isVacantUnitRow,
  markResidentsAbsentFromDirectoryPast,
  pullIsComplete,
} from "./appfolio-lease-sweep";
import { classifyProperty } from "@/lib/properties/marketable";
import {
  markUnseenListingsUnavailable,
  refreshPropertyListingDenorm,
  startsListing,
} from "./appfolio-listing-denorm";
// Prisma's insensitive `equals` is an unescaped ILIKE: `_`/`%` in an email
// would act as wildcards and merge two different applicants. AGENTS.md rule.
import { escapeLikePattern } from "@/lib/leads/find-by-email";
import {
  buildLeadMatchIndex,
  LEAD_STATUSES_BELOW_SIGNED,
  type LeadMatchIndex,
} from "@/lib/leads/lead-lease-link";
import {
  evaluateResidentLeadMatch,
  type OutcomeMatchEvaluation,
  type OutcomeMatchMethod,
} from "@/lib/leads/outcome-match-policy";

// Lead.sourceDetail for leads this sync creates from an AppFolio application.
export const APPFOLIO_APPLICATION_SOURCE = "AppFolio application";

// ---------------------------------------------------------------------------
// AppFolio REST sync worker.
//
// Runs three v2 reports (leads, tenants, units), each wrapped so one
// failure doesn't kill the whole sync. Idempotent via the compound unique
// indexes on (orgId, externalSystem, externalId) for Lead and
// (propertyId, backendListingId) for Listing — see prisma/schema.prisma.
//
// Date windows:
//   - first sync (lastSyncAt null) or fullBackfill === true  → last 90 days
//   - incremental (lastSyncAt set)                            → since lastSyncAt
//
// AppFolio v2 reports we use:
//   - guest_cards      — individual leads (per-row inquiry)
//   - tenant_directory — tenants (for SIGNED attribution)
//   - unit_directory   — units / listings
//
// `prospect_source_tracking` looks like a leads report but is actually an
// aggregate ROLLUP by source (one row per source with counts). Useless
// for individual-lead upserts.
//
// Tours / showings are NOT a v2 report — they live as a v1 CRUD entity
// (/api/v1/showings.json). Tour bookings already arrive via the Cal.com
// webhook at /api/intake/[id]/cal-booked, so we don't pull them from
// AppFolio at all.
// ---------------------------------------------------------------------------

const EXTERNAL_SYSTEM = "appfolio";
// Window for the initial full-backfill on a fresh connection. Pre-fix
// this was 90 days, which routinely exceeded Vercel's 5-min function
// timeout for tenants with >500 residents (8 report endpoints × 90
// days = a lot of pages). Dropping to 30 days fits comfortably in
// the budget while still giving every dashboard meaningful historical
// data. Operators who want deeper history can re-run a manual sync
// with an explicit `since` later; the incremental sync (default code
// path) only walks the most-recent window anyway.
const DEFAULT_BACKFILL_DAYS = 30;
// Wider one-time catch-up window for a date-windowed phase when it recovers
// from a skip/failure (applications, leads, showings, work orders). The global
// lastSyncAt has long since advanced past the records we never synced, so 30
// days isn't enough to reclaim the backlog. Idempotent upserts make
// over-fetching cheap; once recovered, incremental syncs take over. Decided
// records older than ~6 months aren't actionable, so 180 days is a safe ceiling.
const PHASE_RECOVERY_BACKFILL_DAYS = 180;
// Per org; the cron runs several orgs at once against one Neon pool (max 10).
const LISTING_WRITE_CONCURRENCY = 4;

export type AppfolioSyncStats = {
  leadsUpserted: number;
  toursUpserted: number;
  tenantsMatched: number;
  listingsUpserted: number;
  // Listings that dropped out of a complete unit_directory pull.
  listingsMarkedUnavailable: number;
  // New phases
  propertiesUpserted: number;
  residentsUpserted: number;
  leasesUpserted: number;
  // Leases set ENDED because they left a complete rent_roll pull.
  leasesEnded: number;
  residentsMovedOut: number;
  workOrdersUpserted: number;
  delinquenciesUpdated: number;
  applicationsUpserted: number;
  // Rows that resolved to a KNOWN Property (not null — that's the existing
  // unmatchedNoProperty/residentsNoProperty/leasesNoProperty path) whose
  // lifecycle isn't ACTIVE — i.e. the client hasn't set up that building
  // (IMPORTED) or curated it out (EXCLUDED). See lib/properties/marketable.ts.
  // Counted, not silently dropped, across the leads/applications/residents/
  // leases phases.
  skippedInactiveProperty: number;
  warnings: string[];
};

export type AppfolioSyncResult = {
  ok: boolean;
  stats: AppfolioSyncStats;
  error?: string;
};

/**
 * Resolve an AppFolio property id (or list of candidate ids) to a LOCAL
 * Property id, using the externalId->localId map built in Phase 0.
 *
 * CRITICAL multi-property invariant: in a portfolio with more than one
 * property we NEVER guess. If no candidate id matches, we return null and let
 * the caller decide — skip + warn (applications, residents, leases, work
 * orders, which require a property) or fall back to an org-level row (leads).
 * Guessing "the first property" here would silently file a lease/application/
 * resident under the WRONG building, corrupting per-property nesting across
 * the portfolio. The convenience fallback only applies when the org has
 * exactly ONE AppFolio property (nothing to mis-assign to). This mirrors the
 * unit_directory phase, which already refused to guess.
 */
export function resolveAppfolioPropertyId(
  propertyByExternalId: Map<string, string>,
  externalIds: string[],
): string | null {
  for (const eid of externalIds) {
    const hit = propertyByExternalId.get(eid);
    if (hit) return hit;
  }
  if (propertyByExternalId.size === 1) {
    return propertyByExternalId.values().next().value ?? null;
  }
  return null;
}

/**
 * True only when propertyId resolved to a KNOWN property whose lifecycle
 * isn't ACTIVE (IMPORTED = not launched yet, EXCLUDED = curated-out junk
 * sub-record — see lib/properties/marketable.ts). A null propertyId (the
 * resolver found nothing) is a different, pre-existing skip path each phase
 * already has (unmatchedNoProperty / residentsNoProperty / leasesNoProperty)
 * — this only tightens the "resolved to a real but not-yet-launched/excluded
 * property" case that used to sync unconditionally.
 *
 * SG Real Estate audit (2026-08-01): AppFolio syncs the whole portfolio
 * account-wide, so leads/applications/residents/leases for the 766 of 929
 * (leads) and ~791 of 895 (applications) EXCLUDED/IMPORTED sub-records were
 * landing in the DB and inflating every downstream report.
 */
export function isInactiveAppfolioProperty(
  propertyId: string | null,
  lifecycleByPropertyId: Map<string, string>,
): boolean {
  return propertyId != null && lifecycleByPropertyId.get(propertyId) !== "ACTIVE";
}

/**
 * Whether a property belongs to the operator's configured AppFolio property
 * group. Used to scope Phase 0 discovery (and therefore every downstream
 * phase, via resolveAppfolioPropertyId).
 *
 * Rules:
 *  - No filter configured → always matches (sync the whole portfolio).
 *  - Property has no group label → kept, so a filter can never silently drop
 *    every property when AppFolio omits the group on a row.
 *  - Otherwise case-insensitive exact match.
 */
export function propertyMatchesGroupFilter(
  propertyGroup: string | null,
  filter: string | null | undefined,
): boolean {
  if (!filter) return true;
  if (!propertyGroup) return true;
  return propertyGroup.toLowerCase() === filter.toLowerCase();
}

/**
 * Decide where this run's date window starts.
 *
 * Three reasons to pull the wide backfill window instead of the cheap
 * incremental one:
 *  - `fullBackfill` — explicit caller request (fresh connection).
 *  - no `lastSyncAt` — first ever run, there is no watermark to resume from.
 *  - `backfillRequestedAt` — an operator promoted a property to ACTIVE. Every
 *    phase declined that building's records while it was IMPORTED/EXCLUDED,
 *    and the watermark has already advanced past them, so resuming
 *    incrementally would leave the newly-enabled building permanently empty.
 *
 * Extracted from runAppfolioSync (a closure-scoped monolith that needs a full
 * REST client + prisma mock to drive) purely so this branch is directly
 * testable — getting it wrong is silent, and shows up as a customer's
 * building rendering zeroes rather than as an error.
 */
export function resolveSyncWindowStart(
  now: Date,
  input: {
    fullBackfill?: boolean;
    lastSyncAt: Date | null;
    backfillRequestedAt: Date | null;
    // Phase 0 just linked an ACTIVE, operator-created Property to its
    // AppFolio record (orphan adoption). Its history sits before lastSyncAt,
    // same as an IMPORTED->ACTIVE promotion, so it needs the wide window too.
    adoptedActiveProperty?: boolean;
  },
): Date {
  const wide = new Date(
    now.getTime() - DEFAULT_BACKFILL_DAYS * 24 * 60 * 60 * 1000,
  );
  if (input.fullBackfill) return wide;
  if (input.backfillRequestedAt != null) return wide;
  if (input.adoptedActiveProperty) return wide;
  if (!input.lastSyncAt) return wide;
  return input.lastSyncAt;
}

/**
 * Where-clauses (tried in order) for adopting an operator-created Property
 * that has no AppFolio id yet. Name first, then street address. Empty when
 * the AppFolio row is a classifier-excluded sub-record (parking, storage,
 * placeholder): those share the real building's address and must never
 * claim it.
 */
export function orphanAdoptionMatches(
  mapped: { name: string | null; addressLine1: string | null },
  classification: { excluded: boolean },
): Prisma.PropertyWhereInput[] {
  if (classification.excluded) return [];
  const matches: Prisma.PropertyWhereInput[] = [];
  // Insensitive `equals` is an unescaped ILIKE: escape `_`/`%` so "Unit_A"
  // can't adopt an operator's "UnitXA" building.
  if (mapped.name) {
    matches.push({ name: { equals: escapeLikePattern(mapped.name), mode: "insensitive" } });
  }
  if (mapped.addressLine1) {
    matches.push({
      addressLine1: { equals: escapeLikePattern(mapped.addressLine1), mode: "insensitive" },
    });
  }
  return matches;
}

export async function runAppfolioSync(
  orgId: string,
  options: { fullBackfill?: boolean; retrySkipped?: boolean } = {}
): Promise<AppfolioSyncResult> {
  const stats: AppfolioSyncStats = {
    leadsUpserted: 0,
    toursUpserted: 0,
    tenantsMatched: 0,
    listingsUpserted: 0,
    listingsMarkedUnavailable: 0,
    propertiesUpserted: 0,
    residentsUpserted: 0,
    leasesUpserted: 0,
    leasesEnded: 0,
    residentsMovedOut: 0,
    workOrdersUpserted: 0,
    delinquenciesUpdated: 0,
    applicationsUpserted: 0,
    skippedInactiveProperty: 0,
    warnings: [],
  };

  const integration = await prisma.appFolioIntegration.findUnique({
    where: { orgId },
  });
  if (!integration) {
    return {
      ok: false,
      stats,
      error: "AppFolio integration not configured for this org",
    };
  }
  const hasRestCreds = Boolean(
    integration.clientIdEncrypted &&
      (integration.clientSecretEncrypted || integration.apiKeyEncrypted)
  );
  if (!hasRestCreds || !integration.instanceSubdomain) {
    return {
      ok: false,
      stats,
      error:
        "AppFolio credentials missing. Configure subdomain, clientId, and clientSecret.",
    };
  }

  const now = new Date();
  const toDate = now;
  // A pending backfill request means an operator promoted a property to
  // ACTIVE since the last run. Every phase skipped that building's records
  // while it was IMPORTED/EXCLUDED, and the incremental window (`since
  // lastSyncAt`) has already moved past them — so without widening here,
  // the newly-enabled building stays empty forever. Captured before any
  // phase runs so the clear-on-success check below can detect a request
  // that arrived DURING this run.
  const backfillRequestedAt = integration.backfillRequestedAt;
  let fromDate = resolveSyncWindowStart(now, {
    fullBackfill: options.fullBackfill,
    lastSyncAt: integration.lastSyncAt,
    backfillRequestedAt,
  });

  // Concurrency guard. If a sync is already in flight + started less
  // than 10 min ago, no-op instead of racing a second one. The
  // StaleOnLoadTrigger can fire from multiple tabs in rapid succession;
  // without this guard we'd start parallel syncs that fight over the
  // integration row's syncStatus and double-write the same upserts.
  // Older "syncing" rows are presumed stuck (Vercel function timeouts)
  // and get steamrolled by the new run.
  //
  // When the guard fires we now return ok:false with an explicit message.
  // Previously we returned ok:true with empty stats which rendered as
  // "Synced 0 leads, 0 tenants, 0 listings" — making operators think
  // their AppFolio account was empty when reality was just "another sync
  // is already running, please wait".
  const STUCK_AFTER_MS = 10 * 60 * 1000;
  if (
    integration.syncStatus === "syncing" &&
    integration.syncStartedAt &&
    Date.now() - integration.syncStartedAt.getTime() < STUCK_AFTER_MS
  ) {
    const elapsedSec = Math.round(
      (Date.now() - integration.syncStartedAt.getTime()) / 1000,
    );
    return {
      ok: false,
      stats,
      error: `Another sync is already running (${elapsedSec}s elapsed). Wait for it to finish, or click Clear stuck sync if it's been more than 10 minutes.`,
    };
  }

  // Sweep stuck rows BEFORE marking ours as in-flight. A row in
  // syncStatus='syncing' with syncStartedAt > 10 min ago is a killed
  // Vercel function; clear it so this run starts from a clean slate.
  if (
    integration.syncStatus === "syncing" &&
    (!integration.syncStartedAt ||
      Date.now() - integration.syncStartedAt.getTime() >= STUCK_AFTER_MS)
  ) {
    await prisma.appFolioIntegration
      .update({
        where: { orgId },
        data: {
          syncStatus: "error",
          syncStartedAt: null,
          lastError: "Previous sync timed out — auto-cleared.",
        },
      })
      .catch(() => undefined);
  }

  // Mark sync as started + capture the wall-clock start time. The UI
  // reads syncStartedAt to (a) compute real elapsed time across page
  // navigations and (b) detect stuck syncs (>10 min) as failures rather
  // than letting them sit forever.
  const syncStartedAt = new Date();
  await prisma.appFolioIntegration.update({
    where: { orgId },
    data: {
      syncStatus: "syncing",
      syncStartedAt,
      lastError: null,
    },
  });

  let client;
  try {
    client = appfolioRestClient(integration);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    await prisma.appFolioIntegration.update({
      where: { orgId },
      data: {
        syncStatus: "error",
        syncStartedAt: null,
        lastError: message,
      },
    });
    return { ok: false, stats, error: message };
  }

  const properties = await prisma.property.findMany({
    where: { orgId, backendPlatform: BackendPlatform.APPFOLIO },
    select: {
      id: true,
      backendPropertyId: true,
      backendPropertyGroup: true,
    },
  });
  const propertyByExternalId = new Map<string, string>();
  for (const p of properties) {
    if (p.backendPropertyId) propertyByExternalId.set(p.backendPropertyId, p.id);
  }

  // Resolve an AppFolio property id to a local Property. Reads
  // propertyByExternalId at call time (Phase 0 may add entries after this
  // block). Never guesses in a multi-property portfolio — see
  // resolveAppfolioPropertyId. Callers that require a property skip+warn on
  // null; the leads phase treats null as an org-level lead.
  const resolvePropertyId = (externalIds: string[]): string | null =>
    resolveAppfolioPropertyId(propertyByExternalId, externalIds);

  let topLevelError: string | null = null;
  // Resilience: track per-phase completion separately from row counts. A
  // phase that runs the request to completion (even with 0 rows) counts as
  // "the connector worked" — the integration goes back to idle. But we
  // only advance lastSyncAt to "now" when *every* phase completed, so a
  // partial failure doesn't shrink the failed phase's window forever on
  // subsequent incremental syncs.
  let phasesCompleted = 0;
  // Skipped phases are tracked separately from completed so we never
  // lie about health. Pre-fix the auto-skipped branch did
  // `phasesCompleted += 1` which made the writer think 8/8 phases ran
  // — masking persistent failures (SG Real Estate's leads phase had
  // been "all phases completed" for 20 days while guest_cards 404'd).
  let phasesSkipped = 0;
  // 10 = properties + leads + applications + showings + tenants + units +
  // residents + leases + work orders + delinquencies. Bumped from 9 → 10
  // on 2026-06-01 when showings (v1 CRUD) was added.
  const totalPhases = 10;

  // Persistent per-phase failure tracking. Stored in lastSyncStats as a
  // map of { phaseName: { consecutiveFailures, firstFailedAt, lastError,
  // skipped, lastRetryAttemptAt } }. After 3 consecutive failures we
  // mark the phase as "skipped" and the next sync skips it entirely
  // instead of repeatedly hitting AppFolio with a request we know will
  // 404. Auto-retry is attempted weekly via the cron (see
  // app/api/cron/appfolio-sync/route.ts) so a transient AppFolio
  // outage doesn't pin a phase as broken forever.
  const PHASE_SKIP_THRESHOLD = 3;
  type PhaseFailureState = {
    consecutiveFailures: number;
    firstFailedAt: string;
    lastError: string;
    skipped?: boolean;
    // "unsupported" = report isn't on this account's AppFolio plan (404 /
    // "not a valid report") — permanent, never auto-retried. "transient" =
    // a recoverable failure that the weekly retry should re-attempt.
    reason?: "transient" | "unsupported";
    lastRetryAttemptAt?: string;
  };
  // Defensive parsing — a malformed prior payload (manual DB edit,
  // schema drift) could give us NaN or undefined values that bypass
  // the skip threshold forever. Zod-validate the shape, default to
  // empty on any parse failure.
  const priorStatsRaw = (integration.lastSyncStats as unknown as {
    phaseFailures?: Record<string, unknown>;
  } | null) ?? null;
  const priorFailures: Record<string, PhaseFailureState> = {};
  if (priorStatsRaw?.phaseFailures && typeof priorStatsRaw.phaseFailures === "object") {
    for (const [k, v] of Object.entries(priorStatsRaw.phaseFailures)) {
      if (v && typeof v === "object") {
        const e = v as Record<string, unknown>;
        const cf = typeof e.consecutiveFailures === "number" && Number.isFinite(e.consecutiveFailures)
          ? Math.max(0, Math.floor(e.consecutiveFailures))
          : 0;
        priorFailures[k] = {
          consecutiveFailures: cf,
          firstFailedAt: typeof e.firstFailedAt === "string" ? e.firstFailedAt : new Date().toISOString(),
          lastError: typeof e.lastError === "string" ? e.lastError : "unknown",
          skipped: e.skipped === true,
          reason:
            e.reason === "unsupported"
              ? "unsupported"
              : e.reason === "transient"
                ? "transient"
                : undefined,
          lastRetryAttemptAt: typeof e.lastRetryAttemptAt === "string" ? e.lastRetryAttemptAt : undefined,
        };
      }
    }
  }
  // When the operator explicitly retries skipped phases (manual button)
  // OR the cron's weekly auto-retry fires, clear the skipped flags so
  // those phases get one fresh attempt this run. Track the attempt
  // timestamp so the cron doesn't auto-retry more than once per week.
  if (options.retrySkipped) {
    const nowIso = new Date().toISOString();
    for (const k of Object.keys(priorFailures)) {
      // Only re-attempt transient skips. Reports the account's plan doesn't
      // expose (404 / "not a valid report") will never recover, so retrying
      // them weekly just burns API calls and re-raises the warning banner.
      if (priorFailures[k]?.skipped && priorFailures[k]?.reason !== "unsupported") {
        priorFailures[k] = {
          ...priorFailures[k],
          skipped: false,
          consecutiveFailures: 0,
          lastRetryAttemptAt: nowIso,
        };
      }
    }
  }
  const phaseFailures: Record<string, PhaseFailureState> = { ...priorFailures };

  function isPhaseSkipped(phase: string): boolean {
    const entry = phaseFailures[phase];
    return !!entry?.skipped;
  }

  function recordPhaseSuccess(phase: string): void {
    // Successful run clears the consecutive-failure counter so a flaky
    // endpoint that recovers doesn't stay marked.
    if (phaseFailures[phase]) delete phaseFailures[phase];
  }

  function recordPhaseFailure(phase: string, error: string): void {
    const prior = phaseFailures[phase];
    const consecutiveFailures = (prior?.consecutiveFailures ?? 0) + 1;
    // A 404 / 400 "not a valid report" means the report isn't exposed on this
    // account's AppFolio plan — it never recovers by retrying. Mark it
    // unsupported and skip it immediately (no 3-strike wait) so the sync stops
    // hitting a known-dead endpoint every 30 min and the operator banner stays
    // green for the reports that DO work.
    const unsupported =
      /\b40[04]\b|not a valid report|no longer available|not available on/i.test(
        error,
      );
    phaseFailures[phase] = {
      consecutiveFailures,
      firstFailedAt: prior?.firstFailedAt ?? new Date().toISOString(),
      lastError: error,
      reason: unsupported ? "unsupported" : "transient",
      skipped: unsupported || consecutiveFailures >= PHASE_SKIP_THRESHOLD,
    };
  }

  // 0. PROPERTIES — must run BEFORE leads/listings/residents so those
  // phases can attribute to a real Property row on the first sync. Was
  // Phase 4 historically; that meant the very first sync silently lost
  // attribution for every lead and listing because their `property_id`
  // pointed at AppFolio rows our DB had never seen. Auto-discovering
  // first means downstream phases find their Property in the map.
  let adoptedActiveProperty = false;
  // AppFolio ids Phase 0 dropped for being outside the property-group
  // filter. The leads phase uses it to skip their guest cards instead of
  // filing them as org-level leads.
  const groupExcludedExternalIds = new Set<string>();
  try {
    const rows = await fetchAllPages(client, "property_directory");
    let propertiesSkippedByGroup = 0;
    for (const row of rows) {
      const mapped = mapPropertyPayload(row);
      if (!mapped) continue;

      // Respect the operator's property-group filter. This sync path is
      // REST-only (it returns early without REST creds), so
      // propertyGroupFilter here is an AppFolio property_group — not the
      // embed-mode address filter. Scoping discovery to the selected group
      // cascades to EVERY downstream phase for free: rows for other groups
      // won't find a Property in the map and get skipped by
      // resolveAppfolioPropertyId, instead of half the data (units) being
      // filtered while residents/leases/work-orders sync portfolio-wide.
      // Properties with no group label are kept — we never drop everything
      // just because AppFolio omitted the group on a row.
      if (
        !propertyMatchesGroupFilter(
          mapped.propertyGroup,
          integration.propertyGroupFilter,
        )
      ) {
        propertiesSkippedByGroup += 1;
        groupExcludedExternalIds.add(mapped.externalId);
        continue;
      }

      const existing = await prisma.property.findFirst({
        where: {
          orgId,
          backendPlatform: BackendPlatform.APPFOLIO,
          backendPropertyId: mapped.externalId,
        },
        select: {
          id: true,
          lifecycle: true,
          lifecycleSetBy: true,
          name: true,
          backendPropertyGroup: true,
        },
      });
      if (existing) {
        // Property already known. User-edited fields stay sticky; we
        // still ensure it's in our local map for downstream phases.
        propertyByExternalId.set(mapped.externalId, existing.id);

        // Backfill the AppFolio property group if we don't have it yet, so
        // existing portfolios gain nesting metadata on the next sync without
        // disturbing any operator-edited fields.
        if (mapped.propertyGroup && !existing.backendPropertyGroup) {
          await prisma.property.update({
            where: { id: existing.id },
            data: { backendPropertyGroup: mapped.propertyGroup },
          });
        }

        // Re-classify ONLY if the lifecycle was last set by the auto-
        // classifier — never override an operator decision. The
        // classifier only returns confident EXCLUDE verdicts, so we
        // never demote ACTIVE → IMPORTED on re-sync (an existing row
        // is implicitly approved). The narrow case we DO want to act
        // on: a previously EXCLUDED row whose name no longer matches
        // (operator renamed "Parking lot 12" to "12 Channing Apts")
        // should bounce out of EXCLUDED so the operator can re-review.
        if (existing.lifecycleSetBy === "AUTO_CLASSIFIER") {
          const classification = classifyProperty({
            name: mapped.name ?? existing.name,
            totalUnits: mapped.totalUnits,
            addressLine1: mapped.addressLine1,
          });

          if (classification.excluded && existing.lifecycle !== "EXCLUDED") {
            // New pattern match — demote with a fresh reason.
            await prisma.property.update({
              where: { id: existing.id },
              data: {
                lifecycle: "EXCLUDED",
                lifecycleSetAt: new Date(),
                excludeReason: classification.reason,
              },
            });
          } else if (
            !classification.excluded &&
            existing.lifecycle === "EXCLUDED"
          ) {
            // Was excluded by classifier; pattern no longer matches
            // (likely renamed). Promote to IMPORTED for re-review —
            // never auto-promote to ACTIVE without operator say-so.
            await prisma.property.update({
              where: { id: existing.id },
              data: {
                lifecycle: "IMPORTED",
                lifecycleSetAt: new Date(),
                excludeReason: null,
              },
            });
          }
          // Otherwise: leave alone. Don't disturb ACTIVE rows just
          // because the classifier has no opinion.
        }
        continue;
      }

      // Pre-existing manual Property with the same name (or address) but
      // no backendPropertyId? Adopt it instead of creating a duplicate.
      // Without this, customers who manually entered properties before
      // connecting AppFolio end up with TWO rows per building — the
      // manual one (with hero image, slug, marketing copy) AND a synced
      // one carrying the resident/lease/work-order data. Operators then
      // click into the manual row and see "no residents synced yet"
      // because the children attached to the synced twin.
      //
      // Multi-property guard: AppFolio lists parking / storage / "do not
      // use" sub-records under the SAME street address as the real
      // building. Adopting by address let such a sub-record claim the
      // operator's ACTIVE building (its leads/leases then filed to the
      // sub-record id, and the real building landed as a new IMPORTED row
      // whose data the lifecycle gate drops). Classifier-excluded rows never
      // adopt, and a name match beats an address match.
      const classification = classifyProperty({
        name: mapped.name,
        totalUnits: mapped.totalUnits,
        addressLine1: mapped.addressLine1,
      });
      let orphan: { id: string; lifecycle: string } | null = null;
      for (const match of orphanAdoptionMatches(mapped, classification)) {
        orphan = await prisma.property.findFirst({
          where: { orgId, backendPropertyId: null, ...match },
          select: { id: true, lifecycle: true },
        });
        if (orphan) break;
      }
      if (orphan) {
        if (orphan.lifecycle === "ACTIVE") adoptedActiveProperty = true;
        await prisma.property.update({
          where: { id: orphan.id },
          data: {
            backendPlatform: BackendPlatform.APPFOLIO,
            backendPropertyId: mapped.externalId,
            backendPropertyGroup: mapped.propertyGroup ?? undefined,
            // Backfill empty address/unit fields from AppFolio without
            // overwriting whatever the operator may have hand-edited.
            addressLine1: mapped.addressLine1 ?? undefined,
            addressLine2: mapped.addressLine2 ?? undefined,
            city: mapped.city ?? undefined,
            state: mapped.state ?? undefined,
            postalCode: mapped.postalCode ?? undefined,
            country: mapped.country ?? undefined,
            totalUnits: mapped.totalUnits ?? undefined,
            yearBuilt: mapped.yearBuilt ?? undefined,
          },
        });
        propertyByExternalId.set(mapped.externalId, orphan.id);
        stats.propertiesUpserted += 1;
        continue;
      }

      const slug = await uniquePropertySlug(orgId, mapped.name ?? mapped.externalId);

      // Auto-classify at import (classification computed above). High-
      // confidence sub-records (parking, storage, "do not use", "Property
      // 12345" placeholders) land as EXCLUDED so they never pollute counts.
      // Everything else lands as IMPORTED for operator review in
      // /portal/properties/curate.

      const created = await prisma.property.create({
        data: {
          orgId,
          name: mapped.name ?? `Property ${mapped.externalId}`,
          slug,
          propertyType: "RESIDENTIAL",
          backendPlatform: BackendPlatform.APPFOLIO,
          backendPropertyId: mapped.externalId,
          backendPropertyGroup: mapped.propertyGroup,
          addressLine1: mapped.addressLine1,
          addressLine2: mapped.addressLine2,
          city: mapped.city,
          state: mapped.state,
          postalCode: mapped.postalCode,
          country: mapped.country,
          totalUnits: mapped.totalUnits,
          yearBuilt: mapped.yearBuilt,
          // EXCLUDED if the classifier matched a sub-record pattern;
          // otherwise IMPORTED so the operator approves new buildings
          // explicitly before they show in dashboards.
          lifecycle: classification.excluded ? "EXCLUDED" : "IMPORTED",
          lifecycleSetBy: "AUTO_CLASSIFIER",
          lifecycleSetAt: new Date(),
          excludeReason: classification.excluded ? classification.reason : null,
        },
      });
      propertyByExternalId.set(mapped.externalId, created.id);
      stats.propertiesUpserted += 1;
    }
    if (propertiesSkippedByGroup > 0) {
      stats.warnings.push(
        `properties: ${propertiesSkippedByGroup} propert${propertiesSkippedByGroup === 1 ? "y" : "ies"} skipped — outside the configured property group "${integration.propertyGroupFilter}". Their leads/leases/residents are skipped too. Clear the group filter to sync the whole portfolio.`,
      );
    }
    phasesCompleted += 1;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    stats.warnings.push(`properties: ${message}`);
    topLevelError = topLevelError ?? `properties: ${message}`;
  }

  // Snapshot property lifecycles AFTER Phase 0 so the leads/applications/
  // residents/leases phases below see whatever just happened above (a
  // brand-new AppFolio property lands IMPORTED, a re-classified row may
  // have flipped EXCLUDED<->IMPORTED). Only ACTIVE means "the client has
  // actually set this property up" — see lib/properties/marketable.ts.
  // One query for every property currently in the resolver map; cheap
  // next to the per-row REST pagination the phases below do.
  const propertyLifecycleById = new Map<string, string>();
  if (propertyByExternalId.size > 0) {
    const currentProperties = await prisma.property.findMany({
      where: { id: { in: Array.from(new Set(propertyByExternalId.values())) } },
      select: { id: true, lifecycle: true },
    });
    for (const p of currentProperties) propertyLifecycleById.set(p.id, p.lifecycle);
  }
  const isInactiveResolvedProperty = (propertyId: string | null): boolean =>
    isInactiveAppfolioProperty(propertyId, propertyLifecycleById);

  // A building the operator added by hand and Phase 0 just linked to
  // AppFolio: widen this run so its guest cards / applications / work
  // orders from before lastSyncAt land instead of being skipped forever.
  fromDate = resolveSyncWindowStart(now, {
    fullBackfill: options.fullBackfill,
    lastSyncAt: integration.lastSyncAt,
    backfillRequestedAt,
    adoptedActiveProperty,
  });

  // 1. LEADS — AppFolio v2 report: guest_cards
  if (isPhaseSkipped("leads")) {
    // Auto-skipped after 3 consecutive failures. Almost always indicates
    // the tenant's AppFolio plan doesn't include the guest_cards report
    // (Core plan vs. Plus/Max), or AppFolio's pagination is consistently
    // 404ing for this account. We DELIBERATELY DO NOT increment
    // phasesCompleted — skipped phases are tracked separately so the
    // writer (and the UI) can honestly say "7 of 8 ran, 1 was skipped".
    stats.warnings.push(
      `leads: phase auto-skipped after ${PHASE_SKIP_THRESHOLD} consecutive failures (last: ${phaseFailures.leads?.lastError ?? "unknown"}). Use Retry skipped phases to re-attempt.`
    );
    phasesSkipped += 1;
  } else {
    try {
      // Recovery window — mirrors the applications phase. lastSyncAt advances
      // whenever ANY phase completes, so a leads phase that has been failing or
      // skipped would resume with a "since ~now" window and permanently lose
      // every guest_card in the gap. When recovering (explicit retry or prior
      // failure state), widen to a backfill window; idempotent upserts keep it
      // cheap and normal incremental syncs resume once it succeeds.
      const leadsRecovering = options.retrySkipped || !!phaseFailures.leads;
      const leadsFromDate = leadsRecovering
        ? new Date(now.getTime() - PHASE_RECOVERY_BACKFILL_DAYS * 24 * 60 * 60 * 1000)
        : fromDate;
      const rows = await fetchAllPages(client, "guest_cards", {
        fromDate: leadsFromDate,
        toDate,
      });
      const adCampaigns = await prisma.adCampaign.findMany({
        where: { orgId },
        select: { name: true, externalCampaignId: true, platform: true },
      });
      const campaignPlatformByKey = new Map(
        adCampaigns.flatMap((c) => campaignLeadKeys(c).map((k) => [k.trim(), c.platform] as const)),
      );
      let leadsOutsideGroup = 0;
      for (const row of rows) {
        const raw = mapLeadPayload(row);
        if (!raw) continue;
        const mapped = { ...raw, source: sourceFromCampaignKey(raw, campaignPlatformByKey) };
        const localPropertyId = resolvePropertyId(mapped.propertyIds);
        if (isInactiveResolvedProperty(localPropertyId)) {
          stats.skippedInactiveProperty += 1;
          continue;
        }
        // A guest card for a building outside the configured property group
        // is not ours (Phase 0 warns "their leads ... are skipped too"). It
        // used to fall through as an org-level lead and show up in every
        // property's pooled counts.
        if (
          !localPropertyId &&
          mapped.propertyIds.some((id) => groupExcludedExternalIds.has(id))
        ) {
          leadsOutsideGroup += 1;
          continue;
        }
        await upsertAppfolioLead(orgId, mapped, localPropertyId);
        stats.leadsUpserted += 1;
      }
      if (leadsOutsideGroup > 0) {
        stats.warnings.push(
          `leads: ${leadsOutsideGroup} guest card${leadsOutsideGroup === 1 ? "" : "s"} for properties outside the property group "${integration.propertyGroupFilter}" skipped.`,
        );
      }
      phasesCompleted += 1;
      recordPhaseSuccess("leads");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      stats.warnings.push(`leads: ${message}`);
      // No longer pollutes topLevelError — partial-success state is
      // signalled via stats.warnings + phaseFailures only. The whole-
      // sync "failed" banner now only fires when zero phases complete.
      recordPhaseFailure("leads", message);
    }
  }

  // 1c. SHOWINGS — AppFolio v1 CRUD endpoint (/api/v1/showings.json).
  // Tour bookings AppFolio is tracking on its side (manual entries by
  // leasing agents, AppFolio tour-scheduler bookings). Tours upsert
  // keyed on (externalSystem, externalId) so sources never collide.
  // Same auto-skip pattern as leads/applications. (Cal.com tour-sync
  // removed 2026-07-31.)
  if (isPhaseSkipped("showings")) {
    stats.warnings.push(
      `showings: phase auto-skipped after ${PHASE_SKIP_THRESHOLD} consecutive failures (last: ${phaseFailures.showings?.lastError ?? "unknown"}). Use Retry skipped phases to re-attempt.`,
    );
    phasesSkipped += 1;
  } else {
    try {
      // Recovery window — mirrors the applications/leads phases. A showings
      // phase that has been failing/skipped would resume with a "since ~now"
      // window (start_date) and miss every showing in the gap. Widen to a
      // backfill window when recovering; idempotent upserts keep it cheap.
      const showingsRecovering =
        options.retrySkipped || !!phaseFailures.showings;
      const showingsFromDate = showingsRecovering
        ? new Date(now.getTime() - PHASE_RECOVERY_BACKFILL_DAYS * 24 * 60 * 60 * 1000)
        : fromDate;
      const rows = await fetchAppfolioV1Showings(integration, showingsFromDate);
      let unmatchedNoLead = 0;
      for (const row of rows) {
        const mapped = mapShowingPayload(row);
        if (!mapped) continue;
        const result = await upsertAppfolioShowing(orgId, mapped);
        if (result === "no_lead") unmatchedNoLead += 1;
        else if (result === "ok") stats.toursUpserted += 1;
      }
      if (unmatchedNoLead > 0) {
        stats.warnings.push(
          `showings: ${unmatchedNoLead} showing${unmatchedNoLead === 1 ? "" : "s"} had no matching Lead by AppFolio guest_card id — skipped (will attach when the matching lead lands).`,
        );
      }
      phasesCompleted += 1;
      recordPhaseSuccess("showings");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      stats.warnings.push(`showings: ${message}`);
      recordPhaseFailure("showings", message);
    }
  }

  // 1b. APPLICATIONS — AppFolio v2 report: `rental_applications`.
  // Each row is a rental application AppFolio is tracking. We upsert into
  // our Application table, matching applicants to existing Lead rows by
  // email (the most reliable cross-system identifier). Property is resolved
  // via the property_directory map populated in phase 0; applications
  // missing a resolvable property are skipped (warning, not a hard failure).
  //
  // The report REQUIRES a from_date filter (supplied via fromDate below).
  // Auto-skip behavior mirrors the leads phase: on tenant plans where
  // rental_applications isn't included, three consecutive failures mark
  // the phase as skipped and the cron re-attempts weekly.
  if (isPhaseSkipped("applications")) {
    stats.warnings.push(
      `applications: phase auto-skipped after ${PHASE_SKIP_THRESHOLD} consecutive failures (last: ${phaseFailures.applications?.lastError ?? "unknown"}). Use Retry skipped phases to re-attempt.`,
    );
    phasesSkipped += 1;
  } else {
    try {
      // Recovery window. `lastSyncAt` advances whenever ANY phase completes
      // (see the watermark write below), so a phase that has been failing or
      // skipped for weeks would resume with a "since lastSyncAt" (~now) window
      // and miss every application it never managed to sync. When applications
      // is recovering — an explicit retry, or it carries prior-failure state —
      // pull a wide backfill so the historical applications land. Once it
      // succeeds the failure state clears and normal incremental syncs resume.
      const applicationsRecovering =
        options.retrySkipped || !!phaseFailures.applications;
      const applicationsFromDate = applicationsRecovering
        ? new Date(now.getTime() - PHASE_RECOVERY_BACKFILL_DAYS * 24 * 60 * 60 * 1000)
        : fromDate;
      const rows = await fetchAllPages(client, "rental_applications", {
        fromDate: applicationsFromDate,
        toDate,
      });
      let unmatchedNoLead = 0;
      let unmatchedNoProperty = 0;
      for (const row of rows) {
        const mapped = mapApplicationPayload(row);
        if (!mapped) continue;
        const propertyId = resolvePropertyId(mapped.propertyIds);
        if (!propertyId) {
          unmatchedNoProperty += 1;
          continue;
        }
        if (isInactiveResolvedProperty(propertyId)) {
          stats.skippedInactiveProperty += 1;
          continue;
        }
        const upserted = await upsertAppfolioApplication(
          orgId,
          mapped,
          propertyId,
        );
        if (upserted === "no_lead") unmatchedNoLead += 1;
        else if (upserted === "ok") stats.applicationsUpserted += 1;
      }
      if (unmatchedNoLead > 0) {
        stats.warnings.push(
          `applications: ${unmatchedNoLead} application${unmatchedNoLead === 1 ? "" : "s"} had no applicant email — skipped (can't be de-duplicated without one).`,
        );
      }
      if (unmatchedNoProperty > 0) {
        stats.warnings.push(
          `applications: ${unmatchedNoProperty} application${unmatchedNoProperty === 1 ? "" : "s"} couldn't be matched to a Property — skipped.`,
        );
      }
      phasesCompleted += 1;
      recordPhaseSuccess("applications");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      stats.warnings.push(`applications: ${message}`);
      recordPhaseFailure("applications", message);
    }
  }

  // 2. TENANTS (→ Lead SIGNED attribution).
  // Directory reports are full snapshots and don't honor date filters the
  // way per-record reports do — passing fromDate/toDate against
  // tenant_directory returns nothing on some org configs. We fetch the
  // full directory and only do DB work for emails that actually match an
  // existing Lead, so the loop stays cheap even with thousands of rows.
  try {
    const rows = await fetchAllPages(client, "tenant_directory", {
      extraFilters: { status: "all" },
    });
    const tenantEmails = new Set<string>();
    const tenantsByEmail = new Map<string, MappedTenant>();
    for (const row of rows) {
      const mapped = mapTenantPayload(row);
      if (!mapped || !mapped.email) continue;
      tenantEmails.add(mapped.email);
      tenantsByEmail.set(mapped.email, mapped);
    }
    stats.tenantsMatched += await countTenantLeadMatches(
      orgId,
      tenantEmails,
      tenantsByEmail,
    );
    phasesCompleted += 1;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    stats.warnings.push(`tenants: ${message}`);
    topLevelError = topLevelError ?? `tenants: ${message}`;
  }

  // 3. UNITS / LISTINGS — pulled from `unit_directory` (v2 directory report).
  // Don't pass a date window: directory reports filter on LastModified, so
  // a unit that hasn't been edited recently (but is still listed and
  // available) would silently drop out of the sync and our Listing rows
  // would go stale. We fetch the full directory each run; idempotent
  // upserts keep this safe.
  try {
    let unitDirectoryTruncated = false;
    const rows = await fetchAllPages(client, "unit_directory", {
      extraFilters: integration.propertyGroupFilter
        ? { property_group: integration.propertyGroupFilter }
        : undefined,
      onTruncated: () => {
        unitDirectoryTruncated = true;
      },
    });
    // Unit ids seen per ACTIVE property this pull: drives the unseen ->
    // unavailable sweep and the Property.availableCount recompute below.
    const seenListingIds = new Map<string, Set<string>>();
    // Prior availability per unit, for Listing.listedAt: stamped when a unit
    // starts being advertised (new, or relisted after dropping off). A
    // property with no rows yet is on its first pull, where "new" only means
    // "advertised before we looked", so its units stay NULL (age unknown).
    const prior = await prisma.listing.findMany({
      where: { propertyId: { in: Array.from(new Set(propertyByExternalId.values())) } },
      select: { propertyId: true, backendListingId: true, isAvailable: true },
    });
    const priorAvailable = new Map(prior.map((l) => [`${l.propertyId}:${l.backendListingId}`, l.isAvailable]));
    // AppFolio-keyed rows only: an operator-entered row is not sync history.
    const propertiesWithRows = new Set(prior.filter((l) => l.backendListingId).map((l) => l.propertyId));
    const syncStartedAt = new Date();
    // Keyed by property+unit so a repeated row is written once (last wins,
    // as with the old sequential loop) and never races itself in a batch.
    const writes = new Map<string, () => Promise<unknown>>();
    for (const row of rows) {
      const mapped = mapListingPayload(row);
      if (!mapped) continue;
      // Resolve the AppFolio PropertyId on the row to a local Property.
      // For multi-building tenants we MUST NOT fall back to properties[0]
      // — that would make every unit collide on
      // (propertyId, backendListingId) and silently overwrite each other.
      // v2 returns property_id as a number (e.g., 134). Coerce to string
      // so the Map lookup against backendPropertyId actually matches.
      const rawPropRaw = row.property_id ?? row.PropertyId ?? null;
      const rawPropertyId = rawPropRaw != null ? String(rawPropRaw) : null;
      let propertyId: string | null;
      if (rawPropertyId && propertyByExternalId.has(rawPropertyId)) {
        propertyId = propertyByExternalId.get(rawPropertyId) ?? null;
      } else if (propertyByExternalId.size === 1) {
        // Single-property tenants: safe to use the only Property. Read from
        // the map so we pick up properties auto-discovered by Phase 0
        // (the captured `properties` array reflects pre-sync state).
        const onlyId = propertyByExternalId.values().next().value;
        propertyId = onlyId ?? null;
      } else {
        propertyId = null;
      }
      if (!propertyId) {
        stats.warnings.push(
          `listing ${mapped.backendListingId}: no Property mapped (AppFolio PropertyId=${rawPropertyId ?? "none"})`
        );
        continue;
      }
      // Lifecycle gate — a unit belonging to a building the client never
      // enabled in LeaseStack is not ours to store. Downstream phases
      // (residents / leases / work orders) resolve unit_id through
      // listingByExternalId, but they skip inactive properties themselves,
      // so withholding these entries cannot orphan a gated row.
      if (isInactiveResolvedProperty(propertyId)) {
        stats.skippedInactiveProperty += 1;
        continue;
      }
      const syncListingWhere = {
        propertyId_backendListingId: { propertyId, backendListingId: mapped.backendListingId },
      } as const;
      const syncListingData = {
        unitType: mapped.unitType ?? null,
        unitNumber: mapped.unitNumber ?? null,
        bedrooms: mapped.bedrooms ?? null,
        bathrooms: mapped.bathrooms ?? null,
        squareFeet: mapped.squareFeet ?? null,
        priceCents: mapped.priceCents ?? null,
        isAvailable: mapped.isAvailable,
        availableFrom: mapped.availableFrom ?? null,
        photoUrls: mapped.photoUrls
          ? (mapped.photoUrls as unknown as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        description: mapped.description ?? null,
        raw: mapped.raw,
        lastSyncedAt: new Date(),
      };
      const seen = seenListingIds.get(propertyId) ?? new Set<string>();
      seen.add(mapped.backendListingId);
      seenListingIds.set(propertyId, seen);
      const key = `${propertyId}:${mapped.backendListingId}`;
      const listedAt = startsListing(mapped.isAvailable, priorAvailable.get(key), propertiesWithRows.has(propertyId))
        ? { listedAt: syncStartedAt }
        : {};
      writes.set(key, () =>
        prisma.listing.upsert({
          where: syncListingWhere,
          update: { ...syncListingData, ...listedAt },
          create: { propertyId, backendListingId: mapped.backendListingId, ...syncListingData, ...listedAt },
        }),
      );
    }
    // Bounded-concurrency writes, one upsert per unit (the WebSocket pool
    // adapter supports upsert). Sequential find+update was 2 round trips per
    // unit, and SG went from 5 to 17 ACTIVE buildings against a 300s limit.
    const writeList = [...writes.values()];
    for (let i = 0; i < writeList.length; i += LISTING_WRITE_CONCURRENCY) {
      await Promise.all(writeList.slice(i, i + LISTING_WRITE_CONCURRENCY).map((w) => w()));
    }
    stats.listingsUpserted += writeList.length;
    // Absence only means "no longer listed" when the pull was complete.
    if (unitDirectoryTruncated) {
      stats.warnings.push("listings: unit directory truncated — delisted units not updated this run.");
    } else {
      stats.listingsMarkedUnavailable = await markUnseenListingsUnavailable(seenListingIds);
    }
    const trendWarning = await refreshPropertyListingDenorm([...seenListingIds.keys()]);
    if (trendWarning) stats.warnings.push(trendWarning);
    phasesCompleted += 1;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    stats.warnings.push(`listings: ${message}`);
    topLevelError = topLevelError ?? `listings: ${message}`;
  }

  // Listing-by-external-id map for downstream phases that need to bridge
  // unit_id → local Listing.id. Built once after listings are upserted.
  // Read the post-Phase-0 map, not the pre-sync `properties` snapshot: a
  // property adopted or created this run would otherwise get its listings
  // upserted above but leave its residents/leases/work orders unlinked.
  const listings = await prisma.listing.findMany({
    where: { propertyId: { in: Array.from(new Set(propertyByExternalId.values())) } },
    select: { id: true, propertyId: true, backendListingId: true },
  });
  const listingByExternalId = new Map<string, string>();
  for (const l of listings) {
    if (l.backendListingId) listingByExternalId.set(l.backendListingId, l.id);
  }

  // (Properties moved to Phase 0 — see top of function. Removed from the
  // post-Listings position so leads/listings/residents can attribute to
  // a real Property row on the first sync.)

  // 5. RESIDENTS — full tenant_directory roster as Resident rows.
  // residentByExternalId is built so subsequent phases (leases, work
  // orders) can resolve tenant_id → local Resident.id.
  const residentByExternalId = new Map<string, string>();
  try {
    let directoryTruncated = false;
    const rows = await fetchAllPages(client, "tenant_directory", {
      extraFilters: { status: "all" },
      onTruncated: () => {
        directoryTruncated = true;
      },
    });
    // Lead-match index, built ONCE per sync run (replaces the old
    // per-resident email findFirst — same email tier plus normalized
    // phone and exact-name tiers, unambiguous-only; see
    // lib/leads/lead-lease-link.ts). Built after the guest-card/lead
    // phases so leads created earlier in this same run are matchable.
    // ponytail: unbounded by design — one findMany of the org's leads per
    // sync run (was one findFirst per resident). Fine to ~100k leads;
    // paginate with a cursor if an org ever exceeds that.
    const leadMatchIndex = buildLeadMatchIndex(
      await prisma.lead.findMany({
        where: { orgId },
        select: {
          id: true,
          email: true,
          phone: true,
          firstName: true,
          lastName: true,
          // Corroborates the weak (phone/name) tiers — see
          // matchResidentToLead.
          propertyId: true,
        },
      }),
    );
    let residentsNoProperty = 0;
    let unmappedResidentRows = 0;
    // Every resident in the directory, whatever its property resolution:
    // absence from this set is what marks a move-out below.
    const seenResidentExternalIds = new Set<string>();
    const residentSweepPropertyIds = new Set<string>();
    // Buildings on this pull whose rows were skipped as not ACTIVE. Swept
    // separately (bounded) so they don't keep moved-out residents forever.
    const inactiveResidentSweepPropertyIds = new Set<string>();
    for (const row of rows) {
      const mapped = mapResidentPayload(row);
      if (!mapped) {
        unmappedResidentRows += 1;
        continue;
      }
      seenResidentExternalIds.add(mapped.externalId);
      const propertyId = resolvePropertyId(
        mapped.propertyExternalId ? [mapped.propertyExternalId] : [],
      );
      if (!propertyId) {
        residentsNoProperty += 1;
        continue;
      }
      if (isInactiveResolvedProperty(propertyId)) {
        stats.skippedInactiveProperty += 1;
        inactiveResidentSweepPropertyIds.add(propertyId);
        continue;
      }
      const listingId =
        (mapped.unitExternalId && listingByExternalId.get(mapped.unitExternalId)) ||
        null;
      const id = await upsertResident(
        orgId,
        propertyId,
        listingId,
        mapped,
        leadMatchIndex,
      );
      residentByExternalId.set(mapped.externalId, id);
      residentSweepPropertyIds.add(propertyId);
      stats.residentsUpserted += 1;
    }
    // Move-outs: residents who left the directory. Guarded, see
    // lib/integrations/appfolio-lease-sweep.ts for the invariant.
    if (
      pullIsComplete({
        rowCount: rows.length,
        unmappedRows: unmappedResidentRows,
        truncated: directoryTruncated,
      })
    ) {
      try {
        // One transaction, same reason as the lease end-sweep below.
        stats.residentsMovedOut = await prisma.$transaction(
          (tx) =>
            markResidentsAbsentFromDirectoryPast(tx, {
              orgId,
              propertyIds: [...residentSweepPropertyIds],
              seenExternalIds: seenResidentExternalIds,
              now,
            }),
          { timeout: 30_000 },
        );
        const inactiveMovedOut = await prisma.$transaction(
          (tx) =>
            markResidentsAbsentFromDirectoryPast(tx, {
              orgId,
              propertyIds: [...inactiveResidentSweepPropertyIds],
              seenExternalIds: seenResidentExternalIds,
              now,
              limit: INACTIVE_SWEEP_LIMIT,
            }),
          { timeout: 30_000 },
        );
        // Logged, not a stats warning: any warning flips the integration to
        // "partial sync", and this is routine housekeeping.
        if (inactiveMovedOut > 0) {
          stats.residentsMovedOut += inactiveMovedOut;
          console.info(
            `[appfolio] org ${orgId}: ${inactiveMovedOut} moved-out resident(s) marked PAST in ${inactiveResidentSweepPropertyIds.size} non-ACTIVE building(s) (cap ${INACTIVE_SWEEP_LIMIT}/run)`,
          );
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error";
        console.error(`[appfolio] resident move-out sweep failed for org ${orgId}:`, err);
        stats.warnings.push(`residents: move-out sweep skipped (${message})`);
      }
    } else {
      stats.warnings.push(
        `residents: tenant directory incomplete (${rows.length} rows, ${unmappedResidentRows} unmapped${directoryTruncated ? ", truncated" : ""}) — moved-out residents not updated this run.`,
      );
    }
    if (residentsNoProperty > 0) {
      stats.warnings.push(
        `residents: ${residentsNoProperty} resident${residentsNoProperty === 1 ? "" : "s"} couldn't be matched to a specific Property (AppFolio omitted property_id in a multi-property account) — skipped rather than risk filing them under the wrong building.`,
      );
    }
    phasesCompleted += 1;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    stats.warnings.push(`residents: ${message}`);
    topLevelError = topLevelError ?? `residents: ${message}`;
  }

  // 6. LEASES — rent_roll for active leases. Updates Resident.currentLeaseId
  // when we can match the resident.
  const leaseByExternalId = new Map<string, string>();
  try {
    let rentRollTruncated = false;
    const rows = await fetchAllPages(client, "rent_roll", {
      onTruncated: () => {
        rentRollTruncated = true;
      },
    });
    let leasesNoProperty = 0;
    let unmappedLeaseRows = 0;
    // Every lease on the roll, whatever its property resolution: absence
    // from this set is what marks a move-out below.
    const seenLeaseExternalIds = new Set<string>();
    const sweepPropertyIds = new Set<string>();
    // See inactiveResidentSweepPropertyIds above.
    const inactiveSweepPropertyIds = new Set<string>();
    for (const row of rows) {
      // Vacant units first: the mapper would accept a generic row `id` and
      // file the empty unit as a lease.
      if (isVacantUnitRow(row)) continue;
      const mapped = mapLeasePayload(row);
      if (!mapped) {
        unmappedLeaseRows += 1;
        continue;
      }
      seenLeaseExternalIds.add(mapped.externalId);
      const propertyId = resolvePropertyId(
        mapped.propertyExternalId ? [mapped.propertyExternalId] : [],
      );
      if (!propertyId) {
        leasesNoProperty += 1;
        continue;
      }
      if (isInactiveResolvedProperty(propertyId)) {
        stats.skippedInactiveProperty += 1;
        inactiveSweepPropertyIds.add(propertyId);
        continue;
      }
      const listingId =
        (mapped.unitExternalId && listingByExternalId.get(mapped.unitExternalId)) ||
        null;
      const residentId =
        (mapped.residentExternalId &&
          residentByExternalId.get(mapped.residentExternalId)) ||
        (mapped.occupancyExternalId &&
          residentByExternalId.get(mapped.occupancyExternalId)) ||
        null;
      const leaseId = await upsertLease(orgId, propertyId, listingId, residentId, mapped);
      leaseByExternalId.set(mapped.externalId, leaseId);
      sweepPropertyIds.add(propertyId);
      stats.leasesUpserted += 1;
    }
    // Move-outs: leases that left the roll. Guarded — see
    // lib/integrations/appfolio-lease-sweep.ts for the invariant.
    if (
      pullIsComplete({
        rowCount: rows.length,
        unmappedRows: unmappedLeaseRows,
        truncated: rentRollTruncated,
      })
    ) {
      try {
        // One transaction: a failed chunk rolls back the whole sweep, so
        // leasesEnded is never under-reported after a partial write.
        stats.leasesEnded = await prisma.$transaction(
          (tx) =>
            endLeasesAbsentFromRentRoll(tx, {
              orgId,
              propertyIds: [...sweepPropertyIds],
              seenExternalIds: seenLeaseExternalIds,
              now,
            }),
          { timeout: 30_000 },
        );
        const inactiveEnded = await prisma.$transaction(
          (tx) =>
            endLeasesAbsentFromRentRoll(tx, {
              orgId,
              propertyIds: [...inactiveSweepPropertyIds],
              seenExternalIds: seenLeaseExternalIds,
              now,
              limit: INACTIVE_SWEEP_LIMIT,
            }),
          { timeout: 30_000 },
        );
        if (inactiveEnded > 0) {
          stats.leasesEnded += inactiveEnded;
          console.info(
            `[appfolio] org ${orgId}: ${inactiveEnded} lease(s) ended in ${inactiveSweepPropertyIds.size} non-ACTIVE building(s) (cap ${INACTIVE_SWEEP_LIMIT}/run)`,
          );
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error";
        console.error(`[appfolio] lease end-sweep failed for org ${orgId}:`, err);
        stats.warnings.push(`leases: end-sweep skipped (${message})`);
      }
    } else {
      stats.warnings.push(
        `leases: rent roll incomplete (${rows.length} rows, ${unmappedLeaseRows} unmapped${rentRollTruncated ? ", truncated" : ""}) — moved-out leases not ended this run.`,
      );
    }
    if (leasesNoProperty > 0) {
      stats.warnings.push(
        `leases: ${leasesNoProperty} lease${leasesNoProperty === 1 ? "" : "s"} couldn't be matched to a specific Property (AppFolio omitted property_id in a multi-property account) — skipped rather than risk filing them under the wrong building.`,
      );
    }
    phasesCompleted += 1;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    stats.warnings.push(`leases: ${message}`);
    topLevelError = topLevelError ?? `leases: ${message}`;
  }

  // 7. DELINQUENCY — denormalize past-due balance onto each Lease.
  try {
    const rows = await fetchAllPages(client, "delinquency");
    const mappedRows = rows.flatMap((row) => {
      const mapped = mapDelinquencyPayload(row);
      return mapped ? [mapped] : [];
    });
    // Leases rent_roll didn't include (e.g. terminated but still owing):
    // resolve them all with one query instead of a findFirst per row.
    const missingExternalIds = [
      ...new Set(
        mappedRows
          .map((m) => m.leaseExternalId)
          .filter((id) => !leaseByExternalId.has(id)),
      ),
    ];
    const extraLeases =
      missingExternalIds.length > 0
        ? await prisma.lease.findMany({
            where: {
              orgId,
              externalSystem: EXTERNAL_SYSTEM,
              externalId: { in: missingExternalIds },
            },
            select: { id: true, externalId: true },
          })
        : [];
    const extraLeaseIds = new Map<string, string>();
    for (const l of extraLeases) {
      if (l.externalId && !extraLeaseIds.has(l.externalId)) {
        extraLeaseIds.set(l.externalId, l.id);
      }
    }
    for (const mapped of mappedRows) {
      const leaseId =
        leaseByExternalId.get(mapped.leaseExternalId) ??
        extraLeaseIds.get(mapped.leaseExternalId);
      if (!leaseId) continue;
      await prisma.lease.update({
        where: { id: leaseId },
        data: {
          currentBalanceCents: mapped.currentBalanceCents,
          isPastDue: mapped.isPastDue,
          pastDueAsOf: mapped.asOf,
        },
      });
      stats.delinquenciesUpdated += 1;
    }
    phasesCompleted += 1;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    stats.warnings.push(`delinquency: ${message}`);
    topLevelError = topLevelError ?? `delinquency: ${message}`;
  }

  // 8. WORK ORDERS — maintenance ticket sync. Same failure tracking as
  // leads/applications/showings: a failure records phaseFailures.work_orders,
  // so the next run pulls the wide recovery window. Without it, a failure in
  // the widened run after a building was activated still cleared the
  // backfill request and that building's older tickets were never fetched.
  if (isPhaseSkipped("work_orders")) {
    stats.warnings.push(
      `work-orders: phase auto-skipped after ${PHASE_SKIP_THRESHOLD} consecutive failures (last: ${phaseFailures.work_orders?.lastError ?? "unknown"}). Use Retry skipped phases to re-attempt.`,
    );
    phasesSkipped += 1;
  } else {
    try {
      // Recovery window — mirrors the applications/leads/showings phases. The
      // work_order report honors fromDate, so a failed run resuming with a
      // "since ~now" window would permanently lose tickets in the gap.
      const workOrdersRecovering =
        options.retrySkipped || !!phaseFailures.work_orders;
      const workOrdersFromDate = workOrdersRecovering
        ? new Date(now.getTime() - PHASE_RECOVERY_BACKFILL_DAYS * 24 * 60 * 60 * 1000)
        : fromDate;
      const rows = await fetchAllPages(client, "work_order", {
        fromDate: workOrdersFromDate,
        toDate,
      });
      let workOrdersNoProperty = 0;
      for (const row of rows) {
        const mapped = mapWorkOrderPayload(row);
        if (!mapped) continue;
        const propertyId = resolvePropertyId(
          mapped.propertyExternalId ? [mapped.propertyExternalId] : [],
        );
        if (!propertyId) {
          workOrdersNoProperty += 1;
          continue;
        }
        // Same lifecycle gate as leads/applications/residents/leases. This
        // phase was the ONLY property-dimensioned writer without it, and it
        // was the worst offender: 2,891 of SG Real Estate's 2,989 WorkOrder
        // rows (97%) described buildings that are not in LeaseStack.
        if (isInactiveResolvedProperty(propertyId)) {
          stats.skippedInactiveProperty += 1;
          continue;
        }
        const listingId =
          (mapped.unitExternalId && listingByExternalId.get(mapped.unitExternalId)) ||
          null;
        const residentId =
          (mapped.residentExternalId &&
            residentByExternalId.get(mapped.residentExternalId)) ||
          null;
        await upsertWorkOrder(orgId, propertyId, listingId, residentId, mapped);
        stats.workOrdersUpserted += 1;
      }
      if (workOrdersNoProperty > 0) {
        stats.warnings.push(
          `work-orders: ${workOrdersNoProperty} work order${workOrdersNoProperty === 1 ? "" : "s"} couldn't be matched to a specific Property (AppFolio omitted property_id in a multi-property account) — skipped rather than risk filing them under the wrong building.`,
        );
      }
      phasesCompleted += 1;
      recordPhaseSuccess("work_orders");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      stats.warnings.push(`work-orders: ${message}`);
      topLevelError = topLevelError ?? `work-orders: ${message}`;
      recordPhaseFailure("work_orders", message);
    }
  }

  // Connector is "healthy" if at least one phase completed (even with 0
  // rows) — the integration goes back to idle. lastSyncAt advances on
  // any successful phase; warnings persist in lastSyncStats.
  //
  const anyPhaseCompleted = phasesCompleted > 0;

  // Bug #16/#25 — Property.lastSyncedAt was only being updated by the
  // legacy `syncListingsForOrg` path. The full-sync pipeline above
  // writes residents/leases/work-orders into properties but never
  // bumped Property.lastSyncedAt, so the property detail page kept
  // showing "Last synced: Never" even after a successful sync. Update
  // every property we touched in this run so the timestamp on the
  // property card matches the AppFolioIntegration.lastSyncAt below.
  if (anyPhaseCompleted && propertyByExternalId.size > 0) {
    try {
      const touched = Array.from(propertyByExternalId.values());
      await prisma.property.updateMany({
        where: { id: { in: touched } },
        data: { lastSyncedAt: new Date() },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      console.warn("[appfolio-sync] property lastSyncedAt update failed:", msg);
      stats.warnings.push(`property-lastSyncedAt: ${msg}`);
    }
  }

  // Build the persisted stats payload — same shape as in-memory stats plus
  // a few derived fields so the UI doesn't have to recompute them. The
  // phaseFailures map is persisted so the next run can decide whether to
  // skip a phase that's failed 3+ times in a row (e.g. guest_cards on
  // a Core-plan tenant that doesn't expose that report).
  //
  // phaseWarnings: operator-visible summary of every phase that has been
  // permanently marked "unsupported" (404 / plan limitation). Stored
  // separately from stats.warnings so parseStats can surface them in
  // AppFolioStatus.stats.unsupportedReports WITHOUT being filtered by
  // isUnsupportedAppfolioWarning or counted against actionable-warnings.
  // This is how the "synced-but-leads-dead" state becomes visible: the
  // status helper sees unsupportedReports and surfaces a quiet amber note
  // even when phasesAccounted === totalPhases (all phases are "accounted
  // for" because the skipped ones increment phasesSkipped).
  //
  // Credential reset: cleared when the operator saves new API credentials
  // via PATCH /api/tenant/appfolio — a plan upgrade changes which reports
  // are available, so prior "unsupported" verdicts must be re-evaluated.
  const phaseWarnings: string[] = Object.entries(phaseFailures)
    .filter(([, entry]) => entry.skipped && entry.reason === "unsupported")
    .map(([phase, entry]) => {
      const code = entry.lastError.match(/\b40[04]\b/)?.[0] ?? "plan limitation";
      return `${phase}: report unavailable on this AppFolio plan (${code}) — upgrade plan or contact AppFolio support to enable this report`;
    });

  const persistedStats: Prisma.InputJsonValue = {
    leadsUpserted: stats.leadsUpserted,
    toursUpserted: stats.toursUpserted,
    tenantsMatched: stats.tenantsMatched,
    listingsUpserted: stats.listingsUpserted,
    listingsMarkedUnavailable: stats.listingsMarkedUnavailable,
    propertiesUpserted: stats.propertiesUpserted,
    residentsUpserted: stats.residentsUpserted,
    leasesUpserted: stats.leasesUpserted,
    leasesEnded: stats.leasesEnded,
    residentsMovedOut: stats.residentsMovedOut,
    workOrdersUpserted: stats.workOrdersUpserted,
    delinquenciesUpdated: stats.delinquenciesUpdated,
    warnings: stats.warnings.slice(0, 50), // cap to avoid runaway JSON
    phaseWarnings, // operator-visible per-phase plan-limitation notices
    phasesCompleted,
    phasesSkipped,
    totalPhases,
    completedAt: new Date().toISOString(),
    fullBackfill: !!options.fullBackfill,
    phaseFailures,
  };

  // Partial vs hard-failure distinction. Pre-fix any phase failure set
  // lastError, which flipped the integration status to "failed" and
  // surfaced a rose "AppFolio sync failed" banner on every portal
  // page — even when 5 of 6 phases pulled data successfully. This is
  // what left SG Real Estate staring at a 20-day-old red banner.
  //
  // Now:
  //   - Zero phases completed   → hard failure: set lastError, hold
  //     lastSyncAt at the prior value so the freshness window doesn't
  //     advance over data we don't have.
  //   - Some phases completed   → partial success: clear lastError,
  //     advance lastSyncAt to NOW. Warnings live in lastSyncStats.
  //     Status pill shows "Partial sync" amber, not rose "failed".
  //   - All phases completed    → clean: advance lastSyncAt, clear
  //     lastError.
  try {
    await prisma.appFolioIntegration.update({
      where: { orgId },
      data: {
        syncStatus: anyPhaseCompleted ? "idle" : "error",
        syncStartedAt: null,
        // Advance lastSyncAt whenever ANY phase wrote data. The freshness
        // banner ("AppFolio data is stale, last sync 20d ago") was
        // misleading operators into thinking nothing was syncing —
        // when in reality, properties/residents/leases ARE current and
        // only one phase (leads/guest_cards) was broken.
        lastSyncAt: anyPhaseCompleted ? new Date() : integration.lastSyncAt,
        lastError: !anyPhaseCompleted ? topLevelError : null,
        lastSyncStats: persistedStats,
      },
    });

    // Retire the backfill request — but only if this run actually pulled
    // data (a hard failure must keep the request armed for the next tick),
    // and only if no NEWER request arrived while we were in flight. An
    // operator activating a second property mid-run stamps a later
    // timestamp; the `lte` guard leaves that one armed instead of
    // swallowing it, which would have left the second building empty.
    if (anyPhaseCompleted && backfillRequestedAt) {
      await prisma.appFolioIntegration.updateMany({
        where: { orgId, backfillRequestedAt: { lte: backfillRequestedAt } },
        data: { backfillRequestedAt: null },
      });
    }

    await prisma.auditEvent.create({
      data: {
        orgId,
        action: AuditAction.SETTING_CHANGE,
        entityType: "AppFolioIntegration",
        entityId: integration.id,
        description: appfolioSyncAuditDescription(
          anyPhaseCompleted,
          topLevelError,
        ),
        diff: {
          leadsUpserted: stats.leadsUpserted,
          toursUpserted: stats.toursUpserted,
          tenantsMatched: stats.tenantsMatched,
          listingsUpserted: stats.listingsUpserted,
          propertiesUpserted: stats.propertiesUpserted,
          residentsUpserted: stats.residentsUpserted,
          leasesUpserted: stats.leasesUpserted,
          workOrdersUpserted: stats.workOrdersUpserted,
          delinquenciesUpdated: stats.delinquenciesUpdated,
          warnings: stats.warnings,
          fullBackfill: !!options.fullBackfill,
          fromDate: fromDate.toISOString(),
          toDate: toDate.toISOString(),
        } as Prisma.InputJsonValue,
      },
    });
  } catch (err) {
    console.warn("[appfolio-sync] failed to record completion", err);
  }

  // On-data-arrival insight pass — fires after the sync row commits so
  // detectors see the just-written properties / leases / residents and
  // surface insights within minutes of the user clicking "Connect
  // AppFolio". Non-blocking; errors are caught inside the trigger.
  if (anyPhaseCompleted) {
    try {
      const { triggerInsightsForOrg } = await import("@/lib/insights/triggers");
      triggerInsightsForOrg(orgId, "appfolio_sync_complete");
    } catch (err) {
      console.warn("[appfolio-sync] failed to trigger insights", err);
    }
  }

  return {
    ok: anyPhaseCompleted,
    stats,
    error: !anyPhaseCompleted ? topLevelError ?? undefined : undefined,
  };
}

/**
 * AuditEvent description for a finished sync. Zero completed phases is a hard
 * failure (matches the integration row's syncStatus "error"), not "completed
 * with warnings". The admin activity tab keys off these prefixes. Action stays
 * SETTING_CHANGE: AuditAction has no failure value and adding one needs a
 * migration.
 */
export function appfolioSyncAuditDescription(
  anyPhaseCompleted: boolean,
  topLevelError: string | null,
): string {
  if (!anyPhaseCompleted) {
    return `AppFolio sync failed: ${topLevelError ?? "no phases completed"}`;
  }
  return topLevelError
    ? `AppFolio sync completed with warnings: ${topLevelError}`
    : "AppFolio sync completed";
}

// Exported for the dedup regression test (__tests__/appfolio-lead-dedup.test.ts).
export async function upsertAppfolioLead(
  orgId: string,
  mapped: MappedLead,
  propertyId: string | null
): Promise<void> {
  const where = {
    orgId_externalSystem_externalId: {
      orgId,
      externalSystem: EXTERNAL_SYSTEM,
      externalId: mapped.externalId,
    },
  } as const;

  const data = {
    firstName: mapped.firstName,
    lastName: mapped.lastName,
    email: mapped.email,
    phone: mapped.phone,
    source: mapped.source,
    sourceDetail: mapped.sourceDetail,
    status: mapped.status,
    desiredMoveIn: mapped.desiredMoveIn,
    budgetMaxCents: mapped.budgetMaxCents,
    preferredUnitType: mapped.preferredUnitType,
    notes: mapped.notes,
    lastActivityAt: new Date(),
    propertyId: propertyId ?? undefined,
  };

  // AppFolio's own lead source ("Zillow", "Apartments.com"...) as a traffic
  // source, flagged reportedBy:"appfolio". Fill-only: never replaces a source
  // our own tracking (or an earlier sync) already recorded.
  const reported = attributionFromReportedSource(mapped.sourceDetail, "appfolio");

  const existing = await prisma.lead.findUnique({ where, select: { id: true, trafficSource: true } });
  if (existing) {
    await prisma.lead.update({
      where,
      data: { ...data, ...(existing.trafficSource ? {} : attributionColumns(reported)) },
    });
    return;
  }

  // Dedup against an application-created lead. The applications phase creates a
  // Lead with externalId `application:<id>` for any applicant without a prior
  // guest_card lead. When the guest_card for that same person later lands, the
  // findUnique above misses (different externalId) and we'd spawn a SECOND Lead
  // row for the same prospect. Before creating, adopt the application-created
  // lead — same (orgId, propertyId, email) — by switching its identity to the
  // guest_card key and updating its fields. The update targets the row by its
  // primary id, so two concurrent syncs converge on the same row; the worst
  // case is a redundant update, never a duplicate.
  const email = mapped.email?.toLowerCase();
  if (email && propertyId) {
    const applicantLead = await prisma.lead.findFirst({
      where: {
        orgId,
        propertyId,
        externalSystem: EXTERNAL_SYSTEM,
        externalId: { startsWith: "application:" },
        email: { equals: escapeLikePattern(email), mode: "insensitive" },
      },
      select: { id: true, trafficSource: true },
    });
    if (applicantLead) {
      await prisma.lead.update({
        where: { id: applicantLead.id },
        data: {
          // Adopt the guest_card identity so future syncs match via findUnique.
          externalId: mapped.externalId,
          ...data,
          ...(applicantLead.trafficSource ? {} : attributionColumns(reported)),
        },
      });
      return;
    }
  }

  await prisma.lead.create({
    data: {
      orgId,
      externalSystem: EXTERNAL_SYSTEM,
      externalId: mapped.externalId,
      firstName: mapped.firstName,
      lastName: mapped.lastName,
      email: mapped.email,
      phone: mapped.phone,
      source: mapped.source,
      sourceDetail: mapped.sourceDetail,
      status: mapped.status,
      desiredMoveIn: mapped.desiredMoveIn,
      budgetMaxCents: mapped.budgetMaxCents,
      preferredUnitType: mapped.preferredUnitType,
      notes: mapped.notes,
      propertyId: propertyId ?? null,
      ...attributionColumns(reported),
      firstSeenAt: mapped.createdAt ?? new Date(),
      lastActivityAt: new Date(),
    },
  });
}

// COUNTER ONLY — does not mutate (2026-08-02). This used to promote the
// matched lead to SIGNED with `convertedAt: new Date()`, i.e. sync time,
// which spiked the report's traced-signings number on first sync. SIGNED
// promotion now belongs to the residents phase (upsertResident ->
// promoteLinkedLead). One query: every lead returned by the exact `in`
// match is by definition a match, so no per-lead re-lookup is needed.
export async function countTenantLeadMatches(
  orgId: string,
  tenantEmails: Set<string>,
  tenantsByEmail: Map<string, MappedTenant>,
): Promise<number> {
  if (tenantEmails.size === 0) return 0;
  const matchingLeads = await prisma.lead.findMany({
    where: { orgId, email: { in: Array.from(tenantEmails) } },
    select: { email: true },
  });
  let matched = 0;
  for (const lead of matchingLeads) {
    if (lead.email && tenantsByEmail.has(lead.email)) matched += 1;
  }
  return matched;
}

// ---------------------------------------------------------------------------
// Slug helper for auto-created Property rows from property_directory. The
// schema requires unique (orgId, slug); collisions get -2, -3, etc.
async function uniquePropertySlug(orgId: string, name: string): Promise<string> {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "property";
  let candidate = base;
  let n = 2;
  while (n <= 50) {
    const existing = await prisma.property.findFirst({
      where: { orgId, slug: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
    candidate = `${base}-${n++}`;
  }
  return `${base}-${Date.now().toString(36)}`;
}

// ---------------------------------------------------------------------------
// Showing upsert. Matches the AppFolio showing to an existing Lead via
// the AppFolio guest_card_id stored on Lead.externalId. Falls through
// to "no_lead" when the guest card hasn't synced yet — re-run the next
// sync after guest_cards lands and the showing will attach.
// ---------------------------------------------------------------------------
async function upsertAppfolioShowing(
  orgId: string,
  mapped: MappedShowing,
): Promise<"ok" | "no_lead"> {
  if (!mapped.leadExternalId) return "no_lead";

  const lead = await prisma.lead.findUnique({
    where: {
      orgId_externalSystem_externalId: {
        orgId,
        externalSystem: EXTERNAL_SYSTEM,
        externalId: mapped.leadExternalId,
      },
    },
    select: { id: true, propertyId: true },
  });
  if (!lead) return "no_lead";

  // Tour requires propertyId; fall back to the lead's propertyId. When the
  // lead doesn't have one set, only guess the org's single ACTIVE property.
  // For a multi-property org, guessing "first ACTIVE" mis-attributes the tour
  // to the wrong building (inflating its metrics, starving the real one), so
  // skip-with-warning instead — matching the no-guess rule used by the
  // residents/leases/work-orders/applications phases.
  let propertyId = lead.propertyId;
  if (!propertyId) {
    const activeProps = await prisma.property.findMany({
      where: { orgId, lifecycle: "ACTIVE" },
      select: { id: true },
      orderBy: { createdAt: "asc" },
      take: 2,
    });
    if (activeProps.length !== 1) {
      // Zero active → nothing to attach to; multiple active → ambiguous, do
      // not guess. The operator can re-assign once the lead resolves a property.
      console.warn(
        `[appfolio-sync] showing ${mapped.externalId}: lead ${lead.id} has no propertyId and org ${orgId} has ${activeProps.length} active properties — skipping to avoid wrong-building attribution`,
      );
      return "no_lead";
    }
    propertyId = activeProps[0].id;
  }

  const existing = await prisma.tour.findFirst({
    where: {
      externalSystem: EXTERNAL_SYSTEM,
      externalId: mapped.externalId,
      property: { orgId },
    },
    select: { id: true },
  });
  if (existing) {
    await prisma.tour.update({
      where: { id: existing.id },
      data: {
        status: mapped.status,
        scheduledAt: mapped.scheduledAt,
        completedAt: mapped.completedAt,
        notes: mapped.notes,
      },
    });
  } else {
    await prisma.tour.create({
      data: {
        leadId: lead.id,
        propertyId,
        externalSystem: EXTERNAL_SYSTEM,
        externalId: mapped.externalId,
        status: mapped.status,
        scheduledAt: mapped.scheduledAt,
        completedAt: mapped.completedAt,
        notes: mapped.notes,
      },
    });
  }

  // Roll the Lead status forward so the funnel reflects reality (deep-audit
  // P0, 2026-07-22: AppFolio-synced tours previously never touched
  // Lead.status, and the attribution funnel reads Lead.status — so synced
  // tours were invisible to "Toured" counts). Mirrors the application
  // phase's atomic monotonic promotion: updateMany over strictly
  // lower-ranked statuses only, never demotes, race-safe across
  // concurrent syncs. NO_SHOW / CANCELLED promote nothing.
  const promoteTo: LeadStatus | null =
    mapped.status === "COMPLETED"
      ? ("TOURED" as LeadStatus)
      : mapped.status === "SCHEDULED" || mapped.status === "REQUESTED"
        ? ("TOUR_SCHEDULED" as LeadStatus)
        : null;
  if (promoteTo) {
    const RANK: LeadStatus[] = [
      "NEW",
      "CONTACTED",
      "TOUR_SCHEDULED",
      "TOURED",
      "APPLICATION_SENT",
      "APPLIED",
      "SIGNED",
    ] as LeadStatus[];
    const lowerRanked = RANK.slice(0, RANK.indexOf(promoteTo));
    if (lowerRanked.length > 0) {
      await prisma.lead.updateMany({
        where: { id: lead.id, status: { in: lowerRanked } },
        data: { status: promoteTo, lastActivityAt: new Date() },
      });
    }
  }

  return "ok";
}

// Initial Lead status when an application creates its own lead. STARTED means
// the applicant only began the form (APPLICATION_SENT); any further state means
// they actually applied (APPLIED). The Application row carries the precise
// status (e.g. DENIED) for the dashboard; the lead funnel just needs the stage.
function initialLeadStatusForApplication(
  status: MappedApplication["status"],
): LeadStatus {
  return status === "STARTED" ? LeadStatus.APPLICATION_SENT : LeadStatus.APPLIED;
}

// ---------------------------------------------------------------------------
// Application upsert. Matches the AppFolio applicant to an existing Lead by
// email (the most reliable cross-system join key). When no same-property lead
// exists, one is CREATED from the applicant — an application is itself a lead,
// so it's never dropped. Returns:
//   "ok"      — upserted (insert OR update), lead matched or created
//   "no_lead" — applicant had no email at all; row skipped (can't dedup)
// ---------------------------------------------------------------------------
async function upsertAppfolioApplication(
  orgId: string,
  mapped: MappedApplication,
  propertyId: string,
): Promise<"ok" | "no_lead"> {
  // Match by email (case-insensitive) scoped to this org + PROPERTY ONLY.
  // The previous same-org fallback attached the application to a matching lead
  // at a DIFFERENT property — mis-attributing it to the wrong building, so we
  // never reach across properties. (Codex.)
  //
  // If no same-property lead exists, we CREATE one: a person who submitted a
  // rental application IS a lead — the strongest signal there is. Previously
  // these were dropped ("no_lead"), which silently lost every application on
  // AppFolio plans where the guest_cards (leads) phase isn't available — the
  // application phase was gated on a leads phase that never ran. The created
  // lead is keyed on a namespaced external id so re-syncs are idempotent and
  // two concurrent syncs can't duplicate it.
  const email = mapped.email?.toLowerCase();
  if (!email) return "no_lead"; // no email → cannot dedup; skip rather than create duplicates each sync
  let leadId: string;
  // Have we already stored THIS AppFolio application? backendAppId (the
  // rental_application_id) is unique per application, so resolve it first and
  // keep it on whatever lead it already lives on. Without this, if a
  // guest_card lead with the same email/property landed AFTER we created the
  // applicant-lead, the email match below could pick the new lead and the
  // (leadId, backendAppId) upsert would spawn a SECOND Application row for the
  // same application. (Codex.)
  const existingApp = await prisma.application.findFirst({
    where: { backendAppId: mapped.externalId, property: { orgId } },
    select: { leadId: true },
  });
  const existingLead = existingApp
    ? null
    : await prisma.lead.findFirst({
        where: {
          orgId,
          propertyId,
          email: { equals: escapeLikePattern(email), mode: "insensitive" },
        },
        select: { id: true },
      });
  if (existingApp) {
    leadId = existingApp.leadId;
  } else if (existingLead) {
    leadId = existingLead.id;
  } else {
    const created = await prisma.lead.upsert({
      where: {
        orgId_externalSystem_externalId: {
          orgId,
          externalSystem: EXTERNAL_SYSTEM,
          externalId: `application:${mapped.externalId}`,
        },
      },
      create: {
        orgId,
        externalSystem: EXTERNAL_SYSTEM,
        externalId: `application:${mapped.externalId}`,
        firstName: mapped.firstName,
        lastName: mapped.lastName,
        email: mapped.email,
        phone: mapped.phone,
        source: LeadSource.OTHER,
        sourceDetail: APPFOLIO_APPLICATION_SOURCE,
        status: initialLeadStatusForApplication(mapped.status),
        desiredMoveIn: mapped.desiredMoveIn,
        propertyId,
        firstSeenAt: mapped.appliedAt ?? mapped.receivedAt ?? new Date(),
        lastActivityAt: new Date(),
      },
      // Found via the namespaced key (a prior sync created it). Leave identity
      // fields alone; the application upsert + status promotion below keep the
      // funnel current.
      update: {},
      select: { id: true },
    });
    leadId = created.id;
  }

  const applicantData = {
    firstName: mapped.firstName,
    lastName: mapped.lastName,
    email: mapped.email,
    unitName: mapped.unitName,
    desiredMoveIn: mapped.desiredMoveIn?.toISOString() ?? null,
    screeningStatus: mapped.screeningStatus,
    applicantRole: mapped.applicantRole,
  };

  const writeData = {
    status: mapped.status,
    appliedAt: mapped.appliedAt,
    decidedAt: mapped.decidedAt,
    receivedAt: mapped.receivedAt,
    desiredMoveIn: mapped.desiredMoveIn,
    unitName: mapped.unitName,
    unitExternalId: mapped.unitExternalId,
    applicationGroupId: mapped.applicationGroupId,
    applicantRole: mapped.applicantRole,
    screeningStatus: mapped.screeningStatus,
    propertyId,
    applicantData,
  };

  // Idempotent upsert keyed on the (leadId, backendAppId) unique constraint.
  // backendAppId carries the AppFolio applicant id, so re-syncs update in
  // place instead of duplicating — and concurrent syncs can't race a
  // find-then-create gap.
  await prisma.application.upsert({
    where: {
      leadId_backendAppId: {
        leadId,
        backendAppId: mapped.externalId,
      },
    },
    create: {
      leadId,
      backendAppId: mapped.externalId,
      ...writeData,
    },
    update: writeData,
  });

  // Roll the Lead status forward so the funnel reflects reality. We use the
  // SAME rule whether the lead was matched or created: anything beyond STARTED
  // means they actually applied (APPLIED); STARTED means they only began the
  // form (APPLICATION_SENT). Previously a pre-existing lead was promoted only
  // for APPROVED/SUBMITTED, so an UNDER_REVIEW/DENIED/WITHDRAWN application left
  // a NEW lead stuck at NEW while a freshly-created lead for the same status
  // started at APPLIED — inconsistent. (Codex.)
  const promoteTo = initialLeadStatusForApplication(mapped.status);
  {
    // Single atomic conditional update: only promote when the lead is at a
    // strictly lower-ranked status. updateMany with `status: { in: lower }`
    // avoids the read-modify-write race two concurrent syncs would hit, and
    // never demotes (LOST / UNQUALIFIED / SIGNED are outside `lower`, so they
    // never match). A DB failure here surfaces to the phase handler rather
    // than being swallowed.
    const RANK: LeadStatus[] = [
      "NEW",
      "CONTACTED",
      "TOUR_SCHEDULED",
      "TOURED",
      "APPLICATION_SENT",
      "APPLIED",
      "SIGNED",
    ] as LeadStatus[];
    const lowerRanked = RANK.slice(0, RANK.indexOf(promoteTo));
    if (lowerRanked.length > 0) {
      await prisma.lead.updateMany({
        where: { id: leadId, status: { in: lowerRanked } },
        data: { status: promoteTo, lastActivityAt: new Date() },
      });
    }
  }

  return "ok";
}

// ---------------------------------------------------------------------------
// Resident upsert — keyed on (orgId, externalSystem, externalId). Best-effort
// match to an existing Lead (email → phone → name, unambiguous-only; shared
// rules in lib/leads/lead-lease-link.ts) so the Resident row carries leadId.
// Exported for tests (same precedent as upsertAppfolioLead).
/**
 * Promote a lead that just gained a Resident link to SIGNED.
 *
 * Without this the widened matcher was half-wired: upsertResident wrote
 * Resident.leadId for phone/name matches, but only the email path (phase 2
 * markLeadSignedByTenant) ever set Lead.convertedAt — and the report's
 * tracedSignedLeads requires convertedAt in the period. So a phone- or
 * name-linked resident produced a link that no report could ever count.
 *
 * Monotonic and idempotent: LOST/UNQUALIFIED/SIGNED are excluded by
 * LEAD_STATUSES_BELOW_SIGNED, so a re-sync can't resurrect a corrected
 * lead or re-stamp convertedAt on one already signed. convertedAt anchors
 * to the resident's move-in (the real signing evidence available here),
 * matching the manual route's lease-start anchor as closely as the
 * AppFolio payload allows.
 */
async function promoteLinkedLead(
  db: Prisma.TransactionClient,
  leadId: string,
  mapped: MappedResident,
): Promise<void> {
  await db.lead.updateMany({
    where: { id: leadId, status: { in: LEAD_STATUSES_BELOW_SIGNED } },
    data: {
      status: LeadStatus.SIGNED,
      convertedAt: mapped.moveInDate ?? new Date(),
      lastActivityAt: new Date(),
    },
  });
}

export async function upsertResident(
  orgId: string,
  propertyId: string,
  listingId: string | null,
  mapped: MappedResident,
  leadMatchIndex: LeadMatchIndex,
): Promise<string> {
  const matchEvaluation = evaluateResidentLeadMatch(
    leadMatchIndex.candidates,
    {
      email: mapped.email,
      phone: mapped.phone,
      firstName: mapped.firstName,
      lastName: mapped.lastName,
      propertyId,
    },
  );
  const leadId =
    matchEvaluation.status === "matched" ? matchEvaluation.leadId : null;

  const where = {
    orgId_externalSystem_externalId: {
      orgId,
      externalSystem: EXTERNAL_SYSTEM,
      externalId: mapped.externalId,
    },
  } as const;
  const data = {
    propertyId,
    listingId,
    leadId,
    firstName: mapped.firstName,
    lastName: mapped.lastName,
    email: mapped.email,
    phone: mapped.phone,
    status: mapped.status,
    unitNumber: mapped.unitNumber,
    moveInDate: mapped.moveInDate,
    moveOutDate: mapped.moveOutDate,
    noticeGivenDate: mapped.noticeGivenDate,
    monthlyRentCents: mapped.monthlyRentCents,
    raw: mapped.raw as unknown as Prisma.InputJsonValue,
  };

  return prisma.$transaction(async (tx) => {
    const existing = await tx.resident.findUnique({
      where,
      select: { id: true, leadId: true, leadLinkManual: true },
    });
    if (existing) {
      // Link precedence, strongest first:
      //   1. leadLinkManual — an operator linked OR unlinked this resident.
      //      Sync never touches leadId (even when it is null: that null IS
      //      the operator's decision, and re-linking would undo it every
      //      tick).
      //   2. existing.leadId — first-write-wins for auto-matches. The old
      //      unconditional write nulled an existing link whenever this run's
      //      matching came up empty, destroying the proof chain.
      //   3. this run's match.
      const nextLeadId = existing.leadLinkManual
        ? existing.leadId
        : (existing.leadId ?? leadId);

      await tx.resident.update({
        where,
        data: { ...data, leadId: nextLeadId },
      });
      // Promote on EVERY run that has an auto-managed link, not only on the
      // transition. promoteLinkedLead is a no-op once the lead is SIGNED (or
      // LOST/UNQUALIFIED), so this is idempotent — and unlike a
      // transition-only call it retries after a failed promotion instead of
      // stranding a link with no convertedAt forever. Operator-managed links
      // are skipped: the link route already promoted, and re-promoting would
      // fight an operator who deliberately moved the status back.
      if (nextLeadId && !existing.leadLinkManual) {
        await promoteLinkedLead(tx, nextLeadId, mapped);
      }
      if (!existing.leadLinkManual && !existing.leadId) {
        await recordLeadMatchDecision(tx, {
          orgId,
          propertyId,
          residentId: existing.id,
          evaluation: matchEvaluation,
        });
      }
      return existing.id;
    }
    const created = await tx.resident.create({
      data: {
        orgId,
        externalSystem: EXTERNAL_SYSTEM,
        externalId: mapped.externalId,
        ...data,
      },
    });
    if (leadId) await promoteLinkedLead(tx, leadId, mapped);
    await recordLeadMatchDecision(tx, {
      orgId,
      propertyId,
      residentId: created.id,
      evaluation: matchEvaluation,
    });
    return created.id;
  });
}

const MATCH_METHOD_DB: Record<OutcomeMatchMethod, LeadMatchMethod> = {
  phone_email: LeadMatchMethod.PHONE_EMAIL,
  name_email: LeadMatchMethod.NAME_EMAIL,
  name_phone: LeadMatchMethod.NAME_PHONE,
  exact_email: LeadMatchMethod.EXACT_EMAIL,
  normalized_email: LeadMatchMethod.NORMALIZED_EMAIL,
  exact_phone: LeadMatchMethod.EXACT_PHONE,
  normalized_phone: LeadMatchMethod.NORMALIZED_PHONE,
  fuzzy_composite: LeadMatchMethod.FUZZY_COMPOSITE,
  name_only: LeadMatchMethod.NAME_ONLY,
  none: LeadMatchMethod.NONE,
};

type MatchDecisionSnapshot = {
  propertyId: string | null;
  status: LeadMatchDecisionStatus;
  leadId: string | null;
  method: LeadMatchMethod;
  confidence: number;
  evidence: Prisma.JsonValue | null;
};

type CandidateEvidence = { leadId: unknown; confidence: unknown; method: unknown };

function candidatesOf(evidence: Prisma.JsonValue | null): CandidateEvidence[] {
  if (!evidence || typeof evidence !== "object" || Array.isArray(evidence)) return [];
  const list = (evidence as Record<string, unknown>).candidates;
  return Array.isArray(list) ? (list as CandidateEvidence[]) : [];
}

function reasonsOf(evidence: Prisma.JsonValue | null): unknown[] {
  if (!evidence || typeof evidence !== "object" || Array.isArray(evidence)) return [];
  const list = (evidence as Record<string, unknown>).reasons;
  return Array.isArray(list) ? list : [];
}

// True when a new sync decision says exactly what the resident's latest
// decision already says, for the same property (a resident who moves gets a
// fresh decision so the new property's review queue sees them). Field-by-field on purpose: Postgres jsonb reorders
// object keys, so a JSON.stringify comparison would never match.
export function isSameMatchDecision(
  prev: MatchDecisionSnapshot,
  next: MatchDecisionSnapshot,
): boolean {
  if (
    prev.propertyId !== next.propertyId ||
    prev.status !== next.status ||
    prev.leadId !== next.leadId ||
    prev.method !== next.method ||
    prev.confidence !== next.confidence
  ) {
    return false;
  }
  const [pr, nr] = [reasonsOf(prev.evidence), reasonsOf(next.evidence)];
  if (pr.length !== nr.length || pr.some((r, i) => r !== nr[i])) return false;
  const [pc, nc] = [candidatesOf(prev.evidence), candidatesOf(next.evidence)];
  return (
    pc.length === nc.length &&
    pc.every(
      (c, i) =>
        c.leadId === nc[i].leadId &&
        c.confidence === nc[i].confidence &&
        c.method === nc[i].method,
    )
  );
}

// Writes a decision only when it differs from the resident's latest one.
// Unmatched residents are re-evaluated every sync run; writing a row each
// time grew this table by ~24k rows/day for ONE org (half the database by
// 2026-12-14). The latest row still answers "what is the decision as of t"
// for every t, so skipping repeats loses nothing.
export async function recordLeadMatchDecision(
  db: Prisma.TransactionClient,
  args: {
    orgId: string;
    propertyId: string;
    residentId: string;
    evaluation: OutcomeMatchEvaluation;
  },
): Promise<void> {
  const status: LeadMatchDecisionStatus =
    args.evaluation.status === "matched"
      ? LeadMatchDecisionStatus.MATCHED
      : args.evaluation.status === "review"
        ? LeadMatchDecisionStatus.REVIEW_REQUIRED
        : args.evaluation.status === "ambiguous"
          ? LeadMatchDecisionStatus.AMBIGUOUS
          : LeadMatchDecisionStatus.UNMATCHED;

  const evidence = {
    reasons: [...args.evaluation.reasons],
    candidates: args.evaluation.candidates.map((candidate) => ({
      leadId: candidate.leadId,
      confidence: candidate.confidence,
      method: candidate.method,
    })),
  };
  const next: MatchDecisionSnapshot = {
    propertyId: args.propertyId,
    status,
    leadId: args.evaluation.leadId,
    method: MATCH_METHOD_DB[args.evaluation.method],
    confidence: args.evaluation.confidence,
    evidence,
  };

  const latest = await db.leadMatchDecision.findFirst({
    where: { residentId: args.residentId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      propertyId: true,
      status: true,
      leadId: true,
      method: true,
      confidence: true,
      evidence: true,
    },
  });
  if (latest && isSameMatchDecision(latest, next)) return;

  await db.leadMatchDecision.create({
    data: {
      orgId: args.orgId,
      propertyId: args.propertyId,
      residentId: args.residentId,
      leadId: next.leadId,
      status,
      method: next.method,
      confidence: next.confidence,
      evidence,
    },
  });
}

// ---------------------------------------------------------------------------
// Lease upsert — keyed on (orgId, externalSystem, externalId). Updates
// Resident.currentLeaseId if both exist.
async function upsertLease(
  orgId: string,
  propertyId: string,
  listingId: string | null,
  residentId: string | null,
  mapped: MappedLease,
): Promise<string> {
  const where = {
    orgId_externalSystem_externalId: {
      orgId,
      externalSystem: EXTERNAL_SYSTEM,
      externalId: mapped.externalId,
    },
  } as const;
  const data = {
    propertyId,
    listingId,
    residentId,
    status: mapped.status,
    startDate: mapped.startDate,
    endDate: mapped.endDate,
    monthlyRentCents: mapped.monthlyRentCents,
    securityDepositCents: mapped.securityDepositCents,
    termMonths: mapped.termMonths,
    raw: mapped.raw as unknown as Prisma.InputJsonValue,
  };

  let leaseId: string;
  const existing = await prisma.lease.findUnique({ where, select: { id: true } });
  if (existing) {
    await prisma.lease.update({ where, data });
    leaseId = existing.id;
  } else {
    const created = await prisma.lease.create({
      data: {
        orgId,
        externalSystem: EXTERNAL_SYSTEM,
        externalId: mapped.externalId,
        ...data,
      },
    });
    leaseId = created.id;
  }

  // Tie this lease as the resident's current lease if it's active/expiring
  // and the resident exists. Don't override a more-recent ACTIVE lease with
  // an older ENDED one.
  if (residentId && (mapped.status === "ACTIVE" || mapped.status === "EXPIRING")) {
    // currentLeaseId is @unique. When AppFolio re-points a lease at a
    // different tenant (roommate swap, re-keyed occupancy), the previous
    // holder still claims it and the update threw P2002, aborting the whole
    // leases phase (SG, 2026-11-25). Release it from anyone else first.
    await prisma.$transaction([
      prisma.resident.updateMany({
        where: { currentLeaseId: leaseId, id: { not: residentId } },
        data: { currentLeaseId: null },
      }),
      prisma.resident.update({
        where: { id: residentId },
        data: { currentLeaseId: leaseId },
      }),
    ]);
  }

  return leaseId;
}

// ---------------------------------------------------------------------------
// Work order upsert — keyed on (orgId, externalSystem, externalId).
async function upsertWorkOrder(
  orgId: string,
  propertyId: string,
  listingId: string | null,
  residentId: string | null,
  mapped: MappedWorkOrder,
): Promise<void> {
  const where = {
    orgId_externalSystem_externalId: {
      orgId,
      externalSystem: EXTERNAL_SYSTEM,
      externalId: mapped.externalId,
    },
  } as const;
  const data = {
    propertyId,
    listingId,
    residentId,
    workOrderNumber: mapped.workOrderNumber,
    status: mapped.status,
    priority: mapped.priority,
    category: mapped.category,
    title: mapped.title,
    description: mapped.description,
    unitNumber: mapped.unitNumber,
    vendorName: mapped.vendorName,
    vendorEmail: mapped.vendorEmail,
    reportedAt: mapped.reportedAt,
    scheduledFor: mapped.scheduledFor,
    completedAt: mapped.completedAt,
    estimatedCostCents: mapped.estimatedCostCents,
    actualCostCents: mapped.actualCostCents,
    raw: mapped.raw as unknown as Prisma.InputJsonValue,
  };
  const existing = await prisma.workOrder.findUnique({ where, select: { id: true } });
  if (existing) {
    await prisma.workOrder.update({ where, data });
    return;
  }
  await prisma.workOrder.create({
    data: {
      orgId,
      externalSystem: EXTERNAL_SYSTEM,
      externalId: mapped.externalId,
      ...data,
    },
  });
}
