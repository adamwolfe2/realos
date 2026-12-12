"use client";

import React, { useEffect, useState } from "react";
import { SAMPLE_CAPTURE, SAMPLE_PROPERTY, SAMPLE_TOTALS, channel } from "@/lib/marketing/sample-portfolio";

// ---------------------------------------------------------------------------
// OverflowInbox, the hero artifact for /leads.
//
// Every row carries the capture method (Chatbot / Site form / Pop-up) and
// the first-touch channel that brought the visitor in (Google Ads, Meta,
// Organic search, Resident referral, Direct). Zillow and Apartments.com are
// not tracked, so they never appear as a source. Counts come from the
// canonical sample portfolio so the inbox agrees with the homepage report.
// ---------------------------------------------------------------------------

type Capture = (typeof SAMPLE_CAPTURE)[number]["label"];

type Identity = {
  initials: string;
  name: string;
  /** Home unit type the inquiry was about. */
  interest: string;
  capture: Capture;
  /** First-touch channel label, as the dashboard shows it. */
  via: string;
  hot: boolean;
  color: string;
};

type Inquiry = {
  id: number;
  ago: string;
  identity: Identity;
};

const PROPERTY = SAMPLE_PROPERTY.shortName;

// Rotating pool of sample inquiries at Student Central (Sample).
const POOL: Omit<Inquiry, "id" | "ago">[] = [
  { identity: { initials: "AM", name: "Aisha M.", interest: "2BR · fall", capture: "Chatbot", via: channel("google").label, hot: true, color: "#0f62fe" } },
  { identity: { initials: "JR", name: "Jordan R.", interest: "Studio · fall", capture: "Site form", via: channel("meta").label, hot: true, color: "#4589ff" } },
  { identity: { initials: "DC", name: "Derek C.", interest: "1BR · spring", capture: "Pop-up", via: channel("organic").label, hot: false, color: "#4589ff" } },
  { identity: { initials: "EP", name: "Elena P.", interest: "2BR · fall", capture: "Chatbot", via: channel("referral").label, hot: false, color: "var(--color-muted-foreground)" } },
  { identity: { initials: "TG", name: "Tyler G.", interest: "Studio · fall", capture: "Site form", via: channel("google").label, hot: true, color: "#0f62fe" } },
  { identity: { initials: "RN", name: "Rohan N.", interest: "3BR · fall", capture: "Chatbot", via: channel("direct").label, hot: true, color: "#4589ff" } },
  { identity: { initials: "LC", name: "Lila C.", interest: "1BR · fall", capture: "Pop-up", via: channel("meta").label, hot: false, color: "var(--color-muted-foreground)" } },
  { identity: { initials: "BO", name: "Ben O.", interest: "2BR · spring", capture: "Chatbot", via: channel("organic").label, hot: true, color: "#0f62fe" } },
];

const ACCENT = "#0f62fe";
const INK = "#161616";
const MUTED = "var(--color-muted-foreground)";
const SLATE = "#6f6f6f";
const BORDER = "#e0e0e0";
const PARCHMENT = "#f4f4f4";
const HOT_BG = "rgba(218, 30, 40, 0.10)";
const HOT_INK = "#da1e28";

