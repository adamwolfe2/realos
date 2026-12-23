import { describe, it, expect, vi, beforeEach } from "vitest";
import type { DetectedInsight } from "@/lib/insights/types";

// ---------------------------------------------------------------------------
// Regression (2026-09-29): polishInsights sent 25-97 insights in ONE Haiku
// call capped at 2048 output tokens. The JSON truncated and ~85% of runs
// failed with "No object generated: could not parse the response." Batches
// must stay small, and one failed batch must not drop the others' polish.
// ---------------------------------------------------------------------------

const generateObject = vi.hoisted(() => vi.fn());
vi.mock("ai", () => ({ generateObject }));
vi.mock("@ai-sdk/anthropic", () => ({ anthropic: vi.fn(() => "model") }));
vi.mock("@/lib/cost-tracker/log", () => ({ logUsage: vi.fn(async () => {}) }));

const { polishInsights, polishChanged, POLISH_CHUNK_SIZE } = await import(
  "@/lib/insights/llm-polish"
);

function insight(n: number): DetectedInsight {
  return {
    kind: "traffic_drop",
    category: "traffic",
    severity: "info",
    title: `raw ${n}`,
    body: "raw body",
  } as unknown as DetectedInsight;
}

beforeEach(() => {
  process.env.ANTHROPIC_API_KEY = "test";
  generateObject.mockReset();
});

describe("polishInsights chunking", () => {
  it("splits a 27-insight run into calls of at most POLISH_CHUNK_SIZE and keeps order", async () => {
    generateObject.mockImplementation(async ({ prompt }: { prompt: string }) => {
      const ids = [...prompt.matchAll(/^id: (i\d+)$/gm)].map((m) => m[1]);
      expect(ids.length).toBeLessThanOrEqual(POLISH_CHUNK_SIZE);
      const titles = [...prompt.matchAll(/^raw_title: (.*)$/gm)].map((m) => m[1]);
      return {
        object: {
          insights: ids.map((id, k) => ({
            id,
            title: `polished ${titles[k]}`,
            body: "b",
            suggestedAction: "a",
          })),
        },
        usage: { inputTokens: 1, outputTokens: 1 },
      };
    });

    const input = Array.from({ length: 27 }, (_, i) => insight(i));
    const out = await polishInsights(input);

    expect(generateObject).toHaveBeenCalledTimes(3);
    expect(out.map((o) => o.title)).toEqual(input.map((_, i) => `polished raw ${i}`));
  });

  it("falls back to raw copy only for the batch that failed", async () => {
    let call = 0;
    generateObject.mockImplementation(async ({ prompt }: { prompt: string }) => {
      if (call++ === 1) throw new Error("No object generated");
      const ids = [...prompt.matchAll(/^id: (i\d+)$/gm)].map((m) => m[1]);
      return {
        object: {
          insights: ids.map((id) => ({ id, title: "P", body: "b", suggestedAction: "a" })),
        },
        usage: {},
      };
    });

    const out = await polishInsights(Array.from({ length: 25 }, (_, i) => insight(i)));

    expect(out).toHaveLength(25);
    expect(out.filter((o) => o.title === "P")).toHaveLength(15);
    expect(out[10].title).toBe("raw 10");
  });
});

// Regression (2026-12-23): every 30-minute run re-polished every insight
// (~1,000 Haiku calls/day). Unchanged insights must reuse stored copy.
describe("polishChanged", () => {
  const stored = (key: string, over: Record<string, unknown> = {}) => ({
    dedupeKey: key,
    status: "open",
    severity: "info",
    title: `stored ${key}`,
    body: "sb",
    suggestedAction: "sa",
    context: { b: 2, a: 1 },
    ...over,
  });
  const det = (key: string, over: Record<string, unknown> = {}) =>
    ({ ...insight(0), title: `raw ${key}`, dedupeKey: key, context: { a: 1, b: 2 }, ...over }) as DetectedInsight;

  beforeEach(() => {
    generateObject.mockImplementation(async ({ prompt }: { prompt: string }) => {
      const ids = [...prompt.matchAll(/^id: (i\d+)$/gm)].map((m) => m[1]);
      const titles = [...prompt.matchAll(/^raw_title: (.*)$/gm)].map((m) => m[1]);
      return {
        object: {
          insights: ids.map((id, k) => ({ id, title: `P ${titles[k]}`, body: "b", suggestedAction: "a" })),
        },
        usage: {},
      };
    });
  });

  it("makes no Claude call when nothing changed", async () => {
    const out = await polishChanged([det("k1"), det("k2")], [stored("k1"), stored("k2")]);
    expect(generateObject).not.toHaveBeenCalled();
    expect(out.map((o) => o.title)).toEqual(["stored k1", "stored k2"]);
  });

  it("polishes only new, re-scored, or changed-number insights, in order", async () => {
    const out = await polishChanged(
      [det("same"), det("new"), det("sev", { severity: "warning" }), det("ctx", { context: { a: 9, b: 2 } }), det("gone")],
      [stored("same"), stored("sev"), stored("ctx"), stored("gone", { status: "dismissed" })],
    );
    expect(generateObject).toHaveBeenCalledTimes(1);
    expect(out.map((o) => o.title)).toEqual(["stored same", "P raw new", "P raw sev", "P raw ctx", "raw gone"]);
  });

  it("marks a failed polish so the next run retries it", async () => {
    generateObject.mockRejectedValue(new Error("No object generated"));
    const [out] = await polishChanged([det("k1")], []);
    expect(out.title).toBe("raw k1");
    expect(out.context).toMatchObject({ polishPending: true });

    generateObject.mockReset();
    generateObject.mockResolvedValue({ object: { insights: [] }, usage: {} });
    await polishChanged([det("k1")], [stored("k1", { context: out.context })]);
    expect(generateObject).toHaveBeenCalledTimes(1);
  });
});
