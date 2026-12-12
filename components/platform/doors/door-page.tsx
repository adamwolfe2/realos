import { ArrowRight, Plus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Reveal } from "../reveal";

type DoorProps = {
  headline: ReactNode;
  description: string;
  action: ReactNode;
  price: string;
  /** Small print under the button, e.g. when the trial clock starts. */
  priceNote?: string;
  artifact: ReactNode;
  steps: [string, string][];
  proof?: ReactNode;
  questions: [string, string][];
  related: [string, string, string][];
};

const width = "mx-auto max-w-[1440px] px-4 md:px-10";

export function DoorPage(props: DoorProps) {
  return (
    <div className="bg-background text-foreground">
      <header
        className={`${width} grid items-center gap-8 py-10 md:py-16 lg:grid-cols-2 lg:gap-14`}
      >
        <div>
          <h1 className="text-balance text-[clamp(38px,5vw,68px)] font-[550] leading-[1.04] tracking-[-0.035em]">
            {props.headline}
          </h1>
          <p className="mt-5 max-w-xl text-pretty leading-relaxed text-[var(--gray-70)] md:text-lg">
            {props.description}
          </p>
          <p className="mt-5 text-balance text-sm font-medium md:text-base">{props.price}</p>
          <div className="mt-4 grid sm:flex">{props.action}</div>
          {props.priceNote ? (
            <p className="mt-3 max-w-xl text-pretty text-sm leading-relaxed text-[var(--gray-70)]">
              {props.priceNote}
            </p>
          ) : null}
        </div>
        <Reveal className="min-w-0">{props.artifact}</Reveal>
      </header>
      {props.proof}
      <section
        className="border-y border-border bg-secondary"
        aria-label="How it works"
      >
        <ol
          className={`${width} grid gap-6 py-9 md:grid-cols-3 md:gap-10 md:py-12`}
        >
          {props.steps.map(([title, detail], index) => (
            <li key={title}>
              <h2 className="flex gap-3 text-xl font-medium tracking-tight">
                <span className="font-mono text-primary" aria-hidden>
                  0{index + 1}
                </span>
                {title}
              </h2>
              <p className="mt-2 text-pretty text-[15px] leading-relaxed text-[var(--gray-70)]">
                {detail}
              </p>
            </li>
          ))}
        </ol>
      </section>
      <Questions items={props.questions} action={props.action} />
      <nav
        aria-label="Explore LeaseStack"
        className="border-t border-border bg-accent"
      >
        <div
          className={`${width} grid divide-y divide-border md:grid-cols-2 md:divide-x md:divide-y-0`}
        >
          {props.related.map(([href, title, detail]) => (
            <Link
              key={href}
              href={href}
              className="group py-7 first:md:pr-10 last:md:pl-10 md:py-10"
            >
              <span className="flex items-center justify-between gap-4 text-balance text-xl font-medium tracking-tight text-primary-dark group-hover:underline md:text-2xl">
                {title}
                <ArrowRight className="shrink-0" aria-hidden />
              </span>
              <p className="mt-2 text-pretty text-sm leading-relaxed">
                {detail}
              </p>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}

function Questions({
  items,
  action,
}: {
  items: DoorProps["questions"];
  action: ReactNode;
}) {
  return (
    <section
      className={`${width} grid gap-6 py-10 md:grid-cols-3 md:gap-10 md:py-16`}
    >
      <div>
        <h2 className="text-3xl font-medium tracking-tight md:text-4xl">
          Common questions
        </h2>
        <div className="mt-6 hidden md:block">{action}</div>
      </div>
      <div className="divide-y divide-border border-y border-border md:col-span-2">
        {items.map(([question, answer]) => (
          <details key={question} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-medium md:text-lg [&::-webkit-details-marker]:hidden">
              {question}
              <Plus
                className="size-5 shrink-0 text-primary group-open:rotate-45"
                aria-hidden
              />
            </summary>
            <p className="max-w-[68ch] pb-5 leading-relaxed text-[var(--gray-70)]">
              {answer}
            </p>
          </details>
        ))}
      </div>
      <div className="grid md:hidden">{action}</div>
    </section>
  );
}
