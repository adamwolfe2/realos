// Decides whether the uptime check should email ops. Alerts once when the
// database goes down and once when it recovers, never every tick. With no
// stored state (Redis unavailable) it alerts on every "down" so an outage is
// never silent, and stays quiet on "up".

export type UptimeState = "up" | "down";
export type UptimeAlert = "down" | "recovered" | null;

export function uptimeAlertFor(
  prev: UptimeState | null,
  now: UptimeState,
): UptimeAlert {
  if (now === "down") return prev === "down" ? null : "down";
  return prev === "down" ? "recovered" : null;
}
