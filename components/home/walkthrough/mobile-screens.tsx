import React from "react";
import {
  SAMPLE_DELTAS,
  SAMPLE_META_COST_PER_TOUR_RISE,
  SAMPLE_OCCUPANCY_PCT,
  SAMPLE_PROPERTY,
  SAMPLE_TOTALS,
  channel,
} from "@/lib/marketing/sample-portfolio";
import {
  MessageSquare,
  CalendarCheck,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import { Eyebrow, WCard, Delta, ScoreChip, INK, MUTED, FAINT, BORDER, BRAND } from "./shell";

// ---------------------------------------------------------------------------
// Compact, mobile-native versions of the five walkthrough screens. Same demo
// data as the desktop replicas (kept in sync), laid out as readable stacked
// cards for phones instead of a cropped desktop dashboard (mobile pass).
// ---------------------------------------------------------------------------

function ScreenTitle({ eyebrow, title, meta }: { eyebrow: string; title: string; meta?: string }) {
  return (
    <div className="flex items-end justify-between gap-3">
      <div>
        <Eyebrow>{eyebrow}</Eyebrow>
        <h3 className="mt-1" style={{ fontFamily: "var(--font-sans)", fontSize: 20, fontWeight: 600, color: INK, letterSpacing: "-0.02em" }}>
          {title}
        </h3>
      </div>
      {meta ? (
        <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: MUTED, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{meta}</span>
      ) : null}
    </div>
  );
}

function MBriefing() {
  const insights = [
    { icon: TrendingUp, dir: "up" as const, bad: false, d: `${SAMPLE_DELTAS.leads}%`, t: `${SAMPLE_PROPERTY.shortName} leads are ahead of pace` },
    { icon: TrendingDown, dir: "up" as const, bad: true, d: `${SAMPLE_META_COST_PER_TOUR_RISE}%`, t: "Meta cost per tour is rising" },
    { icon: MessageSquare, dir: "up" as const, bad: false, d: "12", t: "Chatbot captured 12 leads overnight" },
  ];
  return (
    <WCard style={{ padding: 16 }}>
      <Eyebrow>AI briefing · Monday 7:02 AM</Eyebrow>
      <h3 className="mt-1.5" style={{ fontFamily: "var(--font-sans)", fontSize: 19, fontWeight: 600, color: INK, letterSpacing: "-0.02em" }}>
        Good morning, {SAMPLE_PROPERTY.name}
      </h3>
      <p className="mt-1.5 inline-flex items-center gap-2" style={{ fontFamily: "var(--font-sans)", fontSize: 13.5, color: MUTED }}>
        Leads up <Delta value={`${SAMPLE_DELTAS.leads}%`} dir="up" /> on the prior 28 days.
      </p>
      <div className="mt-3 flex flex-col gap-2">
        {insights.map((it) => {
          const Icon = it.icon;
          return (
            <div key={it.t} className="flex items-center gap-2.5" style={{ padding: "9px 0", borderTop: `1px solid ${BORDER}` }}>
              <span className="inline-flex items-center justify-center flex-shrink-0" style={{ width: 26, height: 26, borderRadius: 2, backgroundColor: "rgba(15,98,254,0.08)", color: BRAND }}>
                <Icon className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden />
              </span>
              <Delta value={it.d} dir={it.dir} bad={it.bad} />
              <span style={{ fontFamily: "var(--font-sans)", fontSize: 13, fontWeight: 500, color: INK }}>{it.t}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-3" style={{ backgroundColor: BRAND, borderRadius: 2, padding: "12px 14px", color: "#FFFFFF" }}>
        <p style={{ fontFamily: "var(--font-mono)", fontSize: 9.5, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "rgba(255,255,255,0.75)" }}>
          This week · 3 actions
        </p>
        <p className="mt-1.5" style={{ fontFamily: "var(--font-sans)", fontSize: 13, lineHeight: 1.4 }}>
          Review the Meta and Google Ads budget split. Log the source on {channel("direct").tours} tours. Review weekend tour hours.
        </p>
      </div>
    </WCard>
  );
}

function MDashboard() {
  const kpis = [
    { l: "Leads (28d)", v: String(SAMPLE_TOTALS.leads), d: { value: `${SAMPLE_DELTAS.leads}%`, dir: "up" as const } },
    { l: "Ad spend (28d)", v: `$${SAMPLE_TOTALS.spend.toLocaleString()}`, d: { value: `${Math.abs(SAMPLE_DELTAS.spend)}%`, dir: "down" as const } },
    { l: "Tours (28d)", v: String(SAMPLE_TOTALS.tours), d: { value: `${SAMPLE_DELTAS.tours}%`, dir: "up" as const } },
    { l: "Occupancy", v: `${SAMPLE_OCCUPANCY_PCT}%`, d: { value: `${SAMPLE_PROPERTY.onNotice} on notice`, dir: "down" as const } },
  ];
  const funnel = [
    { l: "Visitors", v: SAMPLE_TOTALS.visitors.toLocaleString(), w: 100 },
    { l: "Leads", v: String(SAMPLE_TOTALS.leads), w: 62 },
    { l: "Tours", v: String(SAMPLE_TOTALS.tours), w: 38 },
    { l: "Applications", v: String(SAMPLE_TOTALS.applications), w: 22 },
    { l: "Signed leases", v: String(SAMPLE_TOTALS.leases), w: 12 },
  ];
  return (
    <WCard style={{ padding: 16 }}>
      <ScreenTitle eyebrow="At a glance · last 28 days" title="Dashboard" />
      <div className="grid grid-cols-2 gap-2.5 mt-3">
        {kpis.map((k) => (
          <div key={k.l} style={{ border: `1px solid ${BORDER}`, borderRadius: 2, padding: "10px 12px" }}>
            <p style={{ fontFamily: "var(--font-mono)", fontSize: 9.5, letterSpacing: "0.06em", textTransform: "uppercase", color: FAINT }}>{k.l}</p>
            <p className="mt-1" style={{ fontFamily: "var(--font-mono)", fontSize: 22, fontWeight: 500, color: INK, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums" }}>{k.v}</p>
            <div className="mt-1"><Delta value={k.d.value} dir={k.d.dir} /></div>
          </div>
        ))}
      </div>
      <div className="mt-4">
        <Eyebrow>Conversion funnel · last 28 days</Eyebrow>
        <div className="flex flex-col gap-2 mt-2.5">
          {funnel.map((f) => (
            <div key={f.l} className="flex items-center gap-2.5">
              <span style={{ width: 96, fontFamily: "var(--font-sans)", fontSize: 12, color: MUTED, flexShrink: 0 }}>{f.l}</span>
              <div style={{ flex: 1, height: 16, backgroundColor: "#eef1f8", borderRadius: 2, overflow: "hidden" }}>
                <div style={{ width: `${f.w}%`, height: "100%", backgroundColor: BRAND }} />
              </div>
              <span style={{ width: 52, textAlign: "right", fontFamily: "var(--font-mono)", fontSize: 12.5, fontWeight: 600, color: INK, fontVariantNumeric: "tabular-nums" }}>{f.v}</span>
            </div>
          ))}
        </div>
      </div>
    </WCard>
  );
}

function Row({ children, first }: { children: React.ReactNode; first?: boolean }) {
  return (
    <div className="flex items-center gap-2.5" style={{ padding: "11px 0", borderTop: first ? "none" : `1px solid ${BORDER}` }}>
      {children}
    </div>
  );
}

function MLeads() {
  const leads = [
    { name: "Marcus T.", source: "Google Ads", score: 92, next: "Call today" },
    { name: "Dana R.", source: "Meta", score: 84, next: "Tour Sat 11am" },
    { name: "Jordan K.", source: "Organic", score: 78, next: "Send floor plan" },
    { name: "Alex M.", source: "Referral", score: 71, next: "Follow up" },
  ];
  return (
    <WCard style={{ padding: 16 }}>
      <ScreenTitle eyebrow="Pipeline" title="Leads" meta={`42 active · ${SAMPLE_TOTALS.leads} in 28d`} />
      <div className="mt-2">
        {leads.map((l, i) => (
          <Row key={l.name} first={i === 0}>
            <span className="inline-flex items-center justify-center flex-shrink-0" style={{ width: 28, height: 28, borderRadius: 999, backgroundColor: "#eef1f8", color: BRAND, fontFamily: "var(--font-sans)", fontSize: 11, fontWeight: 600 }}>
              {l.name.charAt(0)}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span style={{ fontFamily: "var(--font-sans)", fontSize: 14, fontWeight: 500, color: INK }}>{l.name}</span>
                <ScoreChip score={l.score} />
              </div>
              <p style={{ fontFamily: "var(--font-sans)", fontSize: 12.5, color: MUTED }}>{l.source} · {l.next}</p>
            </div>
          </Row>
        ))}
      </div>
    </WCard>
  );
}

function MChatbot() {
  const messages = [
    { from: "visitor" as const, text: "Is the 2-bed at Student Central still available for fall?" },
    { from: "bot" as const, text: "It is. $1,850 a month. Want me to hold a tour time?" },
    { from: "visitor" as const, text: "Saturday morning works." },
    { from: "bot" as const, text: "Booked you for Saturday 11:00 AM. Floor plan sent to your email." },
  ];
  return (
    <WCard style={{ padding: 16 }}>
      <ScreenTitle eyebrow="After hours" title="Conversations" meta="6 flagged · 12 overnight" />
      <div className="flex flex-col gap-2 mt-3">
        {messages.map((m, i) => (
          <div key={i} className={m.from === "bot" ? "self-end" : "self-start"} style={{ maxWidth: "88%" }}>
            <div
              style={{
                padding: "8px 12px",
                borderRadius: 10,
                fontFamily: "var(--font-sans)",
                fontSize: 13,
                lineHeight: 1.4,
                backgroundColor: m.from === "bot" ? BRAND : "#eef1f8",
                color: m.from === "bot" ? "#FFFFFF" : INK,
                borderBottomRightRadius: m.from === "bot" ? 2 : 10,
                borderBottomLeftRadius: m.from === "bot" ? 10 : 2,
              }}
            >
              {m.text}
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 mt-3" style={{ padding: "8px 11px", borderRadius: 2, backgroundColor: "rgba(36,161,72,0.08)" }}>
        <CalendarCheck className="w-3.5 h-3.5" style={{ color: "#24a148" }} aria-hidden />
        <span style={{ fontFamily: "var(--font-sans)", fontSize: 12.5, fontWeight: 600, color: "#1a7a38" }}>
          Lead captured · Tour booked Sat 11:00 AM
        </span>
      </div>
    </WCard>
  );
}

const MOBILE = [MBriefing, MDashboard, MLeads, MChatbot];

export function MobileScreen({ beat }: { beat: number }) {
  const S = MOBILE[beat] ?? MBriefing;
  return <S />;
}
