import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MARKETING } from "@/lib/copy/marketing";
import { Mark } from "./mark";

// ---------------------------------------------------------------------------
// Proof: the closing band (funnel clarity, 2026-12-11). A price anchor strip
// so nobody leaves assuming an unpriced contract, then the same single
// primary action as the header and hero: the free audit. The only other
// link is the quiet route to the /start chooser.
// ---------------------------------------------------------------------------

export function Proof() {
  const { final, priceAnchor } = MARKETING.home;

  return (
    <section style={{ backgroundColor: "#f4f4f4", color: "#161616" }}>
      <Link
        href={priceAnchor.href}
        className="group block transition-colors hover:bg-[#fafafa]"
        style={{
          backgroundColor: "#FFFFFF",
          borderTop: "1px solid #e0e0e0",
          borderBottom: "1px solid #e0e0e0",
        }}
      >
        <span
          className="max-w-[1240px] mx-auto px-4 md:px-8 py-4 flex flex-col md:flex-row md:items-center md:justify-center gap-x-6 gap-y-1.5"
          style={{ fontFamily: "var(--font-sans)", fontSize: 15, color: "#525252" }}
        >
          <span style={{ color: "#161616", fontWeight: 600 }}>{priceAnchor.text}</span>
          {priceAnchor.terms.map((term) => (
            <span key={term}>{term}</span>
          ))}
          <span
            className="inline-flex items-center gap-1.5"
            style={{ color: "#0f62fe", fontWeight: 500 }}
          >
            {priceAnchor.linkLabel}
            <ArrowRight
              size={15}
              strokeWidth={2}
              className="transition-transform group-hover:translate-x-0.5"
              aria-hidden
            />
          </span>
        </span>
        <span
          className="block max-w-[1240px] mx-auto px-4 md:px-8 pb-4 md:text-center"
          style={{ fontFamily: "var(--font-sans)", fontSize: 14, lineHeight: 1.5, color: "#525252" }}
        >
          {priceAnchor.trial}
        </span>
      </Link>

      <div className="max-w-[820px] mx-auto px-4 md:px-8 py-16 md:py-24 text-center">
        <h2
          style={{
            color: "#161616",
            fontFamily: "var(--font-sans)",
            fontSize: "clamp(34px, 5vw, 60px)",
            fontWeight: 600,
            lineHeight: 1.04,
            letterSpacing: "-0.03em",
            textWrap: "balance",
          }}
        >
          Start with the <Mark>free audit.</Mark>
        </h2>
        <p
          className="mt-5 mx-auto max-w-[560px]"
          style={{
            color: "#525252",
            fontFamily: "var(--font-sans)",
            fontSize: "17px",
            lineHeight: 1.55,
          }}
        >
          {final.body}
        </p>

        <div className="mt-8 flex flex-col items-stretch sm:items-center">
          <Link
            href={final.primaryHref}
            className="btn-primary"
            style={{ minHeight: 50, padding: "13px 28px", fontSize: 16 }}
          >
            {final.primaryCta}
            <ArrowRight size={16} strokeWidth={2} className="ml-2" aria-hidden />
          </Link>
          <p className="mt-4" style={{ fontFamily: "var(--font-sans)", fontSize: 14 }}>
            <Link
              href={final.secondaryHref}
              className="underline underline-offset-4 decoration-[#c6c6c6] hover:decoration-[#0f62fe]"
              style={{ color: "#161616" }}
            >
              {final.secondaryCta}
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
