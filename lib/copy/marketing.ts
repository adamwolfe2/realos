// ---------------------------------------------------------------------------
// Single source of truth for platform marketing copy.
//
// Voice: operator-credible, direct, quietly confident. Outcome-first.
// Specific over general. Operator-to-operator. No buzzwords. No em dashes.
// No named competitors. Never claim to replace property managers or leasing
// staff. LeaseStack does NOT manage or produce creative — it tracks ad
// performance.
// ---------------------------------------------------------------------------

import { SG_CASE_STUDY } from "@/lib/case-study/sg-real-estate";

// One name and one sentence for the trial, used on /, /get-leads, /pricing
// and /leads. The clock is set in lib/billing/go-live-trial.ts and
// lib/billing/trial-status.ts (computeGoLiveTrialEnd): 14 days from go-live
// (first chatbot conversation or first AppFolio sync), capped at 30 days
// after sign-up. Change this only if that code changes.
export const TRIAL_NAME = "14-day free trial";
export const TRIAL_TERMS =
  "The 14-day free trial starts when your property goes live (its first chatbot conversation or first AppFolio sync), not when you sign up. It ends no later than 30 days after sign-up. No card to start.";

export const MARKETING = {
  brand: {
    tagline: "See which ad produced the signed lease.",
  },
  home: {
    // Norman brief v2 (2026-06-01) — repositioning pass.
    // Eyebrow: "Leasing intelligence" → "Data intelligence" (SD2).
    // Headline: dropped "Replace your marketing stack" (G5 — passive
    //   displacement is a byproduct, not the message).
    // Sub-header: dropped feature list, leading with centralization +
    //   month-to-month flexibility instead (H3).
    // Primary CTA: "Start a free pilot" → "Request pilot" (G1).
    // Carbon wave 2 (2026-07-10): canonical CTA pair across the buying
    // spine: "Request pilot" -> /sign-up (one destination; sign-up
    // flows into onboarding + trial) and "Book a demo" -> Cal.com via
    // getBookDemoHref() / BookDemoLink.
    hero: {
      // Funnel clarity pass (2026-12-11): the H1 says what the product does
      // in plain words; the subhead says for whom and how. The one primary
      // CTA is the free audit; the doors sit directly under it.
      headline: "See which marketing produces",
      highlight: "signed leases.",
      subhead:
        "For apartment and student-housing operators. LeaseStack connects your PMS, website, and ad accounts, then shows which leads became signed leases and where they came from. A chatbot on your site catches the renters who visit after hours.",
      primaryCta: "Get a free property audit",
      primaryHref: "/audit",
      primaryNote: "Eight questions about one property. No card, no call.",
      chooserCta: "Not sure? Answer three questions",
      chooserHref: "/start",
    },
    // Real customer proof. The three figures and their wording come from the
    // live case study (lib/case-study/sg-real-estate.ts, sinceLaunch); the
    // components read the numbers from that file, never from here.
    proofBar: {
      lead: "Live at Telegraph Commons, Berkeley (SG Real Estate)",
      linkLabel: "Read the case study",
    },
    // Rollout section. The resident and lease counts are Telegraph Commons
    // only, read from the case-study source so / and /case-study can never
    // disagree. (PRODUCT.md's "3,007 residents" is SG Real Estate's whole
    // AppFolio account, not this building, so it is not used here.) "14
    // days" is the intake-to-live figure from PRODUCT.md.
    rollout: {
      headline: "Live on your property in 14 days.",
      body: `The same four steps we ran at ${SG_CASE_STUDY.property} in Berkeley, where the AppFolio sync tracks ${SG_CASE_STUDY.sinceLaunch.residentsSynced} residents and ${SG_CASE_STUDY.sinceLaunch.leasesSynced} leases.`,
      stats: [
        { value: String(SG_CASE_STUDY.sinceLaunch.residentsSynced), label: "residents synced" },
        { value: String(SG_CASE_STUDY.sinceLaunch.leasesSynced), label: "leases synced" },
        { value: "14 days", label: "intake call to live" },
      ],
      steps: [
        {
          marker: "Day 1",
          title: "Connect your PMS and ad accounts",
          body: "A 30-minute intake call, no card required. We connect your PMS, website, Google Ads, Meta, GA4, and Search Console, then lock the plan.",
        },
        {
          marker: "Days 2-13",
          title: "We wire tracking, chatbot, and reporting",
          body: "The after-hours chatbot and pop-up go on your site, and we verify that leads match to leases in your PMS. You sign off before anything goes live.",
        },
        {
          marker: "Day 14",
          title: "You're live",
          body: "The chatbot is answering and your ad accounts report into one dashboard. We track your ads. We do not run them or make creative.",
        },
        {
          marker: "Every week after",
          title: "Reports and terms",
          body: "Your owner report lands every Monday, leases traced to source. Month-to-month, cancel anytime, and you keep your site and every lead if you leave.",
        },
      ],
    },
    priceAnchor: {
      text: "From $499 per property / month",
      terms: ["Month-to-month", "Keep your site and leads if you leave"],
      trial: TRIAL_TERMS,
      linkLabel: "See pricing",
      href: "/pricing",
    },
    comparison: {
      eyebrow: "Why operators switch",
      headline: "Your current setup vs. one dashboard.",
      body:
        "Your leasing marketing (the website, the ads, the after-hours chatbot, your reviews) runs across five vendors and a spreadsheet today. LeaseStack ties all of it to one dashboard that shows which one actually produced a signed lease.",
      leftLabel: "Your current setup",
      rightLabel: "One dashboard with LeaseStack",
      rows: [
        {
          old: "Six vendors. Six invoices. A spreadsheet to tie it together.",
          new: "One dashboard tying ad spend to signed leases.",
        },
        {
          old: "Quarterly decks counting impressions, clicks, and reach.",
          new: "Weekly insights counting leads, tours, and signed leases.",
        },
        {
          old: "A chatbot that answers one question, then forgets you.",
          new: "An AI assistant trained on your property that books tours at 2am.",
        },
        {
          old: "Reputation buried across Google, Reddit, Yelp, and the open web.",
          new: "Every public mention in one feed, sentiment-classified, one-click reply.",
        },
      ],
    },
    liveExample: {
      eyebrow: "Live proof",
      headline: "Running on a real property right now.",
      body:
        "Click through the resident site and the operator dashboard. Both are live. Listings sync hourly. The chatbot answers from real unit data.",
      siteLabel: "Resident-facing site",
      siteHref: "/demo",
      siteCaption:
        "A live student-housing deployment on the client's domain. Fourteen days from intake to live.",
      portalLabel: "Operator dashboard",
      portalHref: "#product-tour",
      portalCaption:
        "The dashboard your team logs into. Real leads, real tours, real leases.",
    },
    faq: {
      headline: "What operators ask before they sign.",
      items: [
        {
          q: "What property management systems do you support?",
          a: "AppFolio connects directly today: units, pricing, availability, residents, and leases sync on their own. On any other PMS you can add properties and units by hand, and custom connectors are quoted per project. Connectors for Yardi, Buildium, and Entrata are planned and not live yet, so ask on the intake call before you count on one.",
        },
        {
          q: "Who owns the site if we part ways?",
          a: "You do. The domain stays yours throughout. On exit, we hand over a static export of the site plus your full lead history. No transition fee.",
        },
        {
          q: "Are you fair-housing compliant?",
          a: "The chatbot is instructed to follow a fair-housing rule on every answer: it is told not to say who a home is right or wrong for, and when someone asks whether a home suits them, to describe the home factually and say everyone is welcome to apply. Every conversation is saved so your team can review it. We do not write or run your ads, so ad copy stays with you or your agency.",
        },
        {
          q: "Do we own our data?",
          a: "Yes. Leads, conversations, and analytics are yours. Export to CSV from the dashboard at any time.",
        },
        {
          q: "How long from intake to live?",
          a: "Fourteen days. Day 1 intake call. Day 7 site preview. Day 14 we flip DNS, the chatbot goes live, and your ad accounts report into the dashboard.",
        },
        {
          q: "Can you work alongside our existing vendors?",
          a: "Yes. Your agency or in-house team keeps running your campaigns. LeaseStack connects to the ad accounts and shows which campaigns produced signed leases.",
        },
        {
          q: "Do you require a long contract?",
          a: "No. Month-to-month after launch.",
        },
        {
          q: "Does LeaseStack replace our leasing team?",
          a: "No. LeaseStack saves your team manual work for tasks that would otherwise fall off the table: reporting, channel reconciliation, after-hours lead capture. Your team gets back the hours.",
        },
      ],
    },
    final: {
      body:
        "Eight questions about one property. You get a Digital Performance Score and a ranked fix list, then you decide what happens next.",
      primaryCta: "Get a free property audit",
      primaryHref: "/audit",
      secondaryCta: "Not sure where to start? Answer three questions",
      secondaryHref: "/start",
    },
    // Operating Rhythm — back on the homepage per Norman brief (2026-05-28).
    weekly: {
      eyebrow: "Your week",
      headline: "What operating on LeaseStack platform actually feels like.",
      body:
        "No war rooms. No status meetings. A few purpose-built touchpoints that fit inside your existing workflow.",
      items: [
        {
          day: "Monday",
          time: "7:00 AM",
          title: "Weekly insights in your inbox.",
          body: "",
          outcome: "3 actions, every Monday",
        },
        {
          day: "Tuesday",
          time: "Rolling",
          title: "Every tour, one pipeline.",
          body: "",
          outcome: "100% of tours sourced",
        },
        {
          day: "Thursday",
          time: "By EOD",
          title: "Optimization push.",
          body: "Triggered by performance data and your input.",
          outcome: "48-hour turnaround",
        },
        {
          day: "Ongoing",
          time: "Overnight",
          title: "Chatbot works the nightshift.",
          body: "",
          outcome: "1 in 4 leads after hours",
        },
      ],
    },
  },

  // -------------------------------------------------------------------------
  // The doors (funnel clarity, 2026-12-11). One account, three ways in.
  //   proof  "See what works"          the DEFAULT first step (free audit),
  //                                    then the dashboard + Monday owner report
  //   leads  "Catch after-hours leads" chatbot + pop-up + scored inbox. It
  //                                    captures visitors the property already
  //                                    has; never sell it as new traffic.
  //   owners "Win new owners"          LinkedIn network reactivation for
  //                                    management companies. A smaller band,
  //                                    not an equal card: third-party managers
  //                                    are an anti-persona in the positioning
  //                                    doc and Adam decides its weight.
  // Single source for the homepage cards, the hero strip, the footer and
  // /start. Prices: Foundation $499 and Growth $899 from
  // lib/billing/catalog.ts; reactivation is $497/mo and starts with a call
  // (no checkout on LeaseStack yet).
  // -------------------------------------------------------------------------
  doors: {
    headline: "Start where it hurts.",
    body:
      "Pick the job you feel today. Each one is a real thing you can start on its own, and both run in the same account.",
    items: [
      {
        id: "proof",
        name: "See what works",
        job: "I can't tell which marketing produces signed leases.",
        what: "Start with a free audit of one property. Then one dashboard and a Monday owner report show which leads became leases, and where they came from.",
        fourteenDays: [
          "Today: your Digital Performance Score and a ranked fix list",
          "By day 14: your PMS, Google Ads, and Meta reporting into one dashboard",
          "Every Monday after: an owner report with leases traced to source",
        ],
        price: "Free",
        priceUnit: "property audit",
        priceNote: "Dashboard from $899 per property / month.",
        cta: "Get my free audit",
        href: "/audit",
        next: "leads",
        nextReason: "Capture the visitors the audit flags.",
      },
      {
        id: "leads",
        name: "Catch after-hours leads",
        job: "Renters visit my site at night and leave without a word.",
        what: "A leasing chatbot and pop-up on your property website, with every lead scored in one inbox. It captures the visitors you already have.",
        fourteenDays: [
          "A chatbot on your site that answers from your real units and books tours after hours",
          "A pop-up that captures visitors before they leave",
          "Every lead scored in one inbox, so your team calls the ready ones first",
        ],
        price: "$499",
        priceUnit: "per property / month",
        priceNote: "14 days free from go-live. No card.",
        cta: "Catch after-hours leads",
        href: "/get-leads",
        next: "proof",
        nextReason: "See which captured leads became leases.",
      },
    ],
    owners: {
      id: "owners",
      name: "Win new owners",
      question: "Run a management company?",
      line: "Win new owners from your own network",
      what: "LinkedIn network reactivation: your connections grouped by when you connected, three outreach sequences you approve, and a results panel.",
      includes: [
        "Your LinkedIn connections grouped by when you connected",
        "Three outreach sequences, approved by you before anything sends",
        "People messaged and replies in one results panel",
      ],
      price: "$497",
      priceUnit: "per month",
      priceNote: "Starts with a call to review your connection counts, before any payment.",
      cta: "Win new owners",
      href: "/win-new-doors",
    },
  },

} as const;

export type MarketingCopy = typeof MARKETING;

export type Door = (typeof MARKETING.doors.items)[number];
export type DoorId = Door["id"] | "owners";
