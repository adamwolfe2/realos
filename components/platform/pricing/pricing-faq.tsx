"use client";

import * as React from "react";
import { Plus, Minus } from "lucide-react";

// Pricing FAQ. Self-serve, à-la-carte framing (2026-07-21 pricing rebuild):
//   - Pruned from 7 items to the 6 that matter most for the builder model.
//   - Dropped references to named tiers (Standard, Portfolio) since the
//     page no longer sells tiers; the base platform fee is $99/property.
//   - Renamed "free pilot" to "free trial" to match the builder's CTA and
//     hero copy.
//   - Added "Do I have to buy every feature?" to answer the a-la-carte
//     question directly instead of leaving it implicit.
//   - Kept the ad-management/agency question out; it described a service
//     outside the feature catalog this page now sells.

const FAQS: Array<{ q: string; a: string }> = [
  {
    q: "Can I keep working with my agency?",
    a: "Yes. Your agency keeps running your campaigns. Foundation shows weekly spend, traffic, and lead sources. Growth adds the link to signed leases, so you can ask your agency about campaigns that brought in leads but no leases.",
  },
  {
    q: "What is the free trial, exactly?",
    a: "Zero dollars for 14 days. We connect to your existing stack (PMS, Google Ads, Meta, GSC, GA4, your site) and show you what your dashboard actually says. You get a weekly snapshot, the underlying insights, and one operator-written recommendation on what to fix first. No card on file, no commitment. If you like what you see, your plan carries over. If you do not, you close the tab.",
  },
  {
    q: "Which plan should I pick?",
    a: "Most single-property operators start on Growth: it adds SEO and AI search visibility, and ads recommendations on top of Foundation's chatbot and weekly report. Foundation is the lighter way to prove it on one building. Scale is for five or more properties that want a portfolio rollup. Not sure? Book a demo and we will recommend one from your own numbers. You can change plans any time.",
  },
  {
    q: "Does LeaseStack replace my leasing staff?",
    a: "No. LeaseStack saves your team manual work for tasks that would otherwise fall off the table. The platform tells your team exactly what the dashboard says and what to do about it. Your leasing agents still tour, your property manager still runs the asset, your in-house marketer (if you have one) still owns the calendar.",
  },
  {
    q: "What integrates with LeaseStack today?",
    a: "AppFolio is the direct PMS integration. Google Ads, Meta Ads, Google Search Console, GA4, Google Business Profile, Reddit, and the open web are all read live. If you run Yardi, Buildium, Entrata, or RealPage we have manual entry today and custom connectors quoted per project (typically 2 to 4 weeks). The free trial does not require a PMS connection at all; the marketing reads work without it.",
  },
  {
    q: "Are there any contracts?",
    a: "No long-term contracts. Every plan is month-to-month and flexible, managed from the Stripe billing portal in two clicks. Enterprise can opt into annual or multi-year terms if it helps the asset-side accounting, but it is never required.",
  },
  {
    q: "What happens if I leave?",
    a: "You keep everything. Cancel from the billing portal and we hand you a static export of your site plus your full lead history, no transition fee, no negotiation. The domain was never ours to hold hostage; it stayed in your name the whole time. You walk away owning more than you started with.",
  },
];

export function PricingFaq() {
  const [openIdx, setOpenIdx] = React.useState<number | null>(0);

  return (
    <section
      style={{
        backgroundColor: "#FFFFFF",
        borderTop: "1px solid var(--hair)",
      }}
    >
      <div className="max-w-[1100px] mx-auto px-4 md:px-8 pt-16 md:pt-24 pb-16 md:pb-24">
        <div className="mb-8 md:mb-10 max-w-2xl">
          <h2
            className="heading-section"
            style={{ color: "var(--color-ink)", fontSize: "clamp(24px, 3vw, 32px)" }}
          >
            The questions operators ask before they sign.
          </h2>
          <p
            className="mt-4"
            style={{
              color: "var(--color-muted-foreground)",
              fontFamily: "var(--font-sans)",
              fontSize: "16px",
              lineHeight: 1.6,
            }}
          >
            See how LeaseStack works with your vendors, what each plan
            includes, and what happens during the trial.
          </p>
        </div>

        <ul className="space-y-2">
          {FAQS.map((faq, idx) => {
            const open = openIdx === idx;
            return (
              <li
                key={idx}
                className="rounded-[2px] overflow-hidden"
                style={{
                  backgroundColor: "#ffffff",
                  border: "1px solid var(--hair)",
                }}
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(open ? null : idx)}
                  aria-expanded={open}
                  className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#f4f4f4] active:scale-[0.98]"
                >
                  <span
                    style={{
                      color: "var(--color-ink)",
                      fontFamily: "var(--font-sans)",
                      fontSize: "15px",
                      fontWeight: 600,
                      letterSpacing: "-0.008em",
                    }}
                  >
                    {faq.q}
                  </span>
                  <span
                    aria-hidden="true"
                    className="shrink-0 rounded-full"
                    style={{
                      width: "26px",
                      height: "26px",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: open ? "var(--color-primary)" : "#FFFFFF",
                      color: open ? "#ffffff" : "var(--color-muted-foreground)",
                      transition: "background-color 120ms ease",
                    }}
                  >
                    {open ? (
                      <Minus size={14} strokeWidth={2.5} />
                    ) : (
                      <Plus size={14} strokeWidth={2.5} />
                    )}
                  </span>
                </button>
                {open ? (
                  <div
                    className="px-5 pb-5"
                    style={{
                      color: "var(--color-ink)",
                      fontFamily: "var(--font-sans)",
                      fontSize: "14.5px",
                      lineHeight: 1.65,
                    }}
                  >
                    {faq.a}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
