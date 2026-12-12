"use client";

import React, { useEffect, useState } from "react";
import { Globe, Search, UserPlus } from "lucide-react";
import { GoogleMark, MetaMark } from "./brand-logos";
import { SAMPLE_CHANNELS, SAMPLE_COST_PER_LEASE, type SampleChannelKey } from "@/lib/marketing/sample-portfolio";

// ---------------------------------------------------------------------------
// AttributionBreakdown — channel → spend → leads → tours → leases waterfall.
//
// The hero product surface for "spend tied to lease signings, not
// impressions." Renders a single channel funnel (Google → ↘ → ↘ → leases)
// with a live-feeling animated CAC value at the top right. Used in the
// CapabilitiesRail as the right-column artifact for capability 02.
//
// Visually: clean table-as-funnel layout with cobalt accent on the active
// row. Each row tightens (spend → leads → tours → leases) so the eye
// reads "$ shrinks but the value rises." No fake chart libraries, just
// hand-tuned bars.
// ---------------------------------------------------------------------------

const ACCENT = "#0f62fe";
const INK = "#161616";
const MUTED = "var(--color-muted-foreground)";
const BORDER = "#e0e0e0";
const PARCHMENT = "#f4f4f4";
// Norman feedback (2026-05-21): all marketing-surface chart + accent
// colors stay on the brand blue ramp. SUCCESS reads as a calmer
// brand-blue accent (no green/amber).
const SUCCESS = "#0f62fe";

type Channel = {
  name: string;
  logo: React.ReactNode;
  spend: number;
  leads: number;
  tours: number;
  leases: number;
  color: string;
};

// Trailing 28 days for Student Central (Sample), from the canonical sample
// portfolio.
const GLYPH = { className: "w-3.5 h-3.5", strokeWidth: 2, style: { color: "#6f6f6f" }, "aria-hidden": true } as const;
const LOGOS: Record<SampleChannelKey, React.ReactNode> = {
  google: <GoogleMark size={14} />,
  meta: <MetaMark size={14} />,
  organic: <Search {...GLYPH} />,
  referral: <UserPlus {...GLYPH} />,
  direct: <Globe {...GLYPH} />,
};
const COLORS: Record<SampleChannelKey, string> = {
  google: "#0f62fe",
  meta: "#4589ff",
  organic: "#78a9ff",
  referral: "#a6c8ff",
  direct: "#c9dcff",
};

// Every sample channel, so the rows add up to the same 168 leads, 31 tours
// and 4 leases as the report. Rows with no media spend show $0.
const CHANNELS: Channel[] = SAMPLE_CHANNELS.map((c) => ({
  name: c.label,
  logo: LOGOS[c.key],
  spend: c.spend ?? 0,
  leads: c.leads,
  tours: c.tours,
  leases: c.leases,
  color: COLORS[c.key],
}));

// All-in: tracked media spend over every lease, organic included.
const CAC = SAMPLE_COST_PER_LEASE;

// Mount animation duration. The whole card "draws in" over this window
// (bars from 0 → width, every number from 0 → target). Tuned to feel
// like a real-time analytics surface settling, not a screenshot. Norman
// 2026-05-21: every motion stays inside the brand-blue ramp; no flashy
// easing curves that read as "marketing site," just measurement.
const MOUNT_ANIM_MS = 1400; // bar draw-in is CSS only; numbers are final in the SSR HTML

