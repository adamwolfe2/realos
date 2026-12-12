import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { BRAND_NAME } from "@/lib/brand";
import { MARKETING } from "@/lib/copy/marketing";
import { getBookDemoHref } from "@/lib/marketing/book-demo";
import { SectionShell } from "@/components/home/section-shell";
import {
  NEEDS,
  ROLES,
  SIZES,
  parseAnswer,
  recommend,
  type Answers,
  type Need,
} from "./recommend";

// ---------------------------------------------------------------------------
// /start: the three-question chooser (funnel clarity, 2026-12-11).
//
// A server component with no client JavaScript of its own. Every answer is a
// link that puts the choice in the query string; the server reads the three
// answers and renders one recommended door plus the path after it. The page
// works with scripts off, and a result can be shared as a URL.
// ---------------------------------------------------------------------------

export const metadata: Metadata = {
  title: `Where to start | ${BRAND_NAME}`,
  description:
    "Three questions. Find out whether to start with the free property audit, the after-hours leasing chatbot, or owner outreach.",
  alternates: { canonical: "/start" },
};

const INK = "#161616";
const BODY = "#525252";
const MUTED = "#6f6f6f";
const HAIR = "#e0e0e0";
const BLUE = "#0f62fe";

type Option<T extends string> = { value: T; label: string };

const QUESTIONS = {
  need: {
    title: "What do you need most right now?",
    options: [
      { value: "proof", label: "To know which marketing produces signed leases" },
      { value: "leads", label: "To stop losing renters who visit after hours" },
      { value: "owners", label: "More owners and buildings to manage" },
    ] satisfies Option<(typeof NEEDS)[number]>[],
  },
  role: {
    title: "Whose buildings do you fill?",
    options: [
      { value: "own", label: "My own" },
      { value: "manage", label: "Other owners'" },
      { value: "both", label: "Both" },
    ] satisfies Option<(typeof ROLES)[number]>[],
  },
  size: {
    title: "How many properties do you market?",
    options: [
      { value: "one", label: "One" },
      { value: "few", label: "Two to four" },
      { value: "many", label: "Five or more" },
    ] satisfies Option<(typeof SIZES)[number]>[],
  },
} as const;

// One shape for all three doors so the result panel renders them the same way.
type DoorView = {
  name: string;
  what: string;
  listLabel: string;
  list: readonly string[];
  price: string;
  priceUnit: string;
  priceNote: string;
  cta: string;
  href: string;
  then: string;
};

function doorView(id: Need): DoorView {
  if (id === "owners") {
    const o = MARKETING.doors.owners;
    return {
      name: o.name,
      what: o.what,
      listLabel: "What you get",
      list: o.includes,
      price: o.price,
      priceUnit: o.priceUnit,
      priceNote: o.priceNote,
      cta: o.cta,
      href: o.href,
      then: "LinkedIn outreach to property owners already in your network.",
    };
  }
  const d = MARKETING.doors.items.find((item) => item.id === id);
  if (!d) throw new Error(`Unknown door: ${id}`);
  return {
    name: d.name,
    what: d.what,
    listLabel: "Your first 14 days",
    list: d.fourteenDays,
    price: d.price,
    priceUnit: d.priceUnit,
    priceNote: d.priceNote,
    cta: d.cta,
    href: d.href,
    then:
      id === "proof"
        ? "See which leads became leases, and send owners a Monday report."
        : "A chatbot and pop-up capture the renters who visit your site after hours.",
  };
}

function hrefWith(answers: Answers, key: keyof Answers, value: string): string {
  const next = { ...answers, [key]: value };
  const qs = new URLSearchParams();
  for (const k of ["need", "role", "size"] as const) {
    const v = next[k];
    if (v) qs.set(k, v);
  }
  return `/start?${qs.toString()}`;
}

