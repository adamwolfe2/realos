import type { Metadata } from "next";
import Link from "next/link";
import { SplitHero } from "@/components/platform/split-hero";
import { Reveal } from "@/components/platform/reveal";

export const metadata: Metadata = {
  title: "Commercial real estate leasing",
  description:
    "Office, retail, industrial, flex, and medical leasing modules are in a limited design-partner pilot.",
};

const MODULES = [
  {
    key: "office",
    title: "Office leasing",
    status: "Pilot focus",
    body: "How do brokers track a tenant representative’s first inquiry through a request to tour an office?",
  },
  {
    key: "retail",
    title: "Retail and restaurant",
    status: "Pilot focus",
    body: "Which listings bring retailers and restaurant operators in for a site visit?",
  },
  {
    key: "industrial",
    title: "Industrial and flex",
    status: "Pilot focus",
    body: "Which details do prospects ask about before touring, from loading access to clear height?",
  },
  {
    key: "medical",
    title: "Medical office",
    status: "Pilot focus",
    body: "How do practice administrators narrow their search by location and proximity to a hospital?",
  },
];

export default function CommercialPage() {
  return (
    <div style={{ backgroundColor: "#FFFFFF", color: "#161616" }}>
      <SplitHero
        eyebrow="Commercial real estate"
        headline="Commercial leasing."
        headlineAccent="Built with design partners."
        subhead="We’re working with brokers and operators to understand how they track inquiries, tours and signed leases."
        ctas={[
          { label: "Apply as a design partner", href: "/book-demo" },
          { label: "See the residential platform", href: "/residential", variant: "secondary" },
        ]}
        caption="Bring a recent deal to the conversation."
        artifact={<RoadmapCard />}
      />

      <section style={{ backgroundColor: "#f4f4f4" }}>
        <div className="max-w-[1200px] mx-auto px-4 md:px-8 py-20 md:py-24">
          <Reveal>
            <div className="text-center mb-14">
              <h2
                className="mx-auto max-w-[720px]"
                style={{
                  color: "#161616",
                  fontFamily: "var(--font-display)",
                  fontSize: "clamp(28px, 3.4vw, 40px)",
                  fontWeight: 500,
                  lineHeight: 1.15,
                }}
              >
                Questions we’re exploring with commercial leasing teams.
              </h2>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {MODULES.map((m, i) => (
              <Reveal key={m.key} delay={i * 80}>
                <div
                  className="p-7 h-full"
                  style={{
                    backgroundColor: "#ffffff",
                    borderRadius: "2px",
                    boxShadow: "0 0 0 1px #e0e0e0",
                  }}
                >
                  <p
                    style={{
                      color: "#0f62fe",
                      fontFamily: "var(--font-mono)",
                      fontSize: "10px",
                      letterSpacing: "0.14em",
                      textTransform: "uppercase",
                      fontWeight: 600,
                    }}
                  >
                    {m.status}
                  </p>
                  <h3
                    className="mt-3"
                    style={{
                      color: "#161616",
                      fontFamily: "var(--font-display)",
                      fontSize: "22px",
                      fontWeight: 500,
                      lineHeight: 1.25,
                    }}
                  >
                    {m.title}
                  </h3>
                  <p
                    className="mt-3"
                    style={{
                      color: "#6f6f6f",
                      fontFamily: "var(--font-sans)",
                      fontSize: "14.5px",
                      lineHeight: 1.6,
                    }}
                  >
                    {m.body}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section style={{ backgroundColor: "#FFFFFF" }}>
        <div className="max-w-[1000px] mx-auto px-4 md:px-8 py-20 md:py-24 text-center">
          <Reveal delay={60}>
            <h2
              className="mx-auto max-w-[780px]"
              style={{
                color: "#161616",
                fontFamily: "var(--font-display)",
                fontSize: "clamp(24px, 3.2vw, 38px)",
                fontWeight: 500,
                lineHeight: 1.2,
                letterSpacing: "-0.008em",
              }}
            >
              Show us how your team follows a deal from inquiry to lease.
            </h2>
          </Reveal>
          <Reveal delay={140}>
            <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link href="/book-demo" className="btn-primary">
                Apply as a design partner
              </Link>
              <Link href="/residential" className="btn-secondary">
                See the residential platform
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}

function RoadmapCard() {
  const rows = [
    { q: "Today",      label: "Residential",          status: "live" },
    { q: "Commercial", label: "Pilot intake",         status: "opening" },
    { q: "Pilot",      label: "Office + retail",      status: "building" },
    { q: "Pilot plans", label: "Industrial + medical", status: "planned" },
    { q: "Later",      label: "General availability", status: "planned" },
  ];
  return (
    <div
      className="w-full"
      style={{
        backgroundColor: "#ffffff",
        borderRadius: "2px",
        boxShadow: "0 0 0 1px #e0e0e0, 0 20px 60px rgba(15,23,42,0.06)",
        overflow: "hidden",
      }}
    >
      <div
        className="px-5 md:px-6 py-4 flex items-center justify-between gap-3"
        style={{ borderBottom: "1px solid #e0e0e0", backgroundColor: "#f4f4f4" }}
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
          Leasing roadmap
        </span>
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "10px",
            color: "#0f62fe",
            fontWeight: 600,
          }}
        >
          Design-partner pilot
        </span>
      </div>

      <ul>
        {rows.map((r, i) => (
          <li
            key={r.q}
            className="flex items-center gap-3 px-5 md:px-6 py-3.5"
            style={{
              borderBottom: i < rows.length - 1 ? "1px solid #e0e0e0" : "none",
            }}
          >
            <StatusDot status={r.status} />
            <span
              className="flex-1 min-w-0"
              style={{
                fontFamily: "var(--font-sans)",
                fontSize: "14px",
                color: "#161616",
                fontWeight: 500,
              }}
            >
              {r.label}
            </span>
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "10px",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "var(--color-muted-foreground)",
                fontWeight: 600,
                minWidth: "90px",
                textAlign: "right",
              }}
            >
              {r.q}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// StatusDot: a real per-row status indicator (each row tracks a distinct
// roadmap milestone), not a decorative chip. Colors: green = shipped,
// blue = opening now, amber = building, gray = planned.
function StatusDot({ status }: { status: string }) {
  const map: Record<string, { bg: string; label: string }> = {
    live:     { bg: "#24a148", label: "live"     },
    opening:  { bg: "#0f62fe", label: "opening"  },
    building: { bg: "#f1c21b", label: "building" },
    planned:  { bg: "#8d8d8d", label: "planned"  },
  };
  const s = map[status] ?? map.planned;
  return (
    <span className="inline-flex items-center gap-2 flex-shrink-0">
      <span
        aria-hidden="true"
        style={{
          width: "8px",
          height: "8px",
          borderRadius: "50%",
          backgroundColor: s.bg,
          display: "inline-block",
        }}
      />
      <span
        style={{
          fontFamily: "var(--font-mono)",
          fontSize: "10px",
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: s.bg,
          fontWeight: 600,
          minWidth: "66px",
        }}
      >
        {s.label}
      </span>
    </span>
  );
}
