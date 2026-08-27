# ViajaOS — money-first product thesis and ticket rewrite

Date: 2026-08-27
Source of truth: current PIKA product at `pika.mx`, repository `/mnt/postgres_data/traza/web`, production Supabase, FYV-2521–FYV-2530.

## Executive decision

ViajaOS must not launch as an uncredentialed embedded-finance product. Current PIKA earns its first money fastest as an agency operating system: agency owner creates account, activates a paid plan, produces a client-ready trip hub, and uses that hub to collect travelers directly into the agency's own account. PIKA never holds balances and never claims provider-confirmed payment without a real signed event.

### ICP and job

- **ICP:** Mexican boutique and mid-market leisure/group agencies, 2–15 advisors, selling high-ticket custom/group trips through WhatsApp.
- **Buyer:** owner/operator accountable for advisor throughput and cash collection.
- **Job:** turn a messy WhatsApp request into an evidence-backed quote, bookable itinerary, payment schedule, and collection follow-up without replacing supplier relationships.
- **Activation:** first real trip hub created and shared within 15 minutes of signup.
- **Paid moment:** owner chooses a plan and submits payment/activation before inviting the team.
- **North star:** monthly traveler value managed through shared, agency-branded trip hubs.
- **Revenue diagnostics:** signup→first hub, first hub→share, share→agency paid, traveler milestone completion, overdue recovery, annual-prepay ratio.

### UVP

**"De WhatsApp a viaje cobrado, sin perder el control."**

PIKA gives Mexican agencies one agency-branded client link for the itinerary, evidence, deadlines, and payment schedule. Advisors move faster; owners see what will expire or go overdue; travelers always know what happens next.

### Moat

1. **Decision graph:** quote inputs, evidence, approvals, supplier caveats, and final choices become proprietary agency memory.
2. **Operational event graph:** quote→share→view→approval→milestone→collection→departure creates workflow data generic CRMs lack.
3. **WhatsApp distribution:** every client hub and reminder returns demand to the agency's branded surface.
4. **Local workflow depth:** MXN/SPEI instructions, CFDI request state, supplier holds, group splits, and wholesaler deadlines.
5. **Trust architecture:** source provenance, explicit payment states, immutable audit events, and no fake success.

Not moats: generic Kanban, 3D hover cards, bank-deep-link guesses, Banxico polling alone, or an uncontracted STP adapter.

## UX doctrine

- Mobile first for traveler and field advisor; desktop first for owner command center.
- One dominant action per screen. No glass/3D effects on transactional surfaces.
- Account creation: email/password + agency name only; create workspace atomically; ask profile details after first value.
- Agency home: operational queue before charts — `Cobrar hoy`, `Vence pronto`, `Esperando cliente`, `Listo para salir`.
- Traveler hub: trip identity, next action, amount/deadline, itinerary, documents, contacts. Payment state always server-derived.
- SPEI instructions: amount, beneficiary, bank, CLABE, reference, expiry; individual copy buttons; visible safety text. Never claim "1 tap" when a bank does not publish a supported URI.
- Use native share/copy fallbacks. Deep links are allow-listed per documented bank capability and never required.
- Empty states teach a revenue action; charts never substitute for action.
- WCAG AA, keyboard access, reduced motion, 390/768/1440 px acceptance.

## Design references evaluated

- Mobbin Navan web: persistent left navigation and trip-first dashboard hierarchy; transfer queue-first structure, not card density.
- Mobbin Wanderlog mobile itinerary: title/identity, collaborator controls, day chips, grouped timeline; adapt to a sticky `Siguiente acción` payment card.
- Mobbin Relume onboarding: low-field, narrow-column signup with clear legal copy; add agency context and activation promise.
- Mobbin N26 transfer details: copy affordance per field, safety explanation, plain status; adapt to SPEI.
- 21st.dev: Multi-step Wizard #7821 (pure), Onboarding Card #8364, Workspace #7118, Checklist #5587, Spotlight Card #2220 (zero dependency), premium pricing #7642. Concepts only; reskin to PIKA tokens. Avoid framer-motion on core paths.

## Money-ordered scope

### FYV-2521 — Epic: revenue launch

**Title:** `[ViajaOS] Revenue Launch — agency account → paid workspace → shared trip hub → collections`

**Outcome:** a real agency can discover PIKA, create an account, activate a commercial plan, create/share a trip hub, and operate traveler milestones on production.

