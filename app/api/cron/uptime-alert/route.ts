import { NextRequest, NextResponse } from "next/server";
import { Redis } from "@upstash/redis";
import { verifyCronAuth } from "@/lib/cron/auth";
import { checkDatabase } from "@/lib/health/checks";
import { AGENCY_ADMIN_EMAIL, FROM_EMAIL, getResend } from "@/lib/email/shared";
import { uptimeAlertFor, type UptimeState } from "@/lib/health/uptime-alert";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// GET /api/cron/uptime-alert
// Runs at :01 and :31 (vercel.json), inside the 5-minute window the :00/:30
// crons already keep Neon awake, so it adds no extra database wake-ups.
// Emails ops when the database goes down and when it recovers. Prod was down
// ~19h on 2026-12-13/14 (Neon quota) and nobody knew.
//
// Deliberately avoids the database for its own bookkeeping (no recordCronRun,
// no sendBrandedEmail suppression lookup): it must work while the DB is down.
const STATE_KEY = "uptime:database:state";
// AGENCY_ADMIN_EMAIL is stored in Vercel with a trailing newline: trim it.
const ALERT_TO = (process.env.UPTIME_ALERT_EMAIL || AGENCY_ADMIN_EMAIL).trim();

function redis(): Redis | null {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token =
    process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? new Redis({ url, token }) : null;
}

export async function GET(req: NextRequest) {
  const authError = verifyCronAuth(req);
  if (authError) return authError;

  const db = await checkDatabase();
  const now: UptimeState = db.status === "down" ? "down" : "up";

  const kv = redis();
  let prev: UptimeState | null = null;
  if (kv) {
    try {
      prev = (await kv.get<UptimeState>(STATE_KEY)) ?? null;
      await kv.set(STATE_KEY, now);
    } catch (err) {
      console.error("[uptime-alert] redis state read/write failed", err);
      prev = null; // fall back to alert-on-every-down
    }
  }

  const alert = uptimeAlertFor(prev, now);
  if (alert) {
    const subject =
      alert === "down"
        ? "LeaseStack is DOWN: database not responding"
        : "LeaseStack recovered: database responding again";
    const detail =
      alert === "down"
        ? (db.message ?? "no detail")
        : `latency ${db.latencyMs}ms`;
    const resend = getResend();
    if (!resend) {
      console.error(
        "[uptime-alert] Resend not configured; cannot send",
        subject,
      );
    } else {
      const { error } = await resend.emails.send({
        from: FROM_EMAIL,
        to: ALERT_TO,
        subject,
        text: `${subject}\n\n${detail}\n\nHealth: https://leasestack.co/api/health\nChecked ${new Date().toISOString()}`,
      });
      if (error) console.error("[uptime-alert] send failed", error);
    }
  }

  return NextResponse.json({ ok: true, database: now, previous: prev, alert });
}