const VISIBLE_ROWS = 4;
const ROTATION_MS = 2400;
export function OverflowInbox() {
  const [rows, setRows] = useState<Inquiry[]>(() =>
    POOL.slice(0, VISIBLE_ROWS).map((p, i) => ({
      ...p,
      // Newest on top: ids descend so the next fresh row (top id + 1)
      // never collides with a row still on screen.
      id: VISIBLE_ROWS - 1 - i,
      ago: i === 0 ? "just now" : `${i}m`,
    })),
  );

  useEffect(() => {
    const id = setInterval(() => {
      setRows((prev) => {
        const nextIdx = (prev[0].id + 1) % POOL.length;
        const source = POOL[nextIdx];
        const fresh: Inquiry = {
          ...source,
          id: prev[0].id + 1,
          ago: "just now",
        };
        const aged = prev.map((r, i) => ({
          ...r,
          ago: i === 0 ? "1m" : i === 1 ? "4m" : i === 2 ? "9m" : "16m",
        }));
        return [fresh, ...aged].slice(0, VISIBLE_ROWS);
      });
    }, ROTATION_MS);
    return () => clearInterval(id);
  }, []);

  // Fixed at the 28-day total so the inbox agrees with the report and the
  // attribution card. Only the rows rotate.
  const captured = SAMPLE_TOTALS.leads;

  return (
    <div
      className="w-full"
      style={{
        backgroundColor: "#ffffff",
        borderRadius: "2px",
        boxShadow: `0 0 0 1px ${BORDER}`,
        overflow: "hidden",
      }}
    >
      <div
        className="flex items-center justify-between gap-3 px-5 md:px-6 py-3"
        style={{ borderBottom: `1px solid ${BORDER}` }}
      >
        <div className="flex items-center gap-2">
          <span
            className="inline-block"
            style={{
              width: "8px",
              height: "8px",
              borderRadius: "50%",
              backgroundColor: "var(--color-muted-foreground)",
            }}
          />
          <span
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: "10px",
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: MUTED,
              fontWeight: 600,
            }}
          >
            Sample data · {PROPERTY} lead inbox
          </span>
        </div>
        <div className="text-right">
          <p
            style={{
              fontFamily: "var(--font-display)",
              fontSize: "20px",
              color: INK,
              fontWeight: 500,
              lineHeight: 1,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {captured.toLocaleString()}
          </p>
          <p
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: "9px",
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: MUTED,
              fontWeight: 500,
              marginTop: "2px",
            }}
          >
            Leads · last 28 days
          </p>
        </div>
      </div>

      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {rows.map((r, i) => (
          <InquiryRow
            key={r.id}
            r={r}
            isTop={i === 0}
            isLast={i === rows.length - 1}
          />
        ))}
      </ul>

      <div
        className="px-5 md:px-6 py-2.5 flex items-center justify-between gap-3"
        style={{ borderTop: `1px solid ${BORDER}`, backgroundColor: PARCHMENT }}
      >
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "9.5px",
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: MUTED,
            fontWeight: 500,
          }}
        >
          3 capture methods · 5 tracked sources · sorted by score
        </span>
      </div>

      <style jsx>{`
        @keyframes liveDot {
          0%, 100% { transform: scale(1);   opacity: 1;   }
          50%      { transform: scale(1.3); opacity: 0.55;}
        }
      `}</style>
    </div>
  );
}

function InquiryRow({
  r,
  isTop,
  isLast,
}: {
  r: Inquiry;
  isTop: boolean;
  isLast: boolean;
}) {
  const id = r.identity;

  return (
    <li
      className="flex items-center gap-3 px-5 md:px-6 py-2.5"
      style={{
        borderBottom: !isLast ? `1px solid ${BORDER}` : "none",
        animation: isTop ? "rowIn 520ms cubic-bezier(.2,.7,.2,1)" : undefined,
        backgroundColor: isTop ? "rgba(15,98,254,0.04)" : "transparent",
        transition: "background-color 1400ms ease",
      }}
    >
      <span
        aria-hidden
        className="flex-shrink-0 inline-flex items-center justify-center"
        style={{
          width: "30px",
          height: "30px",
          borderRadius: "50%",
          backgroundColor: "#eef1f8",
          color: ACCENT,
          fontFamily: "var(--font-sans)",
          fontSize: "11px",
          fontWeight: 600,
        }}
      >
        {id.initials}
      </span>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className="truncate"
            style={{
              fontFamily: "var(--font-sans)",
              fontSize: "13.5px",
              color: INK,
              fontWeight: 500,
              transition: "color 400ms ease",
            }}
          >
            {id.name}
          </span>
          <SourceTag source={id.capture} />
          {id.hot && (
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "8.5px",
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: HOT_INK,
                backgroundColor: HOT_BG,
                padding: "1.5px 5px",
                borderRadius: "2px",
                fontWeight: 700,
              }}
            >
              Hot
            </span>
          )}
        </div>
        <p
          className="truncate"
          style={{
            fontFamily: "var(--font-sans)",
            fontSize: "11.5px",
            color: SLATE,
            marginTop: "1px",
            transition: "all 400ms ease",
          }}
        >
          <span style={{ color: INK, fontFamily: "var(--font-mono)", fontSize: "11px" }}>
            {id.interest}
          </span>{" "}
          · first touch {id.via}
        </p>
      </div>

      <span
        className="flex-shrink-0"
        style={{
          fontFamily: "var(--font-mono)",
          fontSize: "9.5px",
          color: MUTED,
          fontWeight: 500,
        }}
      >
        {r.ago}
      </span>

      <style jsx>{`
        @keyframes rowIn {
          from { opacity: 0; transform: translateY(-10px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </li>
  );
}

function SourceTag({ source }: { source: Capture }) {
  return (
    <span
      style={{
        fontFamily: "var(--font-mono)",
        fontSize: "8.5px",
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        color: ACCENT,
        backgroundColor: "rgba(15,98,254,0.10)",
        padding: "1.5px 5px",
        borderRadius: "2px",
        fontWeight: 600,
        whiteSpace: "nowrap",
      }}
    >
      {source}
    </span>
  );
}
