import { describe, it, expect } from "vitest";
import { uptimeAlertFor } from "@/lib/health/uptime-alert";

// Regression: prod was down ~19h on 2026-12-13/14 with no alert.
describe("uptimeAlertFor", () => {
  it("alerts when the database first goes down", () => {
    expect(uptimeAlertFor("up", "down")).toBe("down");
  });
  it("does not repeat the alert while it stays down", () => {
    expect(uptimeAlertFor("down", "down")).toBeNull();
  });
  it("sends one recovery alert", () => {
    expect(uptimeAlertFor("down", "up")).toBe("recovered");
  });
  it("stays quiet while up", () => {
    expect(uptimeAlertFor("up", "up")).toBeNull();
  });
  it("alerts on every down when there is no stored state", () => {
    expect(uptimeAlertFor(null, "down")).toBe("down");
    expect(uptimeAlertFor(null, "up")).toBeNull();
  });
});
