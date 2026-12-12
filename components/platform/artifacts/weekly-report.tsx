"use client";

import React from "react";
import { ResendMark, SlackMark } from "./brand-logos";
import {
  SAMPLE_CHANNELS,
  SAMPLE_INSIGHTS,
  SAMPLE_LEAD_SHARES,
  SAMPLE_PRIOR,
  SAMPLE_PROPERTY,
  SAMPLE_TOTALS,
  SAMPLE_WEEK,
} from "@/lib/marketing/sample-portfolio";

// ---------------------------------------------------------------------------
// WeeklyReport — Monday-morning email artifact.
//
// What an operator actually sees in their inbox at 7am Monday: leases
// attributed to source, pacing vs. last cycle, anomalies, and three
// concrete actions for the week. This is the payoff product surface — the
// thing the platform's weekly report module produces. Used in the
// CapabilitiesRail as the right-column artifact for capability 01.
//
// Design intent: looks like a real email open in a desktop client, not a
// marketing mockup. Subject line, sender, faux email-chrome header. Body
// is a clean editorial layout with one chart strip + a numbered action
// list. Hairline borders, no cards-within-cards.
// ---------------------------------------------------------------------------

const ACCENT = "#0f62fe";
const INK = "#161616";
const MUTED = "var(--color-muted-foreground)";
const BORDER = "#e0e0e0";
const PARCHMENT = "#f4f4f4";
// Norman feedback (2026-05-21): every chart / accent stays on the
// brand blue ramp. SUCCESS = brand blue, WARN = a darker brand-blue
// shade for emphasis. The ATTRIBUTION channels also walk down the
// blue ramp from darkest to lightest so the channel mix bar reads
// like a single brand surface, not a rainbow.
const SUCCESS = "#0f62fe";
const WARN = "#0043ce";

const RAMP = ["#0043ce", "#0f62fe", "#4589ff", "#78a9ff", "#a6c8ff"];

// Leads by first-touch source over the trailing 28 days, straight from the
// canonical sample portfolio so the email agrees with the homepage report.
const ATTRIBUTION = SAMPLE_CHANNELS.map((c, i) => ({
  channel: c.label,
  leads: c.leads,
  share: SAMPLE_LEAD_SHARES[i],
  color: RAMP[i],
}));

// Tracking-style insights. LeaseStack reports what it sees; it does not
// manage ads or make creative, so every item is a number to review.
const ACTIONS = [
  { text: SAMPLE_INSIGHTS.metaCostPerTour, tag: "Spend" },
  { text: SAMPLE_INSIGHTS.missingSource, tag: "Tracking" },
  { text: SAMPLE_INSIGHTS.weekend, tag: "Chatbot" },
];

