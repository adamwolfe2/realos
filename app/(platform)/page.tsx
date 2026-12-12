import type { Metadata } from "next";
import { MARKETING } from "@/lib/copy/marketing";
import { BRAND_NAME } from "@/lib/brand";
import { Hero } from "@/components/home/hero";
import { Doors } from "@/components/home/doors";
import { LaunchSteps } from "@/components/home/launch-steps";
import { Faq } from "@/components/home/faq";
import { Proof } from "@/components/home/proof";

// Homepage: funnel clarity pass (2026-12-11). Five sections, each with one
// job, down from nine:
//
//   Hero         what LeaseStack does, for whom, ONE primary action (the
//                free audit), the doors, real customer proof, and the
//                product frame as the concrete example
//   Doors        "Start where it hurts": two equal door cards with a real
//                product artifact, price, first 14 days, and the next door;
//                the management-company door is a slim band underneath
//   LaunchSteps  the 14-day rollout next to the real PMS-sync numbers
//   Faq
//   Proof        price anchor strip + the same single CTA as the hero
//
// Cut because they repeated a beat the page already makes: the pinned
// dashboard walkthrough, the three capability rows (their artifacts moved
// into the door cards), the setup comparison, and the second copy of the
// report snapshot.

export const metadata: Metadata = {
  title: `${BRAND_NAME}: See which marketing produces signed leases`,
  description: MARKETING.home.hero.subhead,
};

export default function PlatformHome() {
  return (
    <div style={{ backgroundColor: "#FFFFFF", color: "#161616" }}>
      <Hero />
      <Doors />
      <LaunchSteps />
      <Faq />
      <Proof />
    </div>
  );
}