export default async function StartPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const answers: Answers = {
    need: parseAnswer(sp.need, NEEDS),
    role: parseAnswer(sp.role, ROLES),
    size: parseAnswer(sp.size, SIZES),
  };
  const rec = recommend(answers);
  const answered = [answers.need, answers.role, answers.size].filter(Boolean).length;

  return (
    <div style={{ backgroundColor: "#FFFFFF", color: INK }}>
      <SectionShell bg="#FFFFFF">
        <div className="pt-10 md:pt-14 pb-16 md:pb-24">
          <div className="max-w-[760px]">
            <h1
              style={{
                color: INK,
                fontFamily: "var(--font-display)",
                fontSize: "clamp(32px, 4.4vw, 56px)",
                fontWeight: 550,
                lineHeight: 1.05,
                letterSpacing: "-0.035em",
              }}
            >
              Where should you start?
            </h1>
            <p
              className="mt-4"
              style={{ color: BODY, fontFamily: "var(--font-sans)", fontSize: 18, lineHeight: 1.55 }}
            >
              Three questions. You get one place to start, what it costs, and what comes after it.
            </p>
          </div>

          <div className="mt-8 md:mt-10 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-6 lg:gap-10 items-start">
            <div className="flex flex-col gap-6">
              <Question
                step={1}
                title={QUESTIONS.need.title}
                options={QUESTIONS.need.options}
                selected={answers.need}
                hrefFor={(v) => hrefWith(answers, "need", v)}
              />
              <Question
                step={2}
                compact
                title={QUESTIONS.role.title}
                options={QUESTIONS.role.options}
                selected={answers.role}
                hrefFor={(v) => hrefWith(answers, "role", v)}
              />
              <Question
                step={3}
                compact
                title={QUESTIONS.size.title}
                options={QUESTIONS.size.options}
                selected={answers.size}
                hrefFor={(v) => hrefWith(answers, "size", v)}
              />
              {answered > 0 ? (
                <p style={{ fontFamily: "var(--font-sans)", fontSize: 14 }}>
                  <Link
                    href="/start"
                    scroll={false}
                    className="underline underline-offset-4 decoration-[#c6c6c6] hover:decoration-[#0f62fe]"
                    style={{ color: BODY }}
                  >
                    Clear answers
                  </Link>
                </p>
              ) : null}
            </div>

            <div className="lg:sticky lg:top-24" id="result" aria-live="polite">
              {rec ? (
                <Result
                  path={rec.path}
                  redirected={rec.redirected}
                  demo={rec.entry === "demo" && rec.path[0] !== "owners"}
                  answered={answered}
                />
              ) : (
                <EmptyResult />
              )}
            </div>
          </div>
        </div>
      </SectionShell>
    </div>
  );
}

