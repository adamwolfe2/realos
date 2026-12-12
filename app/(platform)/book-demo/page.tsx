import type { Metadata } from "next";
import { BRAND_NAME } from "@/lib/brand";
import {
  DemoQualifyWizard,
  type DemoWizardVariant,
} from "@/components/marketing/demo-qualify-wizard";

// ---------------------------------------------------------------------------
// /book-demo — qualification-first demo booking.
//
// Every "Book a demo" CTA on the marketing site lands here (see
// lib/marketing/book-demo.ts). Three steps: contact info → feature
// interests → inline Cal.com booking on Norman's calendar. The intake
// row is written before the booking step, so the lead + their priorities
// are captured even if they bail on scheduling.
// ---------------------------------------------------------------------------

export const metadata: Metadata = {
  title: `Book a demo | ${BRAND_NAME}`,
  description:
    "Share your property website, choose what to see and pick a time for a 15-minute demo.",
  alternates: { canonical: "/book-demo" },
  robots: { index: true, follow: true },
};

// Only this exact value switches the page; anything else (missing, an
// array, an unknown string) gets the default demo.
function variantFrom(door: string | string[] | undefined): DemoWizardVariant {
  return door === "new-doors" ? "owners" : "default";
}

export default async function BookDemoPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const variant = variantFrom((await searchParams).door);
  const owners = variant === "owners";
  return (
    <div style={{ backgroundColor: "#FFFFFF", color: "#1E2A3A" }}>
      <section className="relative">
        <div className="mx-auto max-w-[720px] px-4 pb-20 pt-20 md:px-8 md:pt-24">
          {/* ls-rise entrance matches the other lead-magnet heroes — this
              was the only landing page with no entrance at all. */}
          <div className="mb-10 text-center">
            <p
              className="ls-rise mb-4 text-[11px] font-mono uppercase tracking-[0.18em]"
              style={{ color: "#0f62fe", fontFamily: "var(--font-mono)" }}
            >
              {owners ? "Book a call" : "Book a demo"}
            </p>
            <h1
              className="ls-rise"
              style={{
                animationDelay: "80ms",
                fontFamily: "var(--font-display)",
                fontSize: "clamp(32px, 4.6vw, 46px)",
                fontWeight: 550,
                lineHeight: 1.08,
                letterSpacing: "-0.03em",
              }}
            >
              {owners ? (
                <>
                  A 15-minute call to review your LinkedIn{" "}
                  <span className="ls-hl px-2">connection counts.</span>
                </>
              ) : (
                <>
                  A 15-minute demo, built around{" "}
                  <span className="ls-hl px-2">your property.</span>
                </>
              )}
            </h1>
            <p
              className="ls-rise mx-auto mt-4 max-w-[46ch] text-[15px] leading-relaxed"
              style={{ animationDelay: "160ms", color: "#525252" }}
            >
              {owners
                ? "For management companies. Share your company website, then pick a time. Bring your LinkedIn connections export (Connections.csv) to the call. We look at how many connections fall in each group before you pay anything."
                : "Share your property website and choose what to see. Then pick a time that works for you."}
            </p>
          </div>
          <div className="ls-rise" style={{ animationDelay: "220ms" }}>
            <DemoQualifyWizard variant={variant} />
          </div>
        </div>
      </section>
    </div>
  );
}
