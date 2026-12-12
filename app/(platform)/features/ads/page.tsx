import type { Metadata } from "next";
import { FeaturePage } from "@/components/platform/feature-page";
import { ConfigTabs } from "@/components/platform/artifacts/config-tabs";
import { MANAGED_ADS_DESCRIPTION } from "@/lib/copy/product-claims";

export const metadata: Metadata = {
  title: "Google Ads and Meta performance tracking",
  description: MANAGED_ADS_DESCRIPTION,
};

export default function AdsFeaturePage() {
  return (
    <FeaturePage
      eyebrow="Ad attribution"
      headline="See which ads led to signed leases."
      subhead="Compare Google Ads and Meta spend with the tours and leases each campaign brought in. Your team runs the ads. LeaseStack tracks the results."
      artifact={<ConfigTabs />}
    />
  );
}