function Question<T extends string>({
  step,
  title,
  options,
  selected,
  hrefFor,
  compact = false,
}: {
  step: number;
  /** Short answers sit three across instead of stacked. */
  compact?: boolean;
  title: string;
  options: readonly Option<T>[];
  selected: T | undefined;
  hrefFor: (value: T) => string;
}) {
  return (
    <section aria-label={title}>
      <h2
        className="flex items-baseline gap-3"
        style={{
          color: INK,
          fontFamily: "var(--font-sans)",
          fontSize: "clamp(19px, 1.9vw, 23px)",
          fontWeight: 600,
          letterSpacing: "-0.015em",
          lineHeight: 1.25,
        }}
      >
        <span
          style={{
            color: MUTED,
            fontSize: 14,
            fontWeight: 500,
            fontVariantNumeric: "tabular-nums",
            whiteSpace: "nowrap",
          }}
        >
          {step} of 3
        </span>
        {title}
      </h2>
      <div className={compact ? "mt-3 grid grid-cols-3 gap-2" : "mt-3 flex flex-col gap-2"}>
        {options.map((option) => {
          const on = option.value === selected;
          return (
            <Link
              key={option.value}
              href={hrefFor(option.value)}
              scroll={false}
              replace
              rel="nofollow"
              aria-current={on ? "true" : undefined}
              className={`flex items-center justify-between gap-2 px-3.5 md:px-4 py-3 transition-colors ${
                on ? "" : "hover:border-[#8d8d8d] hover:bg-[#fafafa]"
              }`}
              style={{
                backgroundColor: on ? "#edf5ff" : "#FFFFFF",
                border: `1px solid ${on ? BLUE : "#c6c6c6"}`,
                boxShadow: on ? `inset 0 0 0 1px ${BLUE}` : "none",
                borderRadius: 2,
                color: INK,
                fontFamily: "var(--font-sans)",
                fontSize: 16,
                fontWeight: on ? 600 : 500,
                lineHeight: 1.35,
                minHeight: 52,
              }}
            >
              {option.label}
              <span
                className={`items-center justify-center flex-shrink-0 ${
                  compact && !on ? "hidden sm:inline-flex" : "inline-flex"
                }`}
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: "50%",
                  backgroundColor: on ? BLUE : "#FFFFFF",
                  border: `1.5px solid ${on ? BLUE : "#8d8d8d"}`,
                }}
                aria-hidden
              >
                {on ? <Check size={13} strokeWidth={3} color="#FFFFFF" /> : null}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function EmptyResult() {
  const audit = doorView("proof");
  return (
    <div
      className="p-5 md:p-7"
      style={{ backgroundColor: "#f4f4f4", border: `1px solid ${HAIR}`, borderRadius: 2 }}
    >
      <p style={{ color: INK, fontFamily: "var(--font-sans)", fontSize: 20, fontWeight: 600, letterSpacing: "-0.015em" }}>
        Your starting point shows up here.
      </p>
      <p
        className="mt-2"
        style={{ color: BODY, fontFamily: "var(--font-sans)", fontSize: 16, lineHeight: 1.55 }}
      >
        Answer the first question and you get a recommendation. Or go straight
        to the free audit: eight questions about one property, no card, no
        call.
      </p>
      <Link href={audit.href} className="btn-secondary mt-5" style={{ minHeight: 46 }}>
        Skip the questions, run the free audit
        <ArrowRight size={15} strokeWidth={2} className="ml-2" aria-hidden />
      </Link>
    </div>
  );
}

function Result({
  path,
  redirected,
  demo,
  answered,
}: {
  path: Need[];
  redirected: boolean;
  demo: boolean;
  answered: number;
}) {
  const first = doorView(path[0]);
  const rest = path.slice(1);

  return (
    <div style={{ backgroundColor: "#FFFFFF", border: `1px solid ${BLUE}`, borderRadius: 2 }}>
      <div className="p-5 md:p-7">
        <p style={{ color: "#0f43b8", fontFamily: "var(--font-sans)", fontSize: 14, fontWeight: 600 }}>
          Start here
          {answered < 3 ? (
            <span style={{ color: MUTED, fontWeight: 400 }}>
              {" "}
              · {3 - answered} more {3 - answered === 1 ? "answer" : "answers"} to sharpen it
            </span>
          ) : null}
        </p>
        <h2
          className="mt-1.5"
          style={{
            color: INK,
            fontFamily: "var(--font-sans)",
            fontSize: "clamp(28px, 3vw, 38px)",
            fontWeight: 600,
            letterSpacing: "-0.03em",
            lineHeight: 1.08,
          }}
        >
          {first.name}
        </h2>

        {redirected ? (
          <p
            className="mt-3 px-3.5 py-3"
            style={{
              backgroundColor: "#edf5ff",
              border: "1px solid #c9deff",
              borderRadius: 2,
              color: INK,
              fontFamily: "var(--font-sans)",
              fontSize: 15,
              lineHeight: 1.5,
            }}
          >
            {MARKETING.doors.owners.name} is built for management companies that take on other
            owners&rsquo; buildings. For buildings you own, the free audit is the better first step.
          </p>
        ) : null}

        <p
          className="mt-3"
          style={{ color: BODY, fontFamily: "var(--font-sans)", fontSize: 16, lineHeight: 1.55 }}
        >
          {first.what}
        </p>

        <p
          className="mt-5"
          style={{ color: INK, fontFamily: "var(--font-sans)", fontSize: 14, fontWeight: 600 }}
        >
          {first.listLabel}
        </p>
        <ul className="mt-2 flex flex-col gap-2">
          {first.list.map((line) => (
            <li
              key={line}
              className="flex items-start gap-2.5"
              style={{ color: INK, fontFamily: "var(--font-sans)", fontSize: 15, lineHeight: 1.45 }}
            >
              <Check
                size={16}
                strokeWidth={2.2}
                className="mt-[3px] flex-shrink-0"
                style={{ color: BLUE }}
                aria-hidden
              />
              {line}
            </li>
          ))}
        </ul>

        <div className="mt-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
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
                {first.price}
              </span>
              <span style={{ color: BODY, fontSize: 15 }}>{first.priceUnit}</span>
            </p>
            <p className="mt-1.5" style={{ color: MUTED, fontFamily: "var(--font-sans)", fontSize: 14 }}>
              {first.priceNote}
            </p>
          </div>
          <Link
            href={first.href}
            className="btn-primary"
            style={{ minHeight: 48, padding: "12px 22px", fontSize: 15, whiteSpace: "nowrap" }}
          >
            {first.cta}
            <ArrowRight size={15} strokeWidth={2} className="ml-2" aria-hidden />
          </Link>
        </div>

        {demo ? (
          <p
            className="mt-5 pt-4"
            style={{
              borderTop: `1px solid ${HAIR}`,
              color: BODY,
              fontFamily: "var(--font-sans)",
              fontSize: 15,
              lineHeight: 1.5,
            }}
          >
            With several properties, each one after the first costs less.{" "}
            <Link
              href="/pricing"
              className="underline underline-offset-4"
              style={{ color: BLUE, fontWeight: 500 }}
            >
              The pricing page shows your total
            </Link>
            , or{" "}
            <Link
              href={getBookDemoHref()}
              className="underline underline-offset-4"
              style={{ color: BLUE, fontWeight: 500 }}
            >
              book a demo
            </Link>{" "}
            to walk through your portfolio.
          </p>
        ) : null}
      </div>

      {rest.length > 0 ? (
        <ol style={{ borderTop: `1px solid ${HAIR}`, backgroundColor: "#fafafa" }}>
          {rest.map((id, i) => {
            const door = doorView(id);
            return (
              <li key={id} style={i > 0 ? { borderTop: `1px solid ${HAIR}` } : undefined}>
                <Link
                  href={door.href}
                  className="group flex items-center justify-between gap-4 px-5 py-3.5 md:px-7 transition-colors hover:bg-[#f4f7ff]"
                >
                  <span style={{ fontFamily: "var(--font-sans)", fontSize: 15, color: BODY, lineHeight: 1.45 }}>
                    <span style={{ color: INK, fontWeight: 600 }}>
                      {i === 0 ? "Then" : "Later"}: {door.name}.
                    </span>{" "}
                    {door.then}{" "}
                    <span style={{ color: MUTED }}>
                      {door.price === "Free" ? "Free audit." : `${door.price} ${door.priceUnit}.`}
                    </span>
                  </span>
                  <ArrowRight
                    size={15}
                    strokeWidth={2}
                    className="flex-shrink-0 transition-transform group-hover:translate-x-0.5"
                    style={{ color: BLUE }}
                    aria-hidden
                  />
                </Link>
              </li>
            );
          })}
        </ol>
      ) : null}
    </div>
  );
}
