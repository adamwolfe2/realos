import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ generateObject: vi.fn(), streamText: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("ai", () => ({ generateObject: h.generateObject, streamText: h.streamText }));
vi.mock("@ai-sdk/anthropic", () => ({ anthropic: (id: string) => id }));
vi.mock("@/lib/db", () => ({
  prisma: {
    property: { findFirst: vi.fn(async () => null) },
    contentDraft: {
      findFirst: vi.fn(async () => ({ id: "d1", orgId: "o1", propertyId: null, format: "BLOG_POST", brief: "", targetQuery: null, aiContext: null, chatThread: null })),
    },
    organization: { findUnique: vi.fn(async () => ({ name: "Org" })) },
    siteIntelligence: { findUnique: vi.fn(async () => ({ brandVoice: "Cheeky and loud", pages: [] })) },
  },
}));
vi.mock("@/lib/brand/effective", () => ({
  effectiveBrandForOrg: async () => ({ name: "Brand", isWhiteLabeled: false }),
}));
vi.mock("@/lib/tenancy/scope", () => ({
  requireWritableWorkspace: async () => ({ orgId: "o1", userId: "u1", allowedPropertyIds: null }),
  ForbiddenError: class extends Error {},
  tenantWhere: () => ({}),
}));
vi.mock("@/lib/ai/quota", () => ({ checkAiQuota: async () => ({ allowed: true }) }));
vi.mock("@/lib/rate-limit", () => ({ aiCallLimiter: null, checkRateLimit: async () => ({ allowed: true }), rateLimited: vi.fn() }));
vi.mock("@/lib/billing/gate", () => ({ checkAiBillingGate: async () => ({ allowed: true }), aiBillingDeniedResponseBody: vi.fn() }));

import { POST } from "@/app/api/portal/content/[id]/chat/route";
import { FAIR_HOUSING_RULE } from "@/lib/copy/fair-housing";
import { WRITING_RULES } from "@/lib/copy/writing-rules";
import { generateNeighborhoodPage } from "@/lib/neighborhood/generate";
import { draftContent, type ContentFormat } from "@/lib/seo/draft-writer";

beforeEach(() => {
  vi.stubEnv("ANTHROPIC_API_KEY", "test");
  h.generateObject.mockReset().mockResolvedValue({ object: {} });
  h.streamText.mockReset().mockReturnValue({ toTextStreamResponse: () => new Response("ok") });
});
afterEach(() => vi.unstubAllEnvs());

const page = { orgId: "o1", city: "Berkeley", state: "CA", neighborhood: "Southside" } as Parameters<typeof generateNeighborhoodPage>[0];

describe("prompts that write public housing copy", () => {
  it("the fair housing rule names every protected class and bans school and safety ratings", () => {
    for (const word of ["race", "color", "religion", "national origin", "ancestry", "sex", "gender identity", "sexual orientation", "familial status", "marital status", "age", "disability", "immigration", "veteran", "source of income", "Never rate schools or safety"])
      expect(FAIR_HOUSING_RULE).toContain(word);
  });

  it("neighborhood pages get both rules and are never asked who lives there", async () => {
    await generateNeighborhoodPage(page);
    const { system, prompt } = h.generateObject.mock.calls[0]![0] as { system: string; prompt: string };
    expect(system).toContain(FAIR_HOUSING_RULE);
    expect(system).toContain(WRITING_RULES);
    expect(prompt).not.toMatch(/who lives there|family life|schools/i);
  });

  it("the placeholder page does not promise to describe residents", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const out = JSON.stringify(await generateNeighborhoodPage(page));
    expect(h.generateObject).not.toHaveBeenCalled();
    expect(out).not.toMatch(/kind of residents|—/);
  });

  it.each<ContentFormat>(["BLOG_POST", "NEIGHBORHOOD_PAGE", "PROPERTY_DESCRIPTION", "META_REWRITE", "FAQ_BLOCK", "AD_COPY"])(
    "%s drafts get both rules",
    async (format) => {
      // The empty model answer cannot be rendered; only the prompt that was sent matters here.
      await draftContent(format, { brief: "b", audience: "active 55+", property: { name: "P" } }).catch(() => null);
      const { system, prompt } = h.generateObject.mock.calls[0]![0] as { system: string; prompt: string };
      expect(prompt).toContain('never name or describe these people in the copy): "active 55+"');
      expect(system).toContain(FAIR_HOUSING_RULE);
      expect(system).toContain(WRITING_RULES);
      expect(system).not.toMatch(/ideal resident|schools\/employers/);
    },
  );

  it("the editor chat puts fair housing last, above brand voice and the user's request", async () => {
    const req = new Request("http://x", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", content: "hi" }] }) });
    const res = await POST(req as never, { params: Promise.resolve({ id: "d1" }) });
    expect(res.status).toBe(200);
    const { system } = h.streamText.mock.calls[0]![0] as { system: string };
    const at = ["Cheeky and loud", "<<APPLY_EDIT>>", WRITING_RULES, "ABSOLUTE RULES (these win over everything above", FAIR_HOUSING_RULE].map((t) => system.indexOf(t));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect(system).toContain("Never invent prices, amenities, distances or policies");
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });
});
