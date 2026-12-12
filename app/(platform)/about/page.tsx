import type { Metadata } from "next";
import Link from "next/link";
import { BRAND_NAME } from "@/lib/brand";
import { SplitHero, SplitSection } from "@/components/platform/split-hero";
import { Reveal } from "@/components/platform/reveal";

export const metadata: Metadata = {
  title: `About ${BRAND_NAME}`,
  description: `${BRAND_NAME} helps operators trace signed leases to the inquiries that started them. Built with SG Real Estate at Telegraph Commons in Berkeley.`,
};

export default function AboutPage() {
  return (
    <div style={{ backgroundColor: "#FFFFFF", color: "var(--color-deep-slate)" }}>
      <SplitHero
        eyebrow={`About ${BRAND_NAME}`}
        headline="Built with operators"
        headlineAccent="in Berkeley."
        subhead={`${BRAND_NAME} brings ad spend, inquiries and signed leases together so property teams and their agencies can see which channels brought in renters.`}
        ctas={[
          { label: "Book a demo", href: "/book-demo" },
          { label: "Read the manifesto", href: "/manifesto", variant: "secondary" },
        ]}
        caption="Built with SG Real Estate at Telegraph Commons, Berkeley"
        artifact={<StackCard />}
      />

      <SplitSection
        eyebrow=""
        headline="It started as a tool we wished existed during our own lease-ups."
        body="One of us spent Monday mornings as an asset manager running a real lease-up by hand. Every feature in LeaseStack is the answer to a question he asked himself on a Monday morning and could not find the data for. The other half is engineering, out of AM Collective."
        bullets={[
          "How much did we spend on each channel?",
          "Which inquiries turned into tours?",
          "Where did the renters who signed first find us?",
          "What should we follow up on this week?",
        ]}
        side="right"
        artifact={<WeeklyReportComparison />}
      />

      {/* Vertical stack, not a split, so three text+artifact split
          sections don't chain in a row (Hero + first SplitSection already
          make two; this one breaks the pattern per the de-slop brief). */}
      <section style={{ backgroundColor: "#FFFFFF" }}>
        <div className="max-w-[760px] mx-auto px-4 md:px-8 py-20 md:py-24 text-center">
          <Reveal>
            <h2
              style={{
                color: "var(--color-foreground)",
                fontFamily: "var(--font-display)",
                fontSize: "clamp(28px, 3.6vw, 42px)",
                fontWeight: 500,
                lineHeight: 1.1,
                letterSpacing: "-0.005em",
              }}
            >
              In the open, on a live property, with other operators in the room.
            </h2>
          </Reveal>
          <Reveal delay={80}>
            <p
              className="mt-5 mx-auto"
              style={{
                fontFamily: "var(--font-sans)",
                fontSize: "17px",
                lineHeight: 1.65,
                color: "var(--color-muted-foreground)",
                maxWidth: "620px",
              }}
            >
              LeaseStack runs today on a real lease-up: Telegraph Commons, a
              student-housing property in Berkeley, built alongside the team
              at SG Real Estate. We ship with the people who will use it
              sitting in the room. That is why every recommendation reads
              like it came from someone who has done the job, because it did.
            </p>
          </Reveal>
        </div>
        <div className="max-w-[720px] mx-auto px-4 md:px-8 pb-20 md:pb-24">
          <Reveal delay={140}>
            <OperatorWeek />
          </Reveal>
        </div>
      </section>

      <section style={{ backgroundColor: "var(--color-secondary)", borderTop: "1px solid var(--color-border)" }}>
        <div className="max-w-[1000px] mx-auto px-4 md:px-8 py-20 md:py-24 text-center">
          <Reveal delay={60}>
            <p
              className="mx-auto max-w-[780px]"
              style={{
                color: "var(--color-deep-slate)",
                fontFamily: "var(--font-display)",
                fontSize: "clamp(24px, 3.2vw, 38px)",
                fontWeight: 500,
                lineHeight: 1.25,
                letterSpacing: "-0.008em",
              }}
            >
              Bring your property website. We’ll show you how to trace a
              signed lease back to a renter’s first inquiry.
            </p>
          </Reveal>
          <Reveal delay={140}>
            <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link href="/book-demo" className="btn-primary">
                Book a demo
              </Link>
              <Link href="/manifesto" className="btn-secondary">
                Read the manifesto
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}

function StackCard() {
  const surfaces = [
    { k: "Ad spend",      v: "By channel" },
    { k: "Pacing model",      v: "Leases signed over time" },
    { k: "AI chatbot",        v: "Trained on your listings" },
    { k: "Reputation scan",   v: "Google, Reddit, open web" },
    { k: "AI briefing",       v: "3 actions, every Monday 7am" },
  ];
  return (
    <div
      className="w-full"
      style={{
        backgroundColor: "#ffffff",
        borderRadius: "16px",
        boxShadow: "var(--shadow-md)",
        overflow: "hidden",
      }}
    >
      <div
        className="px-5 md:px-6 py-3 flex items-center justify-between gap-3"
        style={{ borderBottom: "1px solid var(--color-border)", backgroundColor: "var(--color-secondary)" }}
      >
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "10px",
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: "var(--color-muted-foreground)",
            fontWeight: 600,
          }}
        >
          What we built
        </span>
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "10px",
            color: "var(--color-primary)",
            fontWeight: 600,
          }}
        >
          Live on a real lease-up
        </span>
      </div>
      <ul>
        {surfaces.map((s, i) => (
          <li
            key={s.k}
            className="grid grid-cols-[110px_1fr_auto] sm:grid-cols-[160px_1fr_auto] items-center gap-3 px-5 md:px-6 py-3.5"
            style={{
              borderBottom: i < surfaces.length - 1 ? "1px solid var(--color-border)" : "none",
            }}
          >
            <span
              style={{
                fontFamily: "var(--font-sans)",
                fontSize: "13.5px",
                color: "var(--color-deep-slate)",
                fontWeight: 600,
              }}
            >
              {s.k}
            </span>
            <span
              style={{
                fontFamily: "var(--font-sans)",
                fontSize: "13px",
                color: "var(--color-muted-foreground)",
              }}
            >
              {s.v}
            </span>
            <span
              className="inline-flex items-center justify-center"
              style={{
                width: "18px",
                height: "18px",
                borderRadius: "50%",
                backgroundColor: "rgba(15, 98, 254,0.12)",
                color: "var(--color-primary)",
              }}
            >
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                <path d="M1.5 5L4 7.5L8.5 2.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </li>
        ))}
      </ul>
      <div
        className="px-5 md:px-6 py-3"
        style={{ borderTop: "1px solid var(--color-border)", backgroundColor: "var(--color-secondary)" }}
      >
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "10px",
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: "var(--color-muted-foreground)",
            fontWeight: 500,
          }}
        >
          One read on every channel · one AI briefing every Monday
        </span>
      </div>
    </div>
  );
}

