"use client";

import React, { useRef } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { MARKETING } from "@/lib/copy/marketing";
import { SectionShell } from "./section-shell";

// ---------------------------------------------------------------------------
// LaunchSteps: the rollout section (funnel clarity, 2026-12-11). Carries the
// real PMS-sync numbers from Telegraph Commons next to the four-step plan,
// so the 14-day promise and its proof read as one beat. Steps describe what
// we connect and track; LeaseStack does not run ads or make creative.
// A connecting hairline draws left to right and each column fades up as the
// line reaches it. Reduced-motion renders everything in place.
// ---------------------------------------------------------------------------

const INK = "#161616";
const MUTED = "#6f6f6f";
const ACCENT = "#0f62fe";

export function LaunchSteps() {
  const { rollout } = MARKETING.home;
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -12% 0px" });
  const reduce = useReducedMotion();
  const on = reduce ? true : inView;

  return (
    <SectionShell bg="#FFFFFF">
      <div className="py-16 md:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-8 lg:gap-16 items-end">
          <div className="max-w-[640px]">
            <h2
              style={{
                textWrap: "balance",
                color: INK,
                fontFamily: "var(--font-sans)",
                fontSize: "clamp(28px, 3.4vw, 40px)",
                fontWeight: 500,
                lineHeight: 1.1,
                letterSpacing: "-0.025em",
              }}
            >
              {rollout.headline}
            </h2>
            <p
              className="mt-4"
              style={{
                color: "#525252",
                fontFamily: "var(--font-sans)",
                fontSize: "17px",
                lineHeight: 1.6,
              }}
            >
              {rollout.body}
            </p>
          </div>
          <dl className="grid grid-cols-3 gap-x-6 md:gap-x-10">
            {rollout.stats.map((stat) => (
              <div key={stat.label} className="flex flex-col-reverse">
                <dt
                  className="mt-1.5"
                  style={{ color: MUTED, fontFamily: "var(--font-sans)", fontSize: 13, lineHeight: 1.35 }}
                >
                  {stat.label}
                </dt>
                <dd
                  style={{
                    color: INK,
                    fontFamily: "var(--font-sans)",
                    fontSize: "clamp(26px, 3.2vw, 44px)",
                    fontWeight: 600,
                    letterSpacing: "-0.035em",
                    lineHeight: 1,
                    fontVariantNumeric: "tabular-nums",
                    whiteSpace: "nowrap",
                  }}
                >
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div ref={ref} className="relative mt-12 md:mt-14">
          {/* Drawing connector line (desktop). */}
          <div
            className="hidden lg:block absolute"
            style={{ top: 5, left: 0, right: 0, height: 2 }}
            aria-hidden
          >
            <div
              className="absolute inset-0"
              style={{ backgroundColor: "#e0e0e0" }}
            />
            <motion.div
              className="absolute inset-y-0 left-0 right-0"
              style={{ backgroundColor: ACCENT, transformOrigin: "left center" }}
              initial={false}
              animate={{ scaleX: on ? 1 : 0 }}
              transition={
                reduce ? { duration: 0 } : { duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }
              }
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-4">
            {rollout.steps.map((step, i) => (
              <motion.div
                key={step.title}
                initial={false}
                animate={{ opacity: on ? 1 : 0, y: on ? 0 : reduce ? 0 : 14 }}
                transition={
                  reduce
                    ? { duration: 0 }
                    : { duration: 0.5, delay: 0.15 + i * 0.26, ease: [0.2, 0.7, 0.2, 1] }
                }
                className={
                  i === 0
                    ? "lg:pr-10"
                    : "mt-10 pt-10 lg:mt-0 lg:pt-0 lg:pl-10 border-t lg:border-t-0 lg:border-l border-[#e0e0e0]"
                }
              >
                <span
                  aria-hidden
                  className="hidden lg:block"
                  // The connector line sits at top:5 height:2 (center y=6). A
                  // 12px dot at marginTop:0 has center y=6 too, so it lands
                  // exactly ON the line (punch-list item 4).
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: "50%",
                    backgroundColor: "#FFFFFF",
                    border: `2px solid ${ACCENT}`,
                    marginBottom: 20,
                    marginTop: 0,
                  }}
                />
                <p
                  style={{
                    color: ACCENT,
                    fontFamily: "var(--font-sans)",
                    fontSize: "13px",
                    fontWeight: 600,
                    letterSpacing: "-0.005em",
                  }}
                >
                  {step.marker}
                </p>
                <p
                  className="mt-3"
                  style={{
                    color: INK,
                    fontFamily: "var(--font-sans)",
                    fontSize: "19px",
                    fontWeight: 500,
                    letterSpacing: "-0.015em",
                    lineHeight: 1.25,
                  }}
                >
                  {step.title}
                </p>
                <p
                  className="mt-2.5"
                  style={{
                    color: MUTED,
                    fontFamily: "var(--font-sans)",
                    fontSize: "15px",
                    lineHeight: 1.6,
                    maxWidth: "320px",
                  }}
                >
                  {step.body}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </SectionShell>
  );
}