export function AttributionBreakdown() {
  const [active, setActive] = useState(0);

  // Single shared progress drives every animated value on the card.
  const progress = 1; // final values render on the server

  useEffect(() => {
    const id = setInterval(() => {
      setActive((a) => (a + 1) % CHANNELS.length);
    }, 2600);
    return () => clearInterval(id);
  }, []);

  const channel = CHANNELS[active];
  const cpl = Math.round(channel.spend / channel.leads);
  const cac = channel.leases > 0 ? Math.round(channel.spend / channel.leases) : 0;

  // Bar widths anchored to the largest spend so visual proportions are honest.
  const maxSpend = Math.max(...CHANNELS.map((c) => c.spend));

  // Helpers — every animated number ramps from 0 → target on mount.
  // Using Math.round keeps the count-up visually integer-clean; the
  // final value is correct because progress lands exactly at 1.
  const animInt = (target: number) => Math.round(target * progress);
  // Animated currency lazily formats so tabular-nums in the SVG-less
  // numeric font still looks clean during the count-up.
  const animCurrency = (target: number) => animInt(target).toLocaleString();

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
      {/* Header */}
      <div
        className="flex items-center justify-between gap-3 px-5 md:px-6 py-3 sm:py-4"
        style={{ borderBottom: `1px solid ${BORDER}` }}
      >
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              backgroundColor: ACCENT,
              animation: "liveDot 1.6s ease-in-out infinite",
            }}
          />
          <span
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 10,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: MUTED,
              fontWeight: 600,
            }}
          >
            <span className="hidden sm:inline">Last 28 days · channel attribution</span>
            <span className="sm:hidden">Channel attribution</span>
          </span>
        </div>
        <div className="text-right">
          <p
            className="text-[18px] sm:text-[22px] tabular-nums"
            style={{
              fontFamily: "var(--font-display)",
              color: INK,
              fontWeight: 500,
              lineHeight: 1,
            }}
          >
            ${animCurrency(CAC)}
          </p>
          <p
            className="hidden sm:block"
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 9,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: MUTED,
              fontWeight: 500,
              marginTop: 3,
            }}
          >
            Blended cost per lease
          </p>
        </div>
      </div>

      {/* Channel rows */}
      <ul>
        {CHANNELS.map((c, i) => {
          const isActive = i === active;
          const pct = (c.spend / maxSpend) * 100;
          // Numbers are final in the server HTML. Only the bar draw-in
          // animates, and it is pure CSS so nothing flashes at hydration.
          const rowProgress = 1;
          return (
            <li
              key={c.name}
              className="px-5 md:px-6 py-2.5 sm:py-3.5"
              style={{
                borderBottom: i < CHANNELS.length - 1 ? `1px solid ${BORDER}` : "none",
                backgroundColor: isActive ? "rgba(15,98,254,0.04)" : "transparent",
                transition: "background-color 320ms ease",
              }}
            >
              <div className="flex items-center gap-3">
                <span
                  className="inline-flex items-center justify-center flex-shrink-0"
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 2,
                    backgroundColor: "#FFFFFF",
                    border: `1px solid ${BORDER}`,
                  }}
                >
                  {c.logo}
                </span>
                <span
                  className="flex-1 min-w-0 truncate"
                  style={{
                    fontFamily: "var(--font-sans)",
                    fontSize: 14,
                    color: INK,
                    fontWeight: 500,
                  }}
                >
                  {c.name}
                </span>
                <span
                  className="tabular-nums"
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: 12,
                    color: INK,
                    fontWeight: 600,
                  }}
                >
                  ${Math.round(c.spend * rowProgress).toLocaleString()}
                </span>
              </div>

              <div className="mt-2 flex items-center gap-2.5">
                <div
                  className="flex-1 relative overflow-hidden"
                  style={{
                    height: 6,
                    borderRadius: 2,
                    backgroundColor: PARCHMENT,
                  }}
                >
                  {/* Bar draws in via scaleX from left so it reads as
                      "data measuring out" rather than a CSS width
                      reflow. transform-origin pinned left so the
                      growth animates from the start of the track. */}
                  <div
                    style={{
                      width: `${pct}%`,
                      height: "100%",
                      backgroundColor: c.color,
                      transformOrigin: "left center",
                      animation: `attrBarGrow ${MOUNT_ANIM_MS}ms cubic-bezier(.2,.7,.2,1) ${i * 180}ms both`,
                    }}
                  />
                </div>
                <span
                  className="flex-shrink-0 tabular-nums"
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: 10.5,
                    color: MUTED,
                    fontWeight: 500,
                    minWidth: 88,
                    textAlign: "right",
                  }}
                >
                  {Math.round(c.leads * rowProgress)} ·{" "}
                  {Math.round(c.tours * rowProgress)} ·{" "}
                  <span style={{ color: SUCCESS, fontWeight: 700 }}>
                    {Math.round(c.leases * rowProgress)}L
                  </span>
                </span>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Active channel detail — desktop only; the channel rows above already show the data on mobile */}
      <div
        className="hidden sm:block px-5 md:px-6 py-4"
        style={{ borderTop: `1px solid ${BORDER}`, backgroundColor: PARCHMENT }}
      >
        <div className="flex items-baseline justify-between gap-3 flex-wrap">
          <div>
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
              {channel.name} · cost per lead → cost per lease
            </p>
            <p
              className="mt-1 tabular-nums"
              style={{
                fontFamily: "var(--font-sans)",
                fontSize: 14,
                color: INK,
                fontWeight: 500,
              }}
            >
              {channel.spend === 0 ? (
                <span style={{ color: MUTED }}>
                  No media spend · {channel.leads} leads · {channel.tours} tours ·{" "}
                  <span style={{ fontFamily: "var(--font-mono)", color: ACCENT, fontWeight: 700 }}>
                    {channel.leases}
                  </span>{" "}
                  signed {channel.leases === 1 ? "lease" : "leases"}
                </span>
              ) : (
                <>
                  <span style={{ fontFamily: "var(--font-mono)", fontWeight: 700 }}>
                    ${animInt(cpl)}
                  </span>
                  <span style={{ color: MUTED }}> CPL · </span>
                  <span style={{ fontFamily: "var(--font-mono)", color: ACCENT, fontWeight: 700 }}>
                    ${animCurrency(cac)}
                  </span>
                  <span style={{ color: MUTED }}> per signed lease</span>
                </>
              )}
            </p>
          </div>

        </div>
      </div>

      <style jsx>{`
        @keyframes attrBarGrow {
          from { transform: scaleX(0); }
          to   { transform: scaleX(1); }
        }
        @media (prefers-reduced-motion: reduce) {
          div { animation: none !important; }
        }
        @keyframes liveDot {
          0%, 100% { transform: scale(1);   opacity: 1;   }
          50%      { transform: scale(1.3); opacity: 0.55; }
        }
      `}</style>
    </div>
  );
}