function WeeklyReportComparison() {
  const before = [
    "Spend without lease counts",
    "Clicks without tour bookings",
    "Leases without a recorded source",
    "Reports for different weeks",
  ];
  return (
    <div className="w-full grid grid-cols-1 gap-4">
      <div
        className="p-5"
        style={{
          backgroundColor: "#ffffff",
          borderRadius: "16px",
          boxShadow: "0 0 0 1px var(--color-border)",
        }}
      >
        <p
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "10px",
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: "var(--color-muted-foreground)",
            fontWeight: 600,
          }}
        >
          Gaps in the weekly report
        </p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {before.map((v) => (
            <li
              key={v}
              style={{
                fontFamily: "var(--font-sans)",
                fontSize: "12px",
                color: "var(--color-muted-foreground)",
                padding: "4px 10px",
                border: "1px dashed var(--color-muted-foreground)",
                borderRadius: "999px",
                textDecoration: "line-through",
                textDecorationColor: "rgba(135,134,127,0.55)",
              }}
            >
              {v}
            </li>
          ))}
        </ul>
      </div>
      <div
        className="p-5 text-center"
        style={{
          backgroundColor: "var(--color-primary)",
          color: "#ffffff",
          borderRadius: "16px",
        }}
      >
        <p
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "10px",
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            fontWeight: 600,
          }}
        >
          With LeaseStack
        </p>
        <p
          className="mt-2"
          style={{
            fontFamily: "var(--font-display)",
            fontSize: "28px",
            lineHeight: 1.1,
            fontWeight: 500,
          }}
        >
          One report for your team and agency.
        </p>
        <p
          className="mt-1.5"
          style={{
            fontFamily: "var(--font-sans)",
            fontSize: "13.5px",
          }}
        >
          Compare spend, tours and signed leases by channel.
        </p>
      </div>
    </div>
  );
}

function OperatorWeek() {
  const rows = [
    { day: "Mon 7am",   item: "AI briefing arrives in your inbox",   tag: "auto"   },
    { day: "Mon 9am",   item: "10-minute read with your team",        tag: "you"    },
    { day: "Tue",       item: "Apply the one recommendation",         tag: "you"    },
    { day: "Ongoing",   item: "LeaseStack tracks ad spend",  tag: "us"     },
    { day: "Ongoing",   item: "Pacing model recalculates nightly",    tag: "us"     },
    { day: "Sat",       item: "Pacing-vs-plan check",                 tag: "auto"   },
  ];
  return (
    <div
      className="w-full"
      style={{
        backgroundColor: "#ffffff",
        borderRadius: "16px",
        boxShadow: "var(--shadow-md)",
        overflow: "hidden",
      }}
    >
      <div
        className="px-5 md:px-6 py-3 flex items-center justify-between"
        style={{ borderBottom: "1px solid var(--color-border)", backgroundColor: "var(--color-secondary)" }}
      >
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "10px",
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: "var(--color-muted-foreground)",
            fontWeight: 600,
          }}
        >
          Your week with the platform
        </span>
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "10px",
            color: "var(--color-primary)",
            fontWeight: 600,
          }}
        >
          ~30 min total · your side
        </span>
      </div>
      <ul>
        {rows.map((r, i) => {
          const color = r.tag === "you" ? "var(--color-primary)" : r.tag === "us" ? "#F59E0B" : "var(--color-muted-foreground)";
          return (
            <li
              key={`${r.day}-${r.item}`}
              className="grid grid-cols-[90px_1fr_auto] items-center gap-3 px-5 md:px-6 py-3.5"
              style={{
                borderBottom: i < rows.length - 1 ? "1px solid var(--color-border)" : "none",
              }}
            >
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: "11px",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: "var(--color-muted-foreground)",
                  fontWeight: 600,
                }}
              >
                {r.day}
              </span>
              <span
                style={{
                  fontFamily: "var(--font-sans)",
                  fontSize: "13.5px",
                  color: "var(--color-deep-slate)",
                  fontWeight: 500,
                }}
              >
                {r.item}
              </span>
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: "10px",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  color: color,
                  fontWeight: 700,
                  padding: "2px 8px",
                  borderRadius: "4px",
                  backgroundColor: r.tag === "you" ? "rgba(15, 98, 254,0.12)" : r.tag === "us" ? "rgba(245, 158, 11,0.12)" : "rgba(135,134,127,0.12)",
                }}
              >
                {r.tag}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
