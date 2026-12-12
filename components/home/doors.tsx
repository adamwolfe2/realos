import React from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { MARKETING, type Door } from "@/lib/copy/marketing";
import { WeeklyReport } from "@/components/platform/artifacts/weekly-report";
import { ChatDemo } from "@/components/platform/artifacts/chat-demo";
import { LinkedInMark } from "@/components/platform/artifacts/brand-logos";
import { SectionShell } from "./section-shell";

// ---------------------------------------------------------------------------
// Doors: "Start where it hurts" (funnel clarity, 2026-12-11).
//
// Two equal cards, one per job an operator feels today. Each carries a real
// product artifact, what lands in the first 14 days, a price, one CTA, and
// the other door as the next step. The audit card holds the page's filled
// button because the free audit is the default first step.
//
// The management-company door (LinkedIn reactivation) is a quieter band
// under the cards, on purpose: see the note in lib/copy/marketing.ts.
// ---------------------------------------------------------------------------

const INK = "#161616";
const BODY = "#525252";
const MUTED = "#6f6f6f";
const HAIR = "#e0e0e0";

const ARTIFACTS: Record<
  Door["id"],
  { node: React.ReactNode; caption: string; fullHref: string | null; fullLabel: string | null }
> = {
  proof: { node: <WeeklyReport />, caption: "The Monday owner report", fullHref: "/sample-report", fullLabel: "See the full report" },
  leads: { node: <ChatDemo />, caption: "The chatbot on a property website", fullHref: null, fullLabel: null },
};

const PANEL_TEXTURE =
  "repeating-linear-gradient(45deg, rgba(15,98,254,0.06) 0, rgba(15,98,254,0.06) 1px, transparent 1px, transparent 11px)";

export function Doors() {
  const { doors } = MARKETING;

  return (
    <SectionShell id="start" bg="#FFFFFF">
      <div className="py-16 md:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-5 items-end">
          <div>
            <h2
              style={{
                textWrap: "balance",
                color: INK,
                fontFamily: "var(--font-sans)",
                fontSize: "clamp(30px, 3.8vw, 46px)",
                fontWeight: 500,
                lineHeight: 1.1,
                letterSpacing: "-0.025em",
              }}
            >
              {doors.headline}
            </h2>
          </div>
          <p
            style={{
              color: BODY,
              fontFamily: "var(--font-sans)",
              fontSize: 17,
              lineHeight: 1.6,
              maxWidth: 560,
            }}
          >
            {doors.body}
          </p>
        </div>

        <div className="mt-8 md:mt-10 grid grid-cols-1 lg:grid-cols-2 gap-5">
          {doors.items.map((door) => (
            <DoorCard key={door.id} door={door} />
          ))}
        </div>

        <OwnersBand />
      </div>
    </SectionShell>
  );
}

