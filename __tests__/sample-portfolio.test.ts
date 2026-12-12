import { describe, expect, it } from "vitest";
import {
  SAMPLE_CAPTURE,
  SAMPLE_CHANNELS,
  SAMPLE_COST_PER_LEASE,
  SAMPLE_DELTAS,
  SAMPLE_INSIGHTS,
  SAMPLE_LEAD_SHARES,
  SAMPLE_META_COST_PER_TOUR_RISE,
  SAMPLE_OCCUPANCY_PCT,
  SAMPLE_PORTFOLIO,
  SAMPLE_PROPERTY,
  SAMPLE_TOTALS,
  SAMPLE_WEEK,
  wholeShares,
} from "@/lib/marketing/sample-portfolio";

describe("sample portfolio", () => {
  it("matches the numbers the homepage report shows", () => {
    expect(SAMPLE_TOTALS.leads).toBe(168);
    expect(SAMPLE_TOTALS.tours).toBe(31);
    expect(SAMPLE_TOTALS.applications).toBe(11);
    expect(SAMPLE_TOTALS.leases).toBe(4);
    expect(SAMPLE_OCCUPANCY_PCT).toBe(91);
    expect(SAMPLE_LEAD_SHARES).toEqual([36, 27, 18, 10, 9]);
  });

  it("capture methods add up to the same leads", () => {
    expect(SAMPLE_CAPTURE.reduce((s, c) => s + c.leads, 0)).toBe(SAMPLE_TOTALS.leads);
  });

  it("every funnel stage narrows per channel", () => {
    for (const c of SAMPLE_CHANNELS) {
      expect(c.tours).toBeLessThanOrEqual(c.leads);
      expect(c.applications).toBeLessThanOrEqual(c.tours);
      expect(c.leases).toBeLessThanOrEqual(c.applications);
    }
  });

  it("cost per lease and deltas follow from spend", () => {
    expect(SAMPLE_TOTALS.spend).toBe(5580);
    expect(SAMPLE_COST_PER_LEASE).toBe(1395);
    expect(SAMPLE_DELTAS).toEqual({ leads: 14, tours: 7, spend: -6 });
    expect(SAMPLE_META_COST_PER_TOUR_RISE).toBe(22);
  });

  it("sister buildings are in the same metro and the week fits inside 28 days", () => {
    expect(SAMPLE_PORTFOLIO[0].leased).toBe(SAMPLE_PROPERTY.leased);
    expect(SAMPLE_PORTFOLIO.length).toBeLessThanOrEqual(3);
    expect(new Set(SAMPLE_PORTFOLIO.map((p) => p.location)).size).toBe(1);
    expect(SAMPLE_WEEK.leads).toBeLessThanOrEqual(SAMPLE_TOTALS.leads);
    expect(SAMPLE_WEEK.leases).toBeLessThanOrEqual(SAMPLE_TOTALS.leases);
  });

  it("never asks for creative or ad management", () => {
    for (const text of Object.values(SAMPLE_INSIGHTS)) {
      expect(text.toLowerCase()).not.toMatch(/creative|refresh the ad|launch|pause the/);
    }
  });

  it("wholeShares always sums to 100", () => {
    expect(wholeShares([1, 1, 1]).reduce((a, b) => a + b, 0)).toBe(100);
  });
});