**Non-negotiables**
- Current PIKA quote/evidence engine remains the wedge; ViajaOS extends it rather than rebuilding a generic CRM.
- Production database is the existing Supabase/Postgres stack. No second Appwrite truth.
- PIKA is orchestration-only: traveler money goes directly to the agency/provider. No wallet, pooled balance, or PIKA payout claim.
- Unconfigured payment/WhatsApp/FX/provider features fail closed and are visibly unavailable.
- No demo fallback, fake payment success, invented availability, or unsupported bank deep link.

**Commercial release gate**
1. New owner account persists and can log out/in.
2. Owner creates one agency workspace and one first trip hub.
3. Pricing CTA creates a real commercial checkout/activation intent; the user gets a durable status and next step.
4. Traveler opens public hub without account, sees itinerary and a truthful payment state.
5. Agency sees the resulting share/view/payment events.
6. Exact release commit deployed to `pika.mx`; mobile/desktop E2E and DB evidence attached.

**Core KPIs:** paid activations, time-to-first-shared-hub, share→view, payment-plan completion, recovered overdue value.

---

### FYV-2522 — Secure tenancy foundation

**Title:** `[ViajaOS][P0] Supabase tenancy, auth, agency workspace, entitlements, and auditable money schema`

**User slice:** owner signs up, receives an isolated workspace, logs out/in, and cannot access another agency.

**Build**
- Supabase Auth using production-safe httpOnly session handling; password signup/login/logout and recovery-ready routes.
- `agencies`, `agency_members`, `agency_profiles`, `subscriptions`, `checkout_intents`, `trips`, `trip_days`, `trip_items`, `travelers`, `payment_schedules`, `payment_milestones`, `payment_events`, `trip_events`, `supplier_holds`.
- Integer minor units + ISO currency, explicit status enums/checks, immutable event identity/idempotency fields, timestamps.
- RLS by authenticated membership; public reads only through unguessable server routes and safe projections.
- Atomic owner+agency bootstrap and retry-safe migrations.
- Avoid passport/medical/identity-document storage in launch scope.

**Acceptance**
- Fresh signup creates exactly one owner membership under retries.
- Cross-tenant read/write tests fail closed.
- Public anonymous client cannot enumerate trips, agencies, travelers, or payment records.
- Migration applies twice safely against production-equivalent Postgres.
- Auth rate limit, CSRF/origin handling, secure cookies, and audit events tested.

**Revenue link:** every later paid entitlement and client hub depends on a real tenant; this ticket blocks launch.

---

### FYV-2523 — Account creation and commercial activation

**Title:** `[ViajaOS][P0] Self-serve agency signup, onboarding, pricing selection, and paid/manual activation`

**User slice:** owner lands on pricing, creates account, names agency, chooses plan, and reaches an honest activation state.

**Funnel**
1. `Crear cuenta` — email, password, agency name, acceptance.
2. Workspace created and signed in; no team invite friction yet.
3. Choose Despegue/Corredor/Flota with monthly/annual total, MXN/USD truth, IVA note, inclusions, cancellation terms.
4. Provider-backed checkout when configured; otherwise durable `checkout_intent` with invoice/SPEI follow-up and WhatsApp/email contact—not fake success.
5. Return to `/app/billing/success|pending|failed`; entitlement only from verified provider event or authorized operator activation.

**UX**
- 21st #7821/#8364 concepts, PIKA tokens, ≤2 fields per step, password manager/autofill support.
- Preserve chosen plan through signup.
- Show `Qué pasa después` and exact response/activation expectation.
- Pricing CTA must never route back to free quote.

**Acceptance**
- Production account creation, duplicate email, weak password, wrong password, logout/login, and session expiry exercised.
- Checkout-intent idempotency; retry does not create duplicate subscriptions.
- No client-side entitlement mutation.
- Annual discount arithmetic and displayed totals tested.
- Analytics: `pricing_viewed`, `plan_selected`, `signup_completed`, `checkout_started`, `activation_completed` with no PII.

**Revenue link:** shortest path from traffic to a chargeable agency relationship.

---

### FYV-2524 — First-value trip hub

**Title:** `[ViajaOS][P0] 15-minute activation: create and share agency-branded traveler hub`

**User slice:** immediately after signup, an advisor converts a quote or minimal trip form into a public, branded hub and shares it via WhatsApp.

