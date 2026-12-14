# AGENTS.md — LeaseStack

Leasing intelligence platform (track, not manage). www.leasestack.co
github.com/adamwolfe2/realos · Ship: `cap`. Review: `parallel-review`.

## Stack (verified package.json)
- Next.js 16.2 + React (name: leasestack)
- Prisma 7.4 client + @prisma/adapter-neon / Neon
- Auth: Clerk (@clerk/nextjs 7.3)
- Anthropic · DataForSEO · Tavily · Stripe · Resend · Upstash · Sentry · Tiptap · react-pdf · simple-icons
- pnpm

## Design Tokens
- Norman-brief polish. Light only. NO dark. NO emojis (Lucide icons).

## Tier-1 Surfaces (Claude `safe-feature-slice` first)
- Stripe billing + webhooks · Clerk auth · lead capture (/audit magnet) · lead-notify

## Commands
- Dev: `pnpm dev` (tmux) · Checks: `pnpm typecheck && pnpm lint && pnpm test` · Build: `pnpm build` · Ship: `cap`

## Gotchas
- Repo is "realos", domain is leasestack.co. Key customer: Telegraph Commons / SG Real Estate (Norman Gensinger).
- Track NOT manage — copy frames everything as tracking/intel, never property management.
- Recurring proposals and the LeaseStack platform may share a Stripe Customer. Every subscription/invoice state transition must classify the exact subscription metadata; customer ID alone is never a platform-billing boundary.
- Prisma `{ equals, mode: "insensitive" }` compiles to an unescaped `ILIKE` on Postgres (`_`/`%` are wildcards). Look up leads by email only via `lib/leads/find-by-email.ts`.
- Preview and Production share DATABASE_URL. `vercel-build` runs `prisma migrate deploy` (and the heal script) only when VERCEL_ENV=production, so a preview of a migration branch builds against the unmigrated prod schema and may error at runtime; the migration applies when the merge deploys to prod. Test migrations on a Neon scratch branch.
- `prisma.config.ts` migrates via `DIRECT_DATABASE_URL` first, and `.env.local` sets it to PROD. Against a Neon scratch branch set `DIRECT_DATABASE_URL` (not just `DATABASE_URL`) and check the host differs from prod before `migrate deploy`.
- Ad credit for a lead = `adLeadWhere()` in `lib/integrations/ad-lead-source.ts` (source GOOGLE_ADS/META_ADS OR first-touch `trafficSource` google_ads/meta_ads). Never filter ad leads on `source` alone: chatbot/popup/form leads from an ad keep their capture source.
- No automated email to renters, residents, or prospective-renter leads (Adam 2026-10-18: "just spamming"). Operator-initiated sends only; ops alerts go through the daily cron-health digest. B2B mail to LeaseStack's own prospects (e.g. `audit-rescan` to property managers who ran an audit) is out of scope of this rule.
