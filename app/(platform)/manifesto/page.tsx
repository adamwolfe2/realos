import type { Metadata } from "next";
import Link from "next/link";
import { BRAND_NAME, getSiteUrl } from "@/lib/brand";
import { Reveal } from "@/components/platform/reveal";

// ---------------------------------------------------------------------------
// Manifesto — a founder-voice note, written to be emailed as a single link to
// operators and investors. Not a product tour, not a pitch deck. Editorial
// prose on the same parchment canvas as the rest of the marketing site.
//
// Voice: first-person plural ("we"). Confident, specific, no dollar figures,
// no customer names, no vendor brand names. Honest about the stage.
// ---------------------------------------------------------------------------

const DESCRIPTION =
  "A note from the team about a Berkeley lease-up and the question behind LeaseStack. Which marketing channels brought in the renters who signed?";

export const metadata: Metadata = {
  title: `Why we built ${BRAND_NAME}`,
  description: DESCRIPTION,
  alternates: {
    canonical: `${getSiteUrl()}/manifesto`,
  },
  openGraph: {
    title: `Why we built ${BRAND_NAME}`,
    description: DESCRIPTION,
    type: "article",
    url: `${getSiteUrl()}/manifesto`,
    siteName: BRAND_NAME,
    images: [
      {
        url: "/logos/social-background.png",
        width: 1200,
        height: 630,
        alt: `Why we built ${BRAND_NAME}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `Why we built ${BRAND_NAME}`,
    description: DESCRIPTION,
    images: ["/logos/social-background.png"],
  },
};

export default function ManifestoPage() {
  return (
    <div style={{ backgroundColor: "#FFFFFF", color: "#1E2A3A" }}>
      <Hero />
      <Body />
      <Close />
    </div>
  );
}

function Hero() {
  return (
    <section
      className="relative overflow-hidden"
      style={{ backgroundColor: "#FFFFFF", borderBottom: "1px solid #E2E8F0" }}
    >
      <div className="max-w-[1200px] mx-auto px-4 md:px-8 pt-20 md:pt-24 pb-14 md:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 lg:items-center">
          <div className="lg:col-span-7">
            <Reveal>
              <p
                className="mb-6"
                style={{
                  color: "var(--color-muted-foreground)",
                  fontFamily: "var(--font-mono)",
                  fontSize: "11px",
                  letterSpacing: "0.18em",
                  textTransform: "uppercase",
                  fontWeight: 500,
                }}
              >
                A note from the team
              </p>
            </Reveal>
            <Reveal delay={60}>
              <h1
                style={{
                  color: "#1E2A3A",
                  fontFamily: "var(--font-display)",
                  fontSize: "clamp(40px, 5vw, 62px)",
                  fontWeight: 550,
                  lineHeight: 1.06,
                  letterSpacing: "-0.035em",
                }}
              >
                Why we built {BRAND_NAME}.
              </h1>
            </Reveal>
            <Reveal delay={140}>
              <p
                className="mt-6"
                style={{
                  color: "#1E2A3A",
                  fontFamily: "var(--font-display)",
                  fontSize: "clamp(20px, 2.2vw, 26px)",
                  lineHeight: 1.4,
                  fontWeight: 400,
                  letterSpacing: "-0.003em",
                }}
              >
                We knew how much we spent on marketing. We wanted to know{" "}
                <span style={{ color: "#0f62fe" }}>which renters signed.</span>
              </p>
            </Reveal>
          </div>

          <div className="lg:col-span-5">
            <Reveal delay={180} y={24}>
              <FounderCard />
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

function FounderCard() {
  const facts = [
    { k: "Written",    v: "April 2026" },
    { k: "Stage",      v: "Live at Telegraph Commons, Berkeley" },
    { k: "Partners",   v: "SG Real Estate, in the room as we ship" },
    { k: "Pricing",    v: "Free pilot. Month-to-month after." },
  ];
  return (
    <div
      className="w-full"
      style={{
        backgroundColor: "#ffffff",
        borderRadius: "16px",
        boxShadow: "0 0 0 1px #E2E8F0, 0 20px 60px rgba(30, 42, 58,0.06)",
        overflow: "hidden",
      }}
    >
      <div
        className="px-5 md:px-6 py-4 flex items-center gap-3"
        style={{ borderBottom: "1px solid #E2E8F0", backgroundColor: "#F1F5F9" }}
      >
        <span
          className="inline-flex items-center justify-center"
          style={{
            width: "36px",
            height: "36px",
            borderRadius: "10px",
            backgroundColor: "#0f62fe",
            color: "#ffffff",
            fontFamily: "var(--font-display)",
            fontSize: "15px",
            fontWeight: 700,
            letterSpacing: "-0.02em",
          }}
        >
          LS
        </span>
        <div>
          <p
            style={{
              fontFamily: "var(--font-sans)",
              fontSize: "13.5px",
              color: "#1E2A3A",
              fontWeight: 600,
              lineHeight: 1.2,
            }}
          >
            The {BRAND_NAME} team
          </p>
          <p
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: "10px",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: "var(--color-muted-foreground)",
              marginTop: "2px",
              fontWeight: 500,
            }}
          >
            Founder note · {BRAND_NAME}
          </p>
        </div>
      </div>
      <ul>
        {facts.map((f, i) => (
          <li
            key={f.k}
            className="grid grid-cols-[110px_1fr] gap-3 px-5 md:px-6 py-3"
            style={{ borderBottom: i < facts.length - 1 ? "1px solid #E2E8F0" : "none" }}
          >
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "11px",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "var(--color-muted-foreground)",
                fontWeight: 500,
              }}
            >
              {f.k}
            </span>
            <span
              style={{
                fontFamily: "var(--font-sans)",
                fontSize: "13.5px",
                color: "#1E2A3A",
                fontWeight: 500,
              }}
            >
              {f.v}
            </span>
          </li>
        ))}
      </ul>
      <div
        className="px-5 md:px-6 py-3"
        style={{ borderTop: "1px solid #E2E8F0", backgroundColor: "#F1F5F9" }}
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
          Written to be emailed as a single link
        </span>
      </div>
    </div>
  );
}

function Body() {
  return (
    <section style={{ backgroundColor: "#FFFFFF" }}>
      <div
        className="max-w-[720px] mx-auto px-4 md:px-8 pb-16 md:pb-24"
        style={{
          fontFamily: "var(--font-sans)",
          fontSize: "18px",
          lineHeight: 1.75,
          color: "#2a2a28",
        }}
      >
        <Prose>
          <p>
            A leasing meeting can start with a perfectly good report on ad
            spend, clicks and inquiries. Then an owner asks how many of those
            renters signed. To answer that, someone has to match the inquiries
            to the leases.
          </p>

          <Heading>What we wanted on Monday morning</Heading>

          <p>
            One of us ran a lease-up by hand. On Monday mornings, the question
            was where to spend the week’s time and money. If inquiries were up
            but tours were down, should we talk to the agency about the campaign
            or check how quickly we followed up?
          </p>
          <p>
            The agency had the campaign numbers. The leasing office had the
            tour calendar and the signed leases. We wanted to put those records
            side by side so both teams could work through the same question.
          </p>

          <Heading>What we built</Heading>

          <p>
            LeaseStack tracks spend from your connected ad accounts and
            matches signed leases with earlier inquiries. When a match turns
            up, you can follow it back to the renter’s first recorded source.
            Your agency keeps running the campaigns.
          </p>

          <Heading>Five principles we work by</Heading>

          <p>
            <strong>Start with an operator’s question.</strong> If we can’t
            explain how a feature helps someone decide what to do on Monday,
            we need to think harder about it.
          </p>
          <p>
            <strong>Follow the inquiry through to signing.</strong> A click
            tells us someone was interested. A lease tells us they chose the
            property. We want to see where renters stopped along the way.
          </p>
          <p>
            <strong>Give the team a next step.</strong> The Monday briefing
            names three actions to consider. A drop in tour bookings, for
            example, is a reason to review unanswered inquiries.
          </p>
          <p>
            <strong>Write for the people in the meeting.</strong> An owner
            should be able to read the weekly report and understand which
            channels brought in renters who signed.
          </p>
          <p>
            <strong>Leave decisions with the team.</strong> Leasing agents
            know the conversations behind the numbers. Your team and agency
            decide what to change together.
          </p>

          <Heading>How we are building it</Heading>

          <p>
            We built LeaseStack alongside SG Real Estate at Telegraph Commons,
            a student housing property in Berkeley. There, the team can trace
            a signed lease back to a website chat, a form or an application.
          </p>
          <p>
            If you’re running a lease-up, bring us the question your owners
            asked at the last meeting. We’ll look at it together using your
            property’s data.
          </p>
          <p
            style={{
              marginTop: "36px",
              fontFamily: "var(--font-mono)",
              fontSize: "12px",
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "var(--color-muted-foreground)",
              fontWeight: 500,
            }}
          >
            The {BRAND_NAME} team
          </p>
        </Prose>
      </div>
    </section>
  );
}

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <h2
      className="mt-12 mb-2"
      style={{
        color: "#1E2A3A",
        fontFamily: "var(--font-display)",
        fontSize: "clamp(24px, 2.4vw, 30px)",
        fontWeight: 500,
        lineHeight: 1.25,
        letterSpacing: "-0.003em",
      }}
    >
      {children}
    </h2>
  );
}

function Prose({ children }: { children: React.ReactNode }) {
  return <div className="space-y-5">{children}</div>;
}

function Close() {
  return (
    <section
      style={{
        backgroundColor: "#F1F5F9",
        borderTop: "1px solid #E2E8F0",
      }}
    >
      <div className="max-w-[820px] mx-auto px-4 md:px-8 py-20 md:py-24 text-center">
        <h2
          className="mx-auto max-w-[620px]"
          style={{
            color: "#1E2A3A",
            fontFamily: "var(--font-display)",
            fontSize: "clamp(28px, 3.6vw, 44px)",
            fontWeight: 500,
            lineHeight: 1.15,
            letterSpacing: "-0.005em",
          }}
        >
          We are building this with operators, in public.
        </h2>
        <p
          className="mx-auto mt-5 max-w-[520px]"
          style={{
            color: "#64748B",
            fontFamily: "var(--font-sans)",
            fontSize: "17px",
            lineHeight: 1.6,
          }}
        >
          The pilot is free, no card. We connect to your marketing, show you
          your own numbers in a real dashboard, and write you one
          operator-to-operator recommendation. If it lands, we keep going.
          If it does not, you close the tab and keep what you saw.
        </p>
        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link href="/book-demo" className="btn-primary">
                Book a demo
              </Link>
          <Link href="/demo" className="btn-secondary">
            See it on a live property
          </Link>
        </div>
      </div>
    </section>
  );
}
