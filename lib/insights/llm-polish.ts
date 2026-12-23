import "server-only";
import { generateObject } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { z } from "zod";
import type { DetectedInsight } from "./types";
import { logUsage } from "@/lib/cost-tracker/log";
import { tokenCostUsd } from "@/lib/aeo/engines/pricing";

const POLISH_MODEL = "claude-haiku-4-5-20251001";

// ---------------------------------------------------------------------------
// LLM polish layer for detected insights.
//
// Detector rules emit accurate-but-template-y copy ("CPL spike at 47%
// over prior week"). This layer feeds the raw context through Claude
// Haiku to produce a tighter, operator-readable rewrite ("Your Google
// Ads CPL jumped from $34 to $48 this week — likely audience exhaustion
// or creative fatigue. Pause your weakest ad set first.").
//
// Design constraints:
//   - Polishing is OPTIONAL. Without ANTHROPIC_API_KEY the original
//     copy ships through unchanged. Detectors must always be useful
//     standalone.
//   - Batched: one Claude call per detector run, not per insight, so
//     a 30-insight pass is one API call (≤$0.005).
//   - Schema-validated: Claude returns structured (title, body,
//     suggestedAction) per insight. Failure to parse one insight
//     doesn't fail the batch — we fall back to the raw rule output.
//   - Never increases severity or invents context. Polish is purely
//     copywriting; the data is sacred.
// ---------------------------------------------------------------------------

const polishSchema = z.object({
  insights: z.array(
    z.object({
      id: z.string(),
      title: z.string().max(120),
      body: z.string().max(420),
      suggestedAction: z.string().max(220),
    }),
  ),
});

const SYSTEM_PROMPT = `You're a senior real estate operator's analyst. Operators are busy
multifamily / student housing / senior living managers who want
clear, calm direction — not jargon, not breathless alerts.

You'll receive a batch of detected insights with their raw template
copy + structured context. Rewrite each into:

- title (≤80 chars): plain-English headline. Lead with the property
  name when present and the metric that moved. No marketing
  language, no exclamation points, no emoji.
- body (≤300 chars): 1-2 sentences explaining the signal in operator
  language. Reference the actual numbers from context when present.
  Be specific. No "we noticed that" filler.
- suggestedAction (≤180 chars): one concrete next step. Use second
  person ("Pause the underperforming ad set"). Be opinionated.

Constraints:
- Never invent numbers not in the input context.
- Never escalate severity (don't add "urgent" / "critical" copy if
  the source severity is "info" or "warning").
- Use the property name verbatim. Don't abbreviate.
- US English. Numbers as digits ("12 leases" not "twelve leases").`;

/**
 * Polish a batch of detected insights via Claude Haiku. On any failure
 * (no key, API error, schema mismatch) returns the original insights
 * unchanged so the caller always gets usable output.
 */
// ~75 output tokens per polished insight. The old single call sent 25-97
// insights against maxOutputTokens 2048, got truncated JSON, and failed
// ~85% of runs (ApiUsage, May-Sep 2026). 10 per call leaves ~2.5x headroom.
export const POLISH_CHUNK_SIZE = 10;

const ALREADY_WRITTEN: ReadonlySet<string> = new Set(["ads_weekly_brief"]);

export async function polishInsights(
  insights: DetectedInsight[],
  /** Optional cost-attribution scope. signals-daily passes the orgId
   *  it's processing so /admin/costs can show "Acme Apartments cost
   *  $0.04 on insight polish this month." */
  cost?: { orgId?: string | null; propertyId?: string | null },
): Promise<DetectedInsight[]> {
  if (insights.length === 0) return insights;
  if (!process.env.ANTHROPIC_API_KEY) {
    return insights;
  }
  // Already-written prose (the weekly ads brief) is passed through as is:
  // the 420-char polish schema would cut it down and lose its decisions.
  const toPolish = insights.filter((i) => !ALREADY_WRITTEN.has(i.kind));
  if (toPolish.length < insights.length) {
    const done = await polishInsights(toPolish, cost);
    let cursor = 0;
    return insights.map((i) => (ALREADY_WRITTEN.has(i.kind) ? i : done[cursor++]));
  }
  const chunks: DetectedInsight[][] = [];
  for (let i = 0; i < insights.length; i += POLISH_CHUNK_SIZE) {
    chunks.push(insights.slice(i, i + POLISH_CHUNK_SIZE));
  }
  // Each chunk falls back to raw copy on its own failure. At most 3 calls
  // in flight so a large org doesn't burst the Anthropic rate limit.
  const polished: DetectedInsight[] = [];
  for (let i = 0; i < chunks.length; i += 3) {
    const group = await Promise.all(
      chunks.slice(i, i + 3).map((c) => polishBatch(c, cost)),
    );
    polished.push(...group.flat());
  }
  return polished;
}

/** Row already in the Insight table for the same (orgId, dedupeKey). */
export interface StoredInsightCopy {
  dedupeKey: string;
  status: string;
  severity: string;
  title: string;
  body: string;
  suggestedAction: string | null;
  context: unknown;
}

