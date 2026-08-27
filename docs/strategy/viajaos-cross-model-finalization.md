# ViajaOS — Gemini + Grok finalization delta

Date: 2026-08-27
Reviewers: Gemini 3.7 Flash High (UVP/monetization/UX) and Grok Build (systems/security/implementation).
Status: accepted synthesis; this delta overrides conflicting language in the initial rewrite.

## Decisions

1. **First revenue path:** 14-day/3-hub pilot removes blind-pay friction; plan selection persists from pricing; commercial activation uses a real configured provider or durable manual SaaS checkout intent. No paid entitlement before verified provider event or platform-operator action.
2. **Wedge preserved:** first hub is a snapshot conversion from an existing PIKA quote. No retyping, no second itinerary engine.
3. **Immediate security prerequisite:** public `/ops` and exposed access codes/WhatsApp leads are launch blockers. Lock or remove before tenancy work and rotate codes.
4. **Single platform:** existing Supabase/Postgres only. Keep current IP free-tier `trip_grants`; traveler link table is `trip_access_tokens`.
5. **Launch schema cut:** no `trip_days`, `trip_items`, `travelers`, or `supplier_holds` in P0. Existing quote option JSON supplies itinerary snapshot.
6. **Money truth:** `bigint` minor units + ISO currency; no JS float payment totals. Manual SPEI means direct agency collection plus receipt evidence and authorized agency confirmation. Provider default is unconfigured/fail-closed.
7. **SaaS CFDI separated:** PIKA subscription CFDI request fields/workflow belong in activation. Supplier payout/PAC stamping stays partner-gated and off.
8. **Operator authority:** `platform_operators`; agency owner cannot activate own subscription. Activation RPC writes immutable audit event.
9. **Public privacy:** token 128-bit+, hash at rest, rotate/revoke, safe projection allowlist, no `source_message`, noindex/no-store.
10. **Launch DAG:** ops hotfix → 2522 → 2523 → 2524 → 2525 → 2531. Tickets 2526–2530 do not block launch.

## Ticket deltas

### FYV-2521
- Launch means: signup → pilot → quote-to-hub → honest collection state → plan checkout/activation.
- KPI: first shared hub within 15 minutes; paid activation; quote→hub conversion. Remove overdue-recovery from launch KPI.
- Parent FYV-2532 and all existing children; only launch DAG blocks release.
- Delete any implication that 2526–2530 or external payment partners block first money.

### FYV-2532 (new security prerequisite)
- Unauthenticated `/ops` returns 404/redirect; no access code or lead PII in public HTML.
- Remove `/ops` from public nav/footer.
- Rotate active access codes after exposure; never display raw code in operator UI.
- Add body maximum and durable abuse controls to engine/leads where practical; fix JSON no-match so it does not consume free grant.
- Add security headers and cache/noindex rules for private surfaces.

### FYV-2522
- Launch tables: agencies, agency_members, agency_profiles, agency_payout_profiles, subscriptions, checkout_intents, platform_operators, trips, trip_access_tokens, payment_schedules, payment_milestones, payment_events, audit_events.
- Existing `trip_grants` remains IP free-tier table; never reuse name.
- Add nullable `agency_id` to existing quotes; trip stores quote snapshot/selected option.
- Auth: `@supabase/ssr`, middleware refresh, no swallowed cookie writes, login/signup/logout/forgot/reset/callback, secure httpOnly SameSite=Lax cookies.
- Mutations reject disallowed Origin/Host. Durable auth/rate limiting; no in-memory production security boundary.
- RLS membership join; revoke anon table reads; no `USING (true)`; service role never used for public RSC reads.
- Money `bigint` minor units + `char(3)` currency, unique idempotency/event IDs, immutable audit/payment events.
- P0 excludes normalized itinerary/traveler/hold tables.

