# ADR-0006 — Analytics: PostHog, first-party, cookie-less, no-PII

**Status:** Accepted · **2026-08-23**

## Context

The B2C free tier is the acquisition machine, but there was **zero measurement** — no
events for quote starts, completions, blocks, code requests, advisor inquiries, or tier
selection. A funnel you can't measure can't be improved, and the money model (ADR-0004)
depends on conversion data. Choices: Plausible (privacy-first, but no per-user funnels),
a self-hosted PostHog (heavy: Postgres + ClickHouse), or PostHog Cloud.

## Decision

**PostHog** (Cloud or EU, env-configured), integrated **first-party, cookie-less
(localStorage persistence), no-PII**:

- Initialized only when `NEXT_PUBLIC_POSTHOG_KEY` is present — strict no-op otherwise, so
  any env without a key is unaffected.
- Funnel events, pageview capture on; **never** send emails, phone numbers, names, or
  itineraries as event properties — only anonymous distinct-ids and funnel fields.
- Events: `free_quote_started`, `free_quote_done` (+ `degraded`), `free_quote_blocked`
  (reason), `code_requested`, `agency_inquiry`, `engine_degraded`, `tier_selected`,
  `quote_opened`.

## Consequences

- Conversion funnel is now measurable end-to-end (home → engine → done → advisor inquiry).
- Fails safe: a missing key, a network error, or a PostHog outage never blocks or breaks
  the customer journey — analytics is strictly best-effort.
- The B2C lead rail (ADR-0005) becomes optimisable: we can see block rates, code-request
  rates, and advisor-inquiry conversion.
