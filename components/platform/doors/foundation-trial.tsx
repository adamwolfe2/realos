"use client";

import Link from "next/link";
import { featureKeysForTier } from "@/lib/billing/features";
import { savePricingIntent } from "@/lib/onboarding/pricing-intent";

export function FoundationTrial() {
  return (
    <Link
      href="/sign-up?plan=starter&properties=1&cycle=monthly"
      className="btn-primary justify-center"
      onClick={() => savePricingIntent(featureKeysForTier("STARTER"))}
    >
      Start free trial
    </Link>
  );
}