**Build**
- Create from existing PIKA quote when available; fallback minimal fields: trip name, destination, dates, traveler display name, price, deposit/deadline.
- Public `/trip/:slug` safe projection: agency identity, countdown, next action, day timeline, evidence/caveats, payment schedule, contact/share.
- Unguessable slug rotation/revoke; no private traveler fields in metadata or source.
- Draft/preview/publish/share states and event capture: created, published, opened, shared.

**UX**
- Wanderlog day grouping; sticky mobile `Siguiente acción` card before itinerary.
- No 3D hover on mobile. Use clear status and PIKA editorial brand.
- Traveler needs no account.

**Acceptance**
- Owner can create, preview, publish, copy/share, revoke.
- Anonymous traveler can view only published safe data.
- 390/768/1440 px, keyboard, AA contrast, reduced-motion checks.
- Activation event only after real published share link.

**Revenue link:** demonstrates paid value before team setup and creates traveler distribution loop.

---

### FYV-2525 — Milestone collections UX

**Title:** `[ViajaOS][P0] Truthful traveler milestone collection with agency-owned SPEI instructions`

**User slice:** traveler sees the exact amount/deadline and can safely transfer to the agency; advisor sees pending versus verified state.

**Build**
- Payment schedule templates: deposit, installments, final balance; due dates and integer minor units.
- Agency-owned beneficiary/bank/CLABE stored encrypted or provider-tokenized; public safe projection only when trip grants allow it.
- Per-milestone unique reference, amount lock, expiry, copy actions, optional QR payload only when valid.
- Statuses: due, instructions_viewed, evidence_submitted, under_review, confirmed, failed, overdue, waived/refunded. No browser-created confirmation.
- Payment-provider adapter boundary; provider-backed confirmation only from verified idempotent event. Manual mode requires authorized agency review and immutable audit.
- Allow-listed bank links only when documented; otherwise copy + open-bank instructions.

**Acceptance**
- Amount/reference cannot be changed by traveler.
- Duplicate event/review replay does not double count funding.
- Mismatch and late-transfer states are explicit.
- Public route leaks no raw internal provider IDs or other traveler balances.
- N26-style field-copy UX tested on iOS/Android dimensions.

**Revenue link:** converts itinerary engagement into agency cash collection while keeping PIKA outside custody.

---

### FYV-2526 — Owner command center

**Title:** `[ViajaOS][P1] Revenue command center — collect today, expiring holds, stalled trips, advisor throughput`

**User slice:** owner opens one page and knows which action protects revenue now.

**Build**
- Queue-first sections: `Cobrar hoy`, `Vence en 48 h`, `Cliente bloqueado`, `Listo para salir`.
- Trip table with traveler-safe name, departure, funded/total, next due, hold expiry, advisor, latest activity.
- Filters/search/saved view; mobile list and desktop table.
- Itinerary builder and supplier hold editing behind trip drawer.
- KPIs only if actionable: overdue MXN, at-risk booked value, activation time, recovered value.

**UX**
- Navan structure, but fewer cards and one dominant action.
- Spotlight #2220 only for selected summary—not transactional data.
- Empty state creates first trip; no decorative chart before queue.

**Acceptance**
- Query is tenant-bound and paginated.
- Sort/filter totals reconcile to SQL fixture.
- Every metric links to underlying rows.
- 390/1440 and keyboard QA.

**Revenue link:** retention and expansion from measurable collections/throughput, not dashboard novelty.

---

### FYV-2527 — Group funding ledger

**Title:** `[ViajaOS][P1] Group trip split links, per-traveler obligations, and race-safe funding ledger`

**User slice:** organizer assigns balances; each traveler sees only their obligation; agency sees group funding truth.

**Build**
- Fixed/equal/custom split with explicit rounding remainder owner.
- Per-traveler unguessable grants and revoke/rotate.
- Append-only obligation/payment allocation events; aggregate derived transactionally.
- Reallocation after confirmed payment preserves audit and never rewrites history.
- Progress displays confirmed separately from pending/review.

**Acceptance**
- Sum of allocations equals schedule total under every currency fixture.
- Concurrent duplicate confirmation and reallocation tests preserve invariant.
- Traveler A cannot infer Traveler B identity/amount.
- Group and individual progress reconcile from ledger.

**Revenue link:** opens higher-ACV group agencies and increases traveler-link distribution.

---

### FYV-2528 — WhatsApp collection automation

**Title:** `[ViajaOS][P1] Consent-safe WhatsApp reminders and supplier-hold revenue rescue`

**User slice:** advisor approves or automates useful reminders before payment/hold deadlines without spamming travelers.