// Key-order-independent JSON so a jsonb round trip compares equal.
function stableJson(v: unknown): string {
  return JSON.stringify(v ?? null, (_k, x) =>
    x && typeof x === "object" && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)))
      : x,
  );
}

function needsPolish(i: DetectedInsight, s: StoredInsightCopy | undefined): boolean {
  if (!s) return true;
  // Dismissed / acted rows are never rewritten by upsertInsights; polishing them is waste.
  if (s.status !== "open" && s.status !== "acknowledged") return false;
  return s.severity !== i.severity || stableJson(s.context) !== stableJson(i.context);
}

/**
 * Regression (2026-12-23): every 30-minute run re-sent EVERY detected insight
 * to Haiku, ~1,000 calls/day for copy that had not changed. Only new insights,
 * or ones whose severity or numbers (context) moved, go to Claude now; the
 * rest keep the copy already stored.
 */
export async function polishChanged(
  insights: DetectedInsight[],
  stored: StoredInsightCopy[],
  cost?: { orgId?: string | null; propertyId?: string | null },
): Promise<DetectedInsight[]> {
  const byKey = new Map(stored.map((s) => [s.dedupeKey, s]));
  const fresh = insights.filter((i) => needsPolish(i, byKey.get(i.dedupeKey)));
  const done = await polishInsights(fresh, cost);
  let cursor = 0;
  return insights.map((i) => {
    const s = byKey.get(i.dedupeKey);
    if (needsPolish(i, s)) {
      const out = done[cursor++];
      // Same object back = polish failed (API error / no key). Mark it so the
      // stored context differs from the next run's and it gets retried.
      return out === i && !ALREADY_WRITTEN.has(i.kind)
        ? { ...i, context: { ...i.context, polishPending: true } }
        : out;
    }
    if (!s || (s.status !== "open" && s.status !== "acknowledged")) return i;
    return { ...i, title: s.title, body: s.body, suggestedAction: s.suggestedAction ?? undefined };
  });
}

async function polishBatch(
  insights: DetectedInsight[],
  cost?: { orgId?: string | null; propertyId?: string | null },
): Promise<DetectedInsight[]> {

  // Build a stable id for each insight in the batch so Claude can
  // address them by id without us depending on array order.
  const indexed = insights.map((i, idx) => ({
    id: `i${idx}`,
    insight: i,
  }));

  const prompt = buildPrompt(indexed);
  const startedAt = Date.now();

  try {
    const { object, usage } = await generateObject({
      model: anthropic(POLISH_MODEL),
      schema: polishSchema,
      prompt,
      maxOutputTokens: 2048,
    });
    const inputTokens = usage?.inputTokens ?? 0;
    const outputTokens = usage?.outputTokens ?? 0;
    await logUsage({
      provider: "anthropic",
      endpoint: `${POLISH_MODEL}/insight-polish`,
      status: "SUCCESS",
      costUsd: tokenCostUsd(POLISH_MODEL, inputTokens, outputTokens),
      durationMs: Date.now() - startedAt,
      orgId: cost?.orgId ?? null,
      propertyId: cost?.propertyId ?? null,
      meta: {
        model: POLISH_MODEL,
        inputTokens,
        outputTokens,
        batchSize: insights.length,
      },
    });

    const polishedById = new Map<
      string,
      { title: string; body: string; suggestedAction: string }
    >(object.insights.map((p) => [p.id, p]));

    return indexed.map(({ id, insight }) => {
      const p = polishedById.get(id);
      if (!p) return insight; // fallback to raw
      return {
        ...insight,
        title: p.title.trim() || insight.title,
        body: p.body.trim() || insight.body,
        suggestedAction:
          p.suggestedAction.trim() || insight.suggestedAction,
      };
    });
  } catch (err) {
    console.error(
      "[insights.polish] Claude polish failed; keeping raw rule copy:",
      err instanceof Error ? err.message : err,
    );
    await logUsage({
      provider: "anthropic",
      endpoint: `${POLISH_MODEL}/insight-polish`,
      status: "ERROR",
      costUsd: 0,
      durationMs: Date.now() - startedAt,
      orgId: cost?.orgId ?? null,
      propertyId: cost?.propertyId ?? null,
      meta: {
        model: POLISH_MODEL,
        batchSize: insights.length,
        error: err instanceof Error ? err.message : String(err),
      },
    });
    return insights;
  }
}

function buildPrompt(
  indexed: Array<{ id: string; insight: DetectedInsight }>,
): string {
  const items = indexed
    .map(({ id, insight }) => {
      const ctx = insight.context
        ? JSON.stringify(insight.context, null, 0)
        : "{}";
      return `id: ${id}
kind: ${insight.kind}
category: ${insight.category}
severity: ${insight.severity}
raw_title: ${insight.title}
raw_body: ${insight.body}
raw_action: ${insight.suggestedAction ?? ""}
context: ${ctx}`;
    })
    .join("\n---\n");

  return `${SYSTEM_PROMPT}

Insights to rewrite:

${items}

Return one polished insight per id in the same array order.`;
}
