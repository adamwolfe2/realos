import type { Metadata } from "next";
import Link from "next/link";
import { BRAND_NAME } from "@/lib/brand";
import { WeeklyReport } from "@/components/platform/artifacts/weekly-report";
import { SoftFramedArtifact } from "@/components/platform/soft-framed-artifact";
import { LabelChip } from "@/components/home/section-shell";

// ---------------------------------------------------------------------------
// /sample-report — public sample of the Monday-morning weekly email.
//
// Why this exists (2026-05-29): CapabilitiesRail capability 01 ("Weekly
// report that writes itself") used to link to `#product-tour` because no
// dedicated sample existed yet. That anchor jumped the user to the
// dashboard tour instead of showing them the actual report artifact, so
// the CTA underdelivered.
//
// This route renders the WeeklyReport artifact at full bleed, with
// contextual annotations under each section explaining what the operator
// is looking at and how it was assembled. Reuses the same artifact the
// capabilities rail shows on hover so the content stays in sync.
// ---------------------------------------------------------------------------

// Carbon tokens (app/globals.css) — this route predated the marketing site's
// visual-language adoption (ae3b53df) and carried the pre-Carbon slate/blue
// palette. Aligned here to match /, /pricing, /audit.
const ACCENT = "#0f62fe";
const INK = "#161616";
const BORDER = "#e0e0e0";
const MUTED = "#6f6f6f";

export const metadata: Metadata = {
  title: `Sample weekly report | ${BRAND_NAME}`,
  description:
    "See a sample Monday report showing where renters came from, which channels led to signed leases and what to review this week.",
};

const ANNOTATIONS = [
  {
    eyebrow: "Header",
    title: "The property and week at a glance",
    body: "Check the property name and reporting period before you forward the report to ownership.",
  },
  {
    eyebrow: "Lease sources",
    title: "Where did renters first find you?",
    body: "LeaseStack matches signed leases to earlier inquiries. The report shows each channel’s share of matched leases, so you can compare paid ads, search and referrals.",
  },
  {
    eyebrow: "Three actions",
    title: "What to discuss with your team",
    body: "For example, if a campaign brings in inquiries but no tours, ask your agency to review it. Your team decides what to change.",
  },
  {
    eyebrow: "Changes to watch",
    title: "Where did bookings slow down?",
    body: "A drop in weekend tour bookings gives your team a place to start. Check which inquiries came in after hours and which still need a reply.",
  },
];

export default function SampleReportPage() {
  return (
    <div style={{ backgroundColor: "#FFFFFF", color: INK }}>
      {/* Hero — single column, mirrors /audit + /pricing rhythm */}
      <section style={{ borderBottom: `1px solid ${BORDER}` }}>
        <div className="max-w-[1100px] mx-auto px-4 md:px-8 py-20 md:py-24 text-center">
          <div className="flex justify-center">
            <LabelChip>Sample report</LabelChip>
          </div>
          <h1
            className="mt-5"
            style={{
              color: INK,
              fontFamily: "var(--font-display)",
              fontSize: "clamp(36px, 5.4vw, 68px)",
              fontWeight: 550,
              lineHeight: 1.04,
              letterSpacing: "-0.028em",
            }}
          >
            What lands in your inbox at 7am Monday.
          </h1>
          <p
            className="mt-6 mx-auto max-w-2xl"
            style={{
              color: MUTED,
              fontFamily: "var(--font-sans)",
              fontSize: 18,
              lineHeight: 1.55,
            }}
          >
            See which channels led to signed leases, what changed last week
            and three actions to discuss with your team.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link href="/audit" className="btn-primary">
              Run a free audit
            </Link>
            <Link href="/book-demo" className="btn-secondary">
              Book a demo
            </Link>
          </div>
        </div>
      </section>

      {/* Live artifact — full-bleed render of the actual WeeklyReport
          component used in CapabilitiesRail. Wrapped in a SoftFramedArtifact
          for the same visual treatment customers see on the homepage. */}
      <section style={{ backgroundColor: "#f4f4f4" }}>
        <div className="max-w-[960px] mx-auto px-4 md:px-8 py-20 md:py-24">
          <SoftFramedArtifact tone="sky" padding="lg" bare>
            <WeeklyReport />
          </SoftFramedArtifact>
          <p
            className="mt-6 text-center"
            style={{
              color: MUTED,
              fontFamily: "var(--font-mono)",
              fontSize: 11,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              fontWeight: 600,
            }}
          >
            The numbers in this sample are illustrative. Your real report
            uses data from your connected ad accounts and leasing records.
          </p>
        </div>
      </section>

      {/* Annotation grid — each section of the report explained */}
      <section>
        <div className="max-w-[1100px] mx-auto px-4 md:px-8 py-20 md:py-24">
          <div className="max-w-2xl">
            <h2
              style={{
                color: INK,
                fontFamily: "var(--font-sans)",
                fontSize: "clamp(28px, 3.6vw, 44px)",
                fontWeight: 500,
                lineHeight: 1.1,
                letterSpacing: "-0.025em",
              }}
            >
              Every block above, explained.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
            {ANNOTATIONS.map((a) => (
              <article key={a.eyebrow} className="ls-card ls-card-pad md:p-8!">
                <p
                  style={{
                    color: ACCENT,
                    fontFamily: "var(--font-mono)",
                    fontSize: 10.5,
                    letterSpacing: "0.18em",
                    textTransform: "uppercase",
                    fontWeight: 600,
                  }}
                >
                  {a.eyebrow}
                </p>
                <h3
                  className="mt-3"
                  style={{
                    color: INK,
                    fontFamily: "var(--font-sans)",
                    fontSize: 20,
                    fontWeight: 600,
                    lineHeight: 1.25,
                    letterSpacing: "-0.015em",
                  }}
                >
                  {a.title}
                </h3>
                <p
                  className="mt-3"
                  style={{
                    color: MUTED,
                    fontFamily: "var(--font-sans)",
                    fontSize: 15,
                    lineHeight: 1.6,
                  }}
                >
                  {a.body}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section
        style={{
          borderTop: `1px solid ${BORDER}`,
          backgroundColor: "#f4f4f4",
        }}
      >
        <div className="max-w-[900px] mx-auto px-4 md:px-8 py-20 md:py-24 text-center">
          <h2
            style={{
              color: INK,
              fontFamily: "var(--font-sans)",
              fontSize: "clamp(28px, 3.6vw, 40px)",
              fontWeight: 500,
              lineHeight: 1.15,
              letterSpacing: "-0.022em",
            }}
          >
            Want this for your property next Monday?
          </h2>
          <p
            className="mt-5 mx-auto max-w-xl"
            style={{
              color: MUTED,
              fontFamily: "var(--font-sans)",
              fontSize: 17,
              lineHeight: 1.55,
            }}
          >
            Start with a free audit of your property website. No card required.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/audit" className="btn-primary">
              Run a free audit
            </Link>
            <Link href="/" className="btn-secondary">
              Back to overview
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
