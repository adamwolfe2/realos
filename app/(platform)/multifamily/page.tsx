import type { Metadata } from "next";
import { VerticalLanding } from "@/components/platform/vertical-landing";
import { PortfolioOccupancy } from "@/components/platform/artifacts/portfolio-occupancy";

export const metadata: Metadata = {
  title: "Multifamily leasing data across the portfolio",
  description:
    "Compare leasing progress across buildings. See which channels brought in renters and what each property spent per signed lease.",
};

export default function MultifamilyPage() {
  return (
    <VerticalLanding
      eyebrow="Multifamily"
      headline="Portfolio leasing data."
      headlineAccent="One dashboard."
      subhead="Compare leads, tours and signed leases across buildings. See which properties need attention this week."
      caption="Review results with your property teams and agency."
      artifact={<PortfolioOccupancy label="Your whole portfolio, one view" />}
      painsHeading="What portfolio averages can hide."
      modulesHeading="How to compare buildings."
      pains={[
        {
          title: "Rising costs at one property",
          body: "A steady average across the portfolio can hide a rise in the cost of signing a lease at one building.",
        },
        {
          title: "Clicks without tours",
          body: "A campaign can bring visitors to the site without filling the tour calendar. Your team and agency need both numbers to see the gap.",
        },
        {
          title: "Different results by building",
          body: "The channel that brings in signed leases at one address may produce only inquiries at another.",
        },
      ]}
      modules={[
        {
          title: "Property comparisons",
          body: "Compare how quickly leases are coming in, then open a property to review its leads and tours.",
        },
        {
          title: "Where renters first found you",
          body: "Trace a signed lease back to the renter’s first recorded inquiry and its source.",
        },
        {
          title: "Ad spend by property",
          body: "Review Google Ads and Meta spend with your agency. Compare the cost per lead and per signed lease at each building.",
        },
        {
          title: "Neighborhood search pages",
          body: "Give renters searching by neighborhood a direct path to the relevant property page.",
        },
        {
          title: "AI leasing assistant trained per building",
          body: "Floor plans, amenities, pricing guidance, and move-in dates loaded per property. The same assistant pattern, the right answers per address.",
        },
      ]}
    />
  );
}
