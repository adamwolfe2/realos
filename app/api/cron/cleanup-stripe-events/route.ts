import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyCronAuth } from "@/lib/cron/auth";
import { recordCronRun } from "@/lib/health/cron-run";

export const maxDuration = 60;

const CRON_RUN_RETENTION_DAYS = 45;

// GET /api/cron/cleanup-stripe-events
// Daily at 03:00 UTC. Prunes ProcessedStripeEvent rows older than 30 days
// and CronRun rows older than CRON_RUN_RETENTION_DAYS.
// Stripe's retry window is 3 days; 30 days gives generous forensic margin.
export async function GET(req: NextRequest) {
  const authError = verifyCronAuth(req);
  if (authError) return authError;

  return recordCronRun("cleanup-stripe-events", async () => {
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const { count } = await prisma.processedStripeEvent.deleteMany({
      where: { processedAt: { lt: cutoff } },
    });
    // CronRun was never pruned (483k rows / 166 MB by 2026-12-14). Readers
    // look back at most 7 days (cron-health, /admin/system streaks); 45 days
    // keeps the monthly-report run visible on /admin/system between runs.
    const cronCutoff = new Date(
      Date.now() - CRON_RUN_RETENTION_DAYS * 24 * 60 * 60 * 1000,
    );
    const { count: cronRunsDeleted } = await prisma.cronRun.deleteMany({
      where: { startedAt: { lt: cronCutoff } },
    });
    return {
      result: NextResponse.json({
        ok: true,
        deleted: count,
        cutoff: cutoff.toISOString(),
        cronRunsDeleted,
        cronCutoff: cronCutoff.toISOString(),
      }),
      recordsProcessed: count + cronRunsDeleted,
    };
  });
}
