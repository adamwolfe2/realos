import { describe, it, expect, vi } from "vitest";
import {
  LeadMatchDecisionStatus,
  LeadMatchMethod,
  type Prisma,
} from "@prisma/client";

vi.mock("@/lib/db", () => ({ prisma: {} }));

import {
  isSameMatchDecision,
  recordLeadMatchDecision,
} from "@/lib/integrations/appfolio-sync";

/**
 * Regression: appfolio-sync re-evaluates every unmatched resident on every
 * run and used to write a LeadMatchDecision row each time, even when nothing
 * changed (~24k rows/day for one org; half the prod database on 2026-12-14).
 * A decision is written only when it differs from the resident's latest one.
 */

const unmatched = {
  propertyId: "p1",
  status: LeadMatchDecisionStatus.UNMATCHED,
  leadId: null,
  method: LeadMatchMethod.NONE,
  confidence: 0,
  // Key order differs on purpose: jsonb reorders keys on read.
  evidence: { candidates: [], reasons: ["no candidates"] } as Prisma.JsonValue,
};

const evaluation = {
  status: "none",
  leadId: null,
  method: "none",
  confidence: 0,
  reasons: ["no candidates"],
  candidates: [],
} as unknown as Parameters<typeof recordLeadMatchDecision>[1]["evaluation"];

function fakeTx(latest: unknown) {
  const create = vi.fn().mockResolvedValue({});
  const findFirst = vi.fn().mockResolvedValue(latest);
  const tx = {
    leadMatchDecision: { findFirst, create },
  } as unknown as Prisma.TransactionClient;
  return { tx, create, findFirst };
}

const args = { orgId: "org1", propertyId: "p1", residentId: "r1", evaluation };

describe("isSameMatchDecision", () => {
  it("treats an identical decision as the same despite jsonb key order", () => {
    const next = {
      ...unmatched,
      evidence: { reasons: ["no candidates"], candidates: [] },
    };
    expect(isSameMatchDecision(unmatched, next)).toBe(true);
  });

  it("detects a status change", () => {
    const next = {
      ...unmatched,
      status: LeadMatchDecisionStatus.REVIEW_REQUIRED,
    };
    expect(isSameMatchDecision(unmatched, next)).toBe(false);
  });

  it("detects a new candidate even when status is unchanged", () => {
    const next = {
      ...unmatched,
      evidence: {
        reasons: ["no candidates"],
        candidates: [{ leadId: "l9", confidence: 40, method: "name_only" }],
      },
    };
    expect(isSameMatchDecision(unmatched, next)).toBe(false);
  });

  it("treats a move to another property as a new decision", () => {
    expect(
      isSameMatchDecision(unmatched, { ...unmatched, propertyId: "p2" }),
    ).toBe(false);
  });

  it("detects changed reasons", () => {
    const next = {
      ...unmatched,
      evidence: { reasons: ["other"], candidates: [] },
    };
    expect(isSameMatchDecision(unmatched, next)).toBe(false);
  });
});

describe("recordLeadMatchDecision", () => {
  it("writes the first decision for a resident", async () => {
    const { tx, create } = fakeTx(null);
    await recordLeadMatchDecision(tx, args);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("skips a repeat of the latest decision", async () => {
    const { tx, create, findFirst } = fakeTx(unmatched);
    await recordLeadMatchDecision(tx, args);
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { residentId: "r1" } }),
    );
    expect(create).not.toHaveBeenCalled();
  });

  it("writes when the latest decision differs", async () => {
    const { tx, create } = fakeTx({
      ...unmatched,
      status: LeadMatchDecisionStatus.MANUAL_UNLINK,
    });
    await recordLeadMatchDecision(tx, args);
    expect(create).toHaveBeenCalledTimes(1);
  });
});
