import type { Metadata } from "next";
import { VerticalLanding } from "@/components/platform/vertical-landing";
import { ChatDemo } from "@/components/platform/artifacts/chat-demo";

export const metadata: Metadata = {
  title: "Student housing leasing data: fill beds on schedule",
  description:
    "Track pre-leasing progress before move-in day and see which channels brought students who signed.",
};

export default function StudentHousingPage() {
  return (
    <VerticalLanding
      eyebrow="Student housing"
      headline="Will you fill your beds"
      headlineAccent="by move-in day?"
      subhead="Check signed leases against your pre-leasing goal and see where students first found your property."
      caption="Built by an asset manager who ran a real student housing lease-up."
      artifact={<ChatDemo />}
      painsHeading="What student housing operators tell us."
      modulesHeading="How to track your lease-up."
      pains={[
        {
          title: "Pacing slips silently",
          body: "By the time monthly occupancy reports flag a slow lease-up, the academic calendar is already against you. That leaves less time to follow up before move-in.",
        },
        {
          title: "Connecting spend to signings",
          body: "Your agency can see which ads students clicked. Your leasing team knows who signed. A budget review needs both sides of the story.",
        },
        {
          title: "Parent co-signers and international applicants",
          body: "A parent asking about a co-signer form and a student applying from abroad may both need answers while the leasing office is closed.",
        },
      ]}
      modules={[
        {
          title: "Lease-up pacing built around the academic calendar",
          body: "Daily pacing against your pre-lease curve. Know if you are ahead, on track, or behind, by floor plan, by bed type, by campus.",
        },
        {
          title: "Channel attribution down to the signed lease",
          body: "Follow students from their first recorded inquiry through tours, applications and signed leases.",
        },
        {
          title: "Campaign results by property",
          body: "Compare what your team spent on Google Ads and Meta with the tours and leases each campaign produced.",
        },
        {
          title: "Availability from AppFolio",
          body: "Show students current listings on your site using availability synced from AppFolio.",
        },
        {
          title: "AI leasing assistant for after-hours inquiries",
          body: "Answers floor plan, pricing, and pet-policy questions overnight, routes international and parent-co-signer threads into the right intake, and hands warm leads to your team with full context in the morning.",
        },
        {
          title: "Monday report for asset managers",
          body: "A clean leasing report lands in the asset manager's inbox every Monday. Pacing, channel performance, what changed week over week, what to act on this week. No login required.",
        },
      ]}
    />
  );
}
