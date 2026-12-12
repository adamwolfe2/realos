import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";
import { MARKETING } from "@/lib/copy/marketing";
import { CASE_STUDY_PATH, SG_CASE_STUDY } from "@/lib/case-study/sg-real-estate";
import { SectionShell } from "./section-shell";
import { Atmosphere } from "./atmosphere";
import { Mark } from "./mark";
import { FrameSettle } from "./frame-settle";
import { ReportSnapshotMock } from "./report-snapshot-mock";
import { IntegrationsStrip } from "./integrations-strip";

// ---------------------------------------------------------------------------
// Hero (funnel clarity, 2026-12-11). In one screen: what LeaseStack does in
// plain words, for whom, ONE primary action (the free audit), the doors, and
// real customer proof. The product frame below is the concrete example and is
// the only place the snapshot mock appears on the page.
// ---------------------------------------------------------------------------

const INK = "#161616";
const BODY = "#525252";
const MUTED = "#6f6f6f";
const HAIR = "#e0e0e0";

export function Hero() {
  const { hero } = MARKETING.home;
  const { items, owners } = MARKETING.doors;

  return (
    <SectionShell bg="#FFFFFF">
      <div className="relative pt-10 md:pt-12 pb-14 md:pb-16">
        <div
          aria-hidden
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(180deg, #ffffff 0%, #ffffff 40%, #f7f9fe 100%)",
          }}
        />
        <Atmosphere />

        <div className="relative text-center">
          <h1
            className="mx-auto"
            style={{
              color: INK,
              fontFamily: "var(--font-display)",
              fontSize: "clamp(38px, 5.2vw, 70px)",
              fontWeight: 550,
              lineHeight: 1.04,
              letterSpacing: "-0.04em",
              maxWidth: "1100px",
              textWrap: "balance",
            }}
          >
            {hero.headline} <Mark>{hero.highlight}</Mark>
          </h1>

          <p
            className="mt-5 mx-auto"
            style={{
              color: BODY,
              fontFamily: "var(--font-sans)",
              fontSize: "18px",
              lineHeight: 1.55,
              maxWidth: "720px",
              textWrap: "pretty",
            }}
          >
            {hero.subhead}
          </p>

          <div className="mt-6 flex flex-col items-stretch sm:items-center">
            <Link
              href={hero.primaryHref}
              className="btn-primary"
              style={{ minHeight: 50, padding: "13px 26px", fontSize: 16 }}
            >
              {hero.primaryCta}
              <ArrowRight size={16} strokeWidth={2} className="ml-2" aria-hidden />
            </Link>
            <p
              className="mt-2.5"
              style={{ color: MUTED, fontFamily: "var(--font-sans)", fontSize: 14 }}
            >
              {hero.primaryNote}{" "}
              <Link
                href={hero.chooserHref}
                className="underline underline-offset-4 decoration-[#c6c6c6] hover:decoration-[#0f62fe]"
                style={{ color: INK, whiteSpace: "nowrap" }}
              >
                {hero.chooserCta}
              </Link>
            </p>
          </div>

          <HeroDoors items={items} owners={owners} />

          <ProofBar className="mt-4" />

          <div className="mt-8 md:mt-10">
            <FrameSettle>
              <ReportSnapshotMock />
            </FrameSettle>
          </div>

          <div className="mt-14 md:mt-16">
            <IntegrationsStrip />
          </div>
        </div>
      </div>
    </SectionShell>
  );
}

