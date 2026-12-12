import type { Metadata } from "next";
import { VerticalLanding } from "@/components/platform/vertical-landing";
import { NurtureTimeline } from "@/components/platform/artifacts/nurture-timeline";

export const metadata: Metadata = {
  title: "Senior living leasing data built for the family decision",
  description:
    "Track family inquiries, tour requests and signed leases. See which channels brought families to your community.",
};

export default function SeniorLivingPage() {
  return (
    <VerticalLanding
      eyebrow="Senior living"
      headline="From a family’s first question"
      headlineAccent="to a tour."
      subhead="When a family calls back weeks later, your team can review the original chat, see what they asked and pick up the conversation."
      caption="See where families first found your community."
      artifact={<NurtureTimeline />}
      painsHeading="Where families need follow-up."
      modulesHeading="How your team can follow up."
      pains={[
        {
          title: "Time between visits",
          body: "A family may spend weeks comparing communities. By the time they call back, a different staff member may be answering.",
        },
        {
          title: "Questions after hours",
          body: "Someone comparing floor plans in the evening may want to check pricing or book a visit before the office opens.",
        },
        {
          title: "More than one decision-maker",
          body: "A family member may make the first inquiry while the future resident has questions of their own for the tour.",
        },
      ]}
      modules={[
        {
          title: "Property information for families",
          body: "Give prospective residents and their families a place to compare floor plans and check availability before they visit.",
        },
        {
          title: "Conversation history",
          body: "Review the questions a family asked in chat before you return their call.",
        },
        {
          title: "Ad performance by channel",
          body: "Compare Google Ads and Meta spend with tour requests and signed leases. Use the results in your next meeting with your agency.",
        },
        {
          title: "After-hours tour booking",
          body: "The chatbot answers questions about the property and helps families book a tour while the office is closed.",
        },
        {
          title: "Review monitoring",
          body: "Read recent Google reviews in one place and see which ones still need a reply.",
        },
        {
          title: "Weekly report for ownership",
          body: "Show the executive director where inquiries came from and how many turned into tours and signed leases.",
        },
      ]}
    />
  );
}
