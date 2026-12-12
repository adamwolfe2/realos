import type { Metadata } from "next";
import Link from "next/link";
import { DoorPage } from "@/components/platform/doors/door-page";
import { NetworkResults } from "@/components/platform/doors/network-results";

export const metadata: Metadata = {
  title: "Win new management contracts through LinkedIn | LeaseStack",
  description:
    "Reconnect with owners in your LinkedIn network. Choose groups, approve your own messages and track replies. $497 per month, cancel anytime.",
  alternates: { canonical: "/win-new-doors" },
};

export default function WinNewDoorsPage() {
  return (
    <DoorPage
      headline={
        <>
          Win new contracts with{" "}
          <span className="text-primary">owners you know.</span>
        </>
      }
      description="For third-party property management firms looking to manage more residential or commercial buildings. Book a call. We sort your LinkedIn connections into recent, warm and dormant groups and show you the counts before you pay."
      price="$497 per month · Cancel anytime"
      action={
        <Link
          href="/book-demo?door=new-doors"
          className="btn-primary justify-center"
        >
          Book a call
        </Link>
      }
      artifact={<NetworkResults />}
      steps={[
        [
          "See who’s in reach",
          "Bring your LinkedIn connections export (Connections.csv) to the call. We group contacts by the date you connected. Review the counts before you decide whether to start.",
        ],
        [
          "Approve your messages",
          "Choose which groups to reach. Write and approve a separate set of messages for each group in a form. Our team sets up the campaigns as drafts. You start them.",
        ],
        [
          "Follow up on replies",
          "Messages go out from your own LinkedIn account, with volume increasing gradually. Check the results panel for people messaged and replies by group.",
        ],
      ]}
      questions={[
        [
          "Who will I reach?",
          "You reach existing LinkedIn connections. This works best if your network already includes property owners or people who can introduce you to them.",
        ],
        [
          "How do you decide who counts as warm?",
          "We use the connection date in your export. Recent means up to 90 days, warm means 91 to 540 days, and dormant means more than 540 days. These groups tell you how long you’ve been connected, not when you last spoke.",
        ],
        [
          "Do I have to message all three groups?",
          "No. You choose the groups to include and review your messages before you start each campaign.",
        ],
        [
          "What counts as a result?",
          "The results panel counts people messaged and replies. A reply can be a simple acknowledgment. Your team handles the conversation and any management agreement.",
        ],
        [
          "How do I start and what does it cost?",
          "Book a call to review your group counts before paying. The service costs $497 per month. You can cancel anytime.",
        ],
      ]}
      related={[
        [
          "/get-leads",
          "Once you win the building, fill it",
          "Answer renter questions and book tours after hours.",
        ],
        [
          "/audit",
          "Show the owner which leads became leases",
          "Start with a free property audit and trace ad spend to signed leases.",
        ],
      ]}
    />
  );
}