// The doors, one line each. The two product doors jump to their card further
// down the page; the management-company door is a quieter third row.
function HeroDoors({
  items,
  owners,
}: {
  items: typeof MARKETING.doors.items;
  owners: typeof MARKETING.doors.owners;
}) {
  return (
    <nav
      aria-label="Where to start"
      className="mt-7 mx-auto text-left"
      style={{
        backgroundColor: "#FFFFFF",
        border: `1px solid ${HAIR}`,
        borderRadius: 2,
      }}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2">
        {items.map((door, i) => (
          <a
            key={door.id}
            href={`#${door.id}`}
            className={`group flex items-center justify-between gap-4 px-4 py-3.5 md:px-5 md:py-4 transition-colors hover:bg-[#f4f7ff] ${
              i > 0 ? "border-t sm:border-t-0 sm:border-l border-[#e0e0e0]" : ""
            }`}
          >
            <span className="min-w-0">
              <span
                className="block"
                style={{ color: MUTED, fontFamily: "var(--font-sans)", fontSize: 14, lineHeight: 1.35 }}
              >
                {door.job}
              </span>
              <span
                className="mt-1 flex flex-wrap items-baseline gap-x-2"
                style={{ fontFamily: "var(--font-sans)" }}
              >
                <span style={{ color: INK, fontSize: 16, fontWeight: 600, letterSpacing: "-0.01em" }}>
                  {door.name}
                </span>
                <span style={{ color: "#0f43b8", fontSize: 14, fontWeight: 500 }}>
                  {door.price === "Free" ? "Free audit" : `${door.price} ${door.priceUnit}`}
                </span>
              </span>
            </span>
            <ArrowDown
              size={16}
              strokeWidth={2}
              className="flex-shrink-0 transition-transform group-hover:translate-y-0.5"
              style={{ color: "#0f62fe" }}
              aria-hidden
            />
          </a>
        ))}
      </div>
      <Link
        href={owners.href}
        className="group flex items-center justify-between gap-4 px-4 py-2.5 md:px-5 transition-colors hover:bg-[#f4f4f4]"
        style={{ borderTop: `1px solid ${HAIR}`, backgroundColor: "#fafafa" }}
      >
        <span style={{ fontFamily: "var(--font-sans)", fontSize: 14, color: BODY }}>
          <span style={{ color: INK, fontWeight: 600 }}>{owners.question}</span> {owners.line}
        </span>
        <ArrowRight
          size={15}
          strokeWidth={2}
          className="flex-shrink-0 transition-transform group-hover:translate-x-0.5"
          style={{ color: MUTED }}
          aria-hidden
        />
      </Link>
    </nav>
  );
}

// Real customer proof. Numbers and wording come from the live case study
// (lib/case-study/sg-real-estate.ts), the same source /case-study renders.
export function ProofBar({ className }: { className?: string }) {
  const { proofBar } = MARKETING.home;
  const sl = SG_CASE_STUDY.sinceLaunch;
  const stats = [
    { value: String(sl.tracedLeases), label: "new leases traced to the lead" },
    {
      value: `${Math.round((sl.chatSessionsCaptured / sl.chatSessions) * 100)}%`,
      label: "of website chats left contact details",
    },
    { value: String(sl.tracedLeasesFromChat), label: "leases began as a website chat" },
  ];

  return (
    <Link
      href={CASE_STUDY_PATH}
      className={`group block mx-auto text-left transition-colors hover:border-[#c6c6c6] ${className ?? ""}`}
      style={{
        backgroundColor: "#FFFFFF",
        border: `1px solid ${HAIR}`,
        borderRadius: 2,
      }}
    >
      {/* The link label sits in the left cell on purpose: the floating chat
          launcher lives bottom-right and covered it when it was the last cell. */}
      <div className="grid grid-cols-3 lg:grid-cols-[1.5fr_1fr_1fr_1fr] items-stretch">
        <p
          className="col-span-3 lg:col-span-1 px-4 py-3 md:px-5 flex flex-col justify-center gap-1 border-b lg:border-b-0 border-[#e0e0e0]"
          style={{ color: INK, fontFamily: "var(--font-sans)", fontSize: 14, fontWeight: 500, lineHeight: 1.4 }}
        >
          <span>{proofBar.lead}</span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap" style={{ color: "#0f62fe" }}>
            {proofBar.linkLabel}
            <ArrowRight
              size={15}
              strokeWidth={2}
              className="transition-transform group-hover:translate-x-0.5"
              aria-hidden
            />
          </span>
        </p>
        {stats.map((s, i) => (
          <div
            key={s.label}
            className={`px-3 py-3 md:px-5 lg:flex lg:items-center lg:gap-3 border-[#e0e0e0] ${
              i === 0 ? "lg:border-l" : "border-l"
            }`}
          >
            <span
              className="block"
              style={{
                color: INK,
                fontFamily: "var(--font-sans)",
                fontSize: 26,
                fontWeight: 600,
                letterSpacing: "-0.03em",
                lineHeight: 1,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {s.value}
            </span>
            <span
              className="mt-1.5 lg:mt-0 block"
              style={{ color: BODY, fontFamily: "var(--font-sans)", fontSize: 14, lineHeight: 1.35 }}
            >
              {s.label}
            </span>
          </div>
        ))}
      </div>
    </Link>
  );
}