**Build**
- Rules for upcoming due, overdue, viewed-unpaid, hold expiry; timezone and quiet hours.
- Consent/source, opt-out, template version, send attempts, provider IDs, terminal failure states.
- Manual `Enviar recordatorio` works through `wa.me` without API credentials; automated sends require configured provider/template.
- Idempotent queue/outbox; no send on confirmed/waived/cancelled milestone.
- Message contains agency identity, exact amount/deadline, safe trip link, and opt-out.

**Acceptance**
- Clock/fake-queue tests for retries, quiet hours, opt-out, stale jobs, and duplicate workers.
- No PII or raw payment details in logs.
- Feature visibly unavailable when provider credentials absent; manual fallback remains.
- Report recovered value only with attributable event chain.

**Revenue link:** visible ROI and retention; sell automation in Corredor+.

---

### FYV-2529 — FX truth

**Title:** `[ViajaOS][P1] Source-cited FX quotes, locks, buffers, and dual-currency audit`

**User slice:** agency quotes USD supplier cost in MXN without hidden or stale conversion risk.

**Build**
- Versioned provider adapter; Banxico FIX as reference, not guaranteed executable rate.
- Quote snapshot: source, source timestamp, fetched timestamp, base/quote, rate, buffer, lock expiry, derived minor units.
- Stale/outage behavior: retain last known as visibly stale or block lock creation; never silently use 1.0.
- Settlement/payment schedule retains original snapshot; reprice requires explicit revision.

**Acceptance**
- Calendar/holiday/stale provider tests.
- Decimal/minor-unit rounding tests; no JS float ledger math.
- UI distinguishes `referencia`, `tipo protegido`, and `vencido`.
- Provider outage fails closed for new lock.

**Revenue link:** prevents margin leakage and supports usage/managed-value pricing.

---

### FYV-2530 — Supplier settlement and CFDI

**Title:** `[ViajaOS][P2, partner-gated] Supplier payable workflow, reconciliation, and CFDI request state`

**User slice:** agency records what must be paid to wholesaler and what CFDI is expected; PIKA never claims a payout unless a contracted provider confirms it.

**Build now**
- Supplier payable records, approval, due date, proof, reconciliation, CFDI requested/received/rejected state.
- Export pack and audit trail.
- Provider adapter contracts and sandbox certification fixtures.

**Do not enable in production without partner**
- STP dispersión, virtual cards, automatic supplier payout, PAC stamping.
- Feature flags fail closed; UI says unavailable, never `processing` without provider ID.

**Acceptance**
- Four-eyes approval for live payout adapter.
- Signed webhook/idempotency/amount-currency-beneficiary matching.
- CFDI XML validation against real PAC sandbox before any `emitido` claim.
- No scope implying PIKA holds traveler balances.

**Revenue link:** enterprise expansion after core SaaS proves demand; not a launch blocker.

---

### New child — Integrated revenue release certification

**Title:** `[ViajaOS][P0] Production revenue certification — signup → activation → trip share → collection state`

**Purpose:** one integrated release gate, not a unit-test umbrella.

**Acceptance evidence**
- Fresh unique production owner account created; row/membership verified; logout/login succeeds.
- Plan selection and checkout/activation intent durable and idempotent; no false paid entitlement.
- First trip hub created and shared; anonymous mobile view works.
- SPEI/manual payment state transition exercises pending→confirmed through authorized path; traveler cannot self-confirm.
- Agency dashboard reflects event and amount.
- Cross-tenant probe blocked; public projection contains no PII.
- Playwright 390/768/1440, axe AA, keyboard, console/network error sweep.
- Exact git commit, Netlify deploy ID, prod URL, timestamps, and cleanup of test tenant recorded.

## Dependency order

`2522 → 2523 → 2524 → 2525 → certification` is the only launch-critical chain.

`2526/2527/2528/2529` follow after the first real agency can activate. `2530` remains partner-gated and cannot block revenue launch.

## Explicit removals from original tickets

- Removed invented STP/Banxico virtual-CLABE generator and VCC assumptions.
- Removed unsupported `1-tap` bank deep-link promise.
- Removed 3D glass hover as a P0 requirement.
- Removed BullMQ as a mandated implementation detail; durable outbox semantics are the requirement.
- Removed direct payout/CFDI claims before provider/PAC contracts and credentials.
- Added the missing account, tenancy, entitlement, checkout, activation, privacy, and production-certification requirements.