export function WeeklyReport() {
  return (
    <div
      className="w-full"
      style={{
        backgroundColor: "#FFFFFF",
        borderRadius: 2,
        boxShadow: `0 0 0 1px ${BORDER}`,
        overflow: "hidden",
      }}
    >
      {/* Faux email header — hidden on mobile, the artifact's job there is one-glance density */}
      <div
        className="hidden sm:block px-5 md:px-6 py-4"
        style={{ borderBottom: `1px solid ${BORDER}`, backgroundColor: PARCHMENT }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="inline-flex items-center justify-center flex-shrink-0"
              style={{
                width: 28,
                height: 28,
                borderRadius: 2,
                backgroundColor: "#FFFFFF",
                border: `1px solid ${BORDER}`,
              }}
            >
              <ResendMark size={14} />
            </span>
            <div className="min-w-0">
              <p
                className="truncate"
                style={{
                  fontFamily: "var(--font-sans)",
                  fontSize: 13,
                  color: INK,
                  fontWeight: 600,
                }}
              >
                LeaseStack weekly · {SAMPLE_PROPERTY.name}
              </p>
              <p
                className="truncate"
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 10.5,
                  color: MUTED,
                  marginTop: 1,
                  letterSpacing: "0.04em",
                }}
              >
                reports@leasestack.co · today, 7:02 AM
              </p>
            </div>
          </div>
          <span
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 9.5,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: SUCCESS,
              fontWeight: 700,
            }}
          >
            ● Delivered
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="px-5 md:px-6 py-4 sm:py-5">
        {/* Subject + lead */}
        <p
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: 10,
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: ACCENT,
            fontWeight: 700,
          }}
        >
          {SAMPLE_WEEK.label} · sample data
        </p>
        <h4
          className="mt-2 text-[16px] sm:text-[19px]"
          style={{
            fontFamily: "var(--font-sans)",
            color: INK,
            fontWeight: 700,
            lineHeight: 1.25,
            letterSpacing: "-0.015em",
          }}
        >
          {SAMPLE_WEEK.leases} lease and {SAMPLE_WEEK.tours} tours this week. {SAMPLE_TOTALS.leases} leases in 28 days, up from {SAMPLE_PRIOR.leases}.
        </h4>

        {/* Attribution strip */}
        <div className="mt-5">
          <p
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 9.5,
              letterSpacing: "0.16em",
              textTransform: "uppercase",
              color: MUTED,
              fontWeight: 600,
            }}
          >
            Leads · first-touch source · last 28 days
          </p>
          <div
            className="mt-2.5 flex overflow-hidden"
            style={{
              height: 10,
              borderRadius: 2,
              backgroundColor: PARCHMENT,
            }}
            role="img"
            aria-label={`Leads by first-touch source: ${ATTRIBUTION.map((a) => `${a.channel} ${a.share}%`).join(", ")}`}
          >
            {ATTRIBUTION.map((a) => (
              <div
                key={a.channel}
                style={{
                  width: `${a.share}%`,
                  backgroundColor: a.color,
                  height: "100%",
                }}
              />
            ))}
          </div>
          <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
            {ATTRIBUTION.map((a, idx) => (
              <li
                key={a.channel}
                className={`flex items-center gap-2 min-w-0 ${idx >= 3 ? "hidden sm:flex" : ""}`}
              >
                <span
                  aria-hidden
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 2,
                    backgroundColor: a.color,
                    flexShrink: 0,
                  }}
                />
                <span
                  className="truncate"
                  style={{
                    fontFamily: "var(--font-sans)",
                    fontSize: 12,
                    color: INK,
                    fontWeight: 500,
                  }}
                >
                  {a.channel}
                </span>
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: 11,
                    color: MUTED,
                    fontWeight: 500,
                    marginLeft: "auto",
                    whiteSpace: "nowrap",
                    flexShrink: 0,
                  }}
                >
                  {a.leads} · {a.share}%
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Three actions */}
        <div
          className="mt-5 pt-4"
          style={{ borderTop: `1px solid ${BORDER}` }}
        >
          <p
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 9.5,
              letterSpacing: "0.16em",
              textTransform: "uppercase",
              color: WARN,
              fontWeight: 700,
            }}
          >
            ▸ Three things to review this week
          </p>
          <ol className="mt-3 space-y-2.5">
            {ACTIONS.map((a, i) => (
              <li
                key={a.text}
                className={`flex items-start gap-3 ${i >= 2 ? "hidden sm:flex" : ""}`}
                style={{
                  fontFamily: "var(--font-sans)",
                  fontSize: 13,
                  color: INK,
                  lineHeight: 1.5,
                }}
              >
                <span
                  aria-hidden
                  className="inline-flex items-center justify-center flex-shrink-0"
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: "50%",
                    backgroundColor: "rgba(15, 98, 254, 0.10)",
                    color: ACCENT,
                    fontFamily: "var(--font-mono)",
                    fontSize: 10.5,
                    fontWeight: 700,
                    marginTop: 1,
                  }}
                >
                  {i + 1}
                </span>
                <span className="flex-1 min-w-0">
                  <span
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: 9,
                      letterSpacing: "0.14em",
                      textTransform: "uppercase",
                      color: MUTED,
                      fontWeight: 600,
                      marginRight: 8,
                    }}
                  >
                    {a.tag}
                  </span>
                  {a.text}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Footer, delivery channels — desktop only; mobile drops it to keep the artifact short */}
      <div
        className="hidden sm:flex px-5 md:px-6 py-3 items-center justify-between gap-3"
        style={{ borderTop: `1px solid ${BORDER}`, backgroundColor: PARCHMENT }}
      >
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: 10,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: MUTED,
            fontWeight: 500,
          }}
        >
          Delivered every Monday · 7am local
        </span>
        <span className="inline-flex items-center gap-2">
          <ResendMark size={14} />
          <SlackMark size={14} />
        </span>
      </div>
    </div>
  );
}