function DoorCard({ door }: { door: Door }) {
  const artifact = ARTIFACTS[door.id];
  const next = MARKETING.doors.items.find((d) => d.id === door.next);
  const isDefault = door.id === "proof";

  return (
    <article
      id={door.id}
      className="flex flex-col"
      style={{
        backgroundColor: "#FFFFFF",
        border: `1px solid ${HAIR}`,
        borderRadius: 2,
        scrollMarginTop: 96,
      }}
    >
      {/* Product artifact, cropped to a fixed window so both cards align. */}
      <div
        className="px-4 pt-3 md:px-6 md:pt-4"
        style={{
          backgroundColor: "#eef3ff",
          backgroundImage: PANEL_TEXTURE,
          borderBottom: `1px solid ${HAIR}`,
        }}
      >
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p style={{ color: "#0f43b8", fontFamily: "var(--font-sans)", fontSize: 14, fontWeight: 500 }}>
            {artifact.caption} <span style={{ color: BODY, fontWeight: 400 }}>· sample data</span>
          </p>
          {artifact.fullHref ? (
            <Link
              href={artifact.fullHref}
              className="underline underline-offset-4"
              style={{ color: "#0f43b8", fontFamily: "var(--font-sans)", fontSize: 14, fontWeight: 500 }}
            >
              {artifact.fullLabel}
            </Link>
          ) : null}
        </div>
        {/* A preview window: the artifact runs past the bottom edge on
            purpose, and the fade says so instead of a hard cut mid-row. */}
        <div
          className="relative h-[260px] md:h-[280px] overflow-hidden"
          style={{
            backgroundColor: "#FFFFFF",
            border: `1px solid ${HAIR}`,
            borderBottom: "none",
            borderRadius: "2px 2px 0 0",
          }}
        >
          {artifact.node}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-8"
            style={{ background: "linear-gradient(to bottom, rgba(255,255,255,0), #FFFFFF)" }}
          />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5 md:p-7">
        <p style={{ color: MUTED, fontFamily: "var(--font-sans)", fontSize: 15, lineHeight: 1.45 }}>
          &ldquo;{door.job}&rdquo;
        </p>
        <h3
          className="mt-2"
          style={{
            color: INK,
            fontFamily: "var(--font-sans)",
            fontSize: "clamp(24px, 2.4vw, 30px)",
            fontWeight: 600,
            lineHeight: 1.15,
            letterSpacing: "-0.02em",
          }}
        >
          {door.name}
        </h3>
        <p
          className="mt-3"
          style={{ color: BODY, fontFamily: "var(--font-sans)", fontSize: 16, lineHeight: 1.55 }}
        >
          {door.what}
        </p>

        <p
          className="mt-6"
          style={{ color: INK, fontFamily: "var(--font-sans)", fontSize: 14, fontWeight: 600 }}
        >
          Your first 14 days
        </p>
        <ul className="mt-2.5 flex flex-col gap-2">
          {door.fourteenDays.map((line) => (
            <li
              key={line}
              className="flex items-start gap-2.5"
              style={{ color: INK, fontFamily: "var(--font-sans)", fontSize: 15, lineHeight: 1.45 }}
            >
              <Check
                size={16}
                strokeWidth={2.2}
                className="mt-[3px] flex-shrink-0"
                style={{ color: "#0f62fe" }}
                aria-hidden
              />
              {line}
            </li>
          ))}
        </ul>

        <div
          className="mt-auto pt-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4"
        >
          <div>
            <p className="flex items-baseline gap-2" style={{ fontFamily: "var(--font-sans)" }}>
              <span
                style={{
                  color: INK,
                  fontSize: 34,
                  fontWeight: 600,
                  letterSpacing: "-0.03em",
                  lineHeight: 1,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {door.price}
              </span>
              <span style={{ color: BODY, fontSize: 15 }}>{door.priceUnit}</span>
            </p>
            <p
              className="mt-1.5"
              style={{ color: MUTED, fontFamily: "var(--font-sans)", fontSize: 14 }}
            >
              {door.priceNote}
            </p>
          </div>
          <Link
            href={door.href}
            className={isDefault ? "btn-primary" : "btn-secondary"}
            style={{ minHeight: 46, padding: "11px 20px", fontSize: 15, whiteSpace: "nowrap" }}
          >
            {door.cta}
            <ArrowRight size={15} strokeWidth={2} className="ml-2" aria-hidden />
          </Link>
        </div>
      </div>

      {next ? (
        <Link
          href={next.href}
          className="group flex items-center justify-between gap-4 px-5 py-3.5 md:px-7 transition-colors hover:bg-[#f4f7ff]"
          style={{ borderTop: `1px solid ${HAIR}`, backgroundColor: "#fafafa" }}
        >
          <span style={{ fontFamily: "var(--font-sans)", fontSize: 14, color: BODY, lineHeight: 1.45 }}>
            <span style={{ color: INK, fontWeight: 600 }}>Then: {next.name}.</span> {door.nextReason}
          </span>
          <ArrowRight
            size={15}
            strokeWidth={2}
            className="flex-shrink-0 transition-transform group-hover:translate-x-0.5"
            style={{ color: "#0f62fe" }}
            aria-hidden
          />
        </Link>
      ) : null}
    </article>
  );
}

function OwnersBand() {
  const { owners } = MARKETING.doors;

  return (
    <Link
      id={owners.id}
      href={owners.href}
      className="group mt-5 flex flex-col md:flex-row md:items-center gap-3 md:gap-5 px-5 py-4 md:px-7 transition-colors hover:border-[#c6c6c6]"
      style={{
        backgroundColor: "#f4f4f4",
        border: `1px solid ${HAIR}`,
        borderRadius: 2,
        scrollMarginTop: 96,
      }}
    >
      <span className="flex-shrink-0" aria-hidden>
        <LinkedInMark size={22} />
      </span>
      <span className="flex-1 min-w-0" style={{ fontFamily: "var(--font-sans)" }}>
        <span className="block" style={{ color: INK, fontSize: 16, lineHeight: 1.4 }}>
          <span style={{ fontWeight: 600 }}>{owners.question}</span> {owners.line}.
        </span>
        <span className="mt-0.5 block" style={{ color: BODY, fontSize: 14, lineHeight: 1.5, maxWidth: "76ch" }}>
          {owners.what} {owners.price} {owners.priceUnit}. {owners.priceNote}
        </span>
      </span>
      <span
        className="inline-flex items-center gap-1.5 flex-shrink-0"
        style={{ color: "#0f62fe", fontFamily: "var(--font-sans)", fontSize: 15, fontWeight: 500 }}
      >
        {owners.cta}
        <ArrowRight
          size={15}
          strokeWidth={2}
          className="transition-transform group-hover:translate-x-0.5"
          aria-hidden
        />
      </span>
    </Link>
  );
}
