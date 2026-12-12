import type { Metadata } from "next";
import Link from "next/link";
import {
  SG_CASE_STUDY,
  CASE_STUDY_PATH,
  pct,
} from "@/lib/case-study/sg-real-estate";
import { CalendarCheck } from "lucide-react";
import { MobileScreen } from "@/components/home/walkthrough/mobile-screens";
import { DoorPage } from "@/components/platform/doors/door-page";
import { FoundationTrial } from "@/components/platform/doors/foundation-trial";
import { TRIAL_NAME, TRIAL_TERMS } from "@/lib/copy/marketing";

const results = SG_CASE_STUDY.sinceLaunch;

export const metadata: Metadata = {
  title: "Capture after-hours renter inquiries | LeaseStack",
  description:
    "Answer renters with an AI leasing chatbot, collect inquiries with a site pop-up and follow up from one scored inbox. Foundation starts with a 14-day free trial.",
  alternates: { canonical: "/get-leads" },
};

function LeadInbox() {
  return (
    <figure className="ls-card overflow-hidden">
      <figcaption className="px-4 py-4 text-sm font-medium md:px-6">
        Student Central (Sample), Berkeley, CA
      </figcaption>
      <div className="bg-secondary p-3 md:p-5">
        <MobileScreen beat={2} />
      </div>
      <div className="flex items-center gap-3 bg-accent p-4 text-sm md:px-6">
        <CalendarCheck className="shrink-0 text-primary" aria-hidden />
        <div>
          <p className="font-semibold">
            Dana R. · Tour confirmed for Sat at 11 AM
          </p>
          <p className="mt-1 text-[var(--gray-70)]">
            Booked by the chatbot at 9:42 PM
          </p>
        </div>
      </div>
    </figure>
  );
}

export default function GetLeadsPage() {
  return (
    <DoorPage
      headline={
        <>
          Stop losing renters <span className="text-primary">after hours.</span>
        </>
      }
      description="When renters visit your site after closing, an AI leasing chatbot answers questions and books tours. A pop-up collects emails. Your team starts the morning with one scored lead inbox. Setup takes about 14 days."
      price={`Foundation · $499 per property per month after the ${TRIAL_NAME}`}
      priceNote={TRIAL_TERMS}
      action={<FoundationTrial />}
      artifact={<LeadInbox />}
      steps={[
        [
          "Collect an email",
          "A renter browsing floor plans can use the site pop-up to leave an email address for updates on openings.",
        ],
        [
          "Book the tour tonight",
          "The chatbot answers questions about rent and availability. Renters can pick a tour time while the office is closed.",
        ],
        [
          "Know who to call first",
          "Open one inbox in the morning. Each lead has a score, a source and a next step, so you can see who needs a call and who already booked.",
        ],
      ]}
      proof={
        <section className="border-t border-border">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-7 md:px-10">
            <div>
              <h2 className="text-xl font-medium tracking-tight">
                {SG_CASE_STUDY.property}
              </h2>
              <p className="mt-1 text-sm text-[var(--gray-70)]">
                {results.label}
              </p>
            </div>
            <p className="text-pretty tabular-nums md:text-lg">
              <strong>
                {pct(results.chatSessionsCaptured, results.chatSessions)}%
              </strong>{" "}
              of website chats left contact details.{" "}
              <strong>{results.tracedLeasesFromChat} leases</strong> began as a
              website chat.
            </p>
            <Link
              href={CASE_STUDY_PATH}
              className="py-2 text-sm font-medium text-primary-dark underline underline-offset-4"
            >
              Read the case study
            </Link>
          </div>
        </section>
      }
      questions={[
        [
          "How soon can we go live?",
          "We get your property live in 14 days. We use your floor plans, pricing and availability to set up the chatbot. Setup time does not use up your trial.",
        ],
        [
          "Do we need a new website?",
          "You can add the chatbot and pop-up to your existing property site.",
        ],
        [
          "What if a renter asks a question the chatbot can’t answer?",
          "Your leasing team can read the conversation and follow up directly if the renter shared contact details.",
        ],
        [
          "Will this bring more traffic to our website?",
          "No. Foundation helps you reach renters already on your site. They can ask questions, share contact details or book a tour while they’re there.",
        ],
        [
          "What happens after the free trial?",
          `${TRIAL_TERMS} If you continue, Foundation costs $499 per property per month. You can cancel anytime.`,
        ],
      ]}
      related={[
        [
          "/audit",
          "Next: see which leads turn into leases",
          "Start a free property audit to see which sources produce signed leases.",
        ],
        [
          "/win-new-doors",
          "Run a management company?",
          "Win management contracts from owners you already know on LinkedIn.",
        ],
      ]}
    />
  );
}