### FYV-2523
- New signup receives 14-day pilot capped at 3 published hubs; no card required for first proof.
- Pricing CTAs route `/signup?plan=<code>&period=<month|year>` and preserve selection.
- Named launch modes: configured Stripe checkout with signed webhook, else manual PIKA SaaS checkout intent. Status stays pending until verified event or platform operator RPC.
- Owner JWT cannot set active. Operator activation is audited and idempotent.
- Capture RFC, razón social, régimen, código postal, uso CFDI for PIKA subscription invoice request; no claim of automatic stamping without PAC.
- Delete false pricing claims (OXXO, automatic CFDI, WhatsApp automation, API/webhooks, SLA/SSO/fine-tune) until implemented.
- All displayed plan totals derive from integer constants; success page never grants entitlement.

### FYV-2524
- One-click `POST /api/trips/from-quote` snapshots quote + selected option into a trip; no re-entry and no second itinerary model.
- Public route `/t/:token`; random token ≥128 bits, hash stored, rotate/revoke.
- Safe projection allowlist. Explicit deny: quote source message, emails, internal IDs, other travelers, internal costs, provider references.
- `draft|preview|published|revoked`; first-value event only after first public 200 for published token.
- `Cache-Control: no-store`, `X-Robots-Tag: noindex`; OG has no PII.
- 390 px sticky next action; native WhatsApp share. Rename any fake “Bloquear tarifa” CTA.

### FYV-2525
- P0 only: agency-owned SPEI instructions, receipt evidence, manual agency review. No live processor claim.
- Agency payout profile stores beneficiary/bank/CLABE encrypted with named AES-GCM key/version; public projection decrypts only after valid trip token. Never on trip row.
- Validate CLABE; amount/reference immutable after publish. Correction creates superseding record.
- P0 statuses: due → instructions_viewed → evidence_submitted → under_review → confirmed|failed|overdue.
- Traveler cannot confirm. Owner/ops member confirmation is idempotent and audited. Unconfigured provider always unavailable, never confirmed. CI forbids legacy mock/demo payment adapter imports.
- Receipt upload is private, allowlisted MIME/size, signed read URL; no public bucket.
- Update privacy notice for payment instructions/evidence. No QR/bank deep-link promise in P0.

### FYV-2526
- P1, after first paid activation. Basic tenant-bound queue/table only: collect today, due soon, complete.
- Remove itinerary builder, supplier holds, saved views, decorative KPIs, and spotlight acceptance.
- Query payment milestones/trips with pagination; metrics reconcile to rows.

### FYV-2527
- P1, after first paid activation. Table name `trip_access_tokens`, never `trip_grants`.
- Equal split requires remainder owner; property tests prove allocations sum to total including 100/3.
- Confirm/reallocate uses one database transaction and locking. Individual token reveals only that obligation.

### FYV-2528
- P1. Manual `wa.me` templates are launch implementation and require no provider.
- Automated mode later uses Postgres outbox/scheduled function, consent, opt-out, quiet hours, idempotency; fail closed if provider absent.
- Remove supplier-hold rescue until supplier holds exist. Recovered value needs event attribution.

### FYV-2529
- P1. P0 trip snapshot must already persist exact FX source/time/scale and cannot use engine hardcoded rates for traveler payment amounts.
- Banxico is a reference, not executable rate. No silent 1.0. Stale/outage visible and lock creation fails closed.

### FYV-2530
- P2 partner-gated; default feature flag off. No payout UI/worker/provider sandbox certification now.
- Build only bookkeeping state if useful. PIKA SaaS invoice request belongs to 2523.
- Explicit no STP, VCC, PAC `emitido`, generated CLABE, or PIKA custody without named contracts and credentials.

### FYV-2531
- Certification does not depend on 2526–2530.
- Playwright + accessibility tooling must be repository dependencies/scripts.
- Staging then production canary. Evidence: exact commit, Netlify deploy ID, DB IDs/timestamps, cleanup.
- Required negative controls: duplicate signup/bootstrap; weak/duplicate login; logout/login/session expiry; evil Origin; cross-tenant + anon REST; owner direct entitlement mutation; checkout replay; unconfigured provider; owner calls operator activation; old token after rotation; safe projection inspection; traveler attempts confirm; confirmation replay; unauth `/ops`; engine no-match grant.
- Responsive 390/768/1440, keyboard, AA, console/network errors.
