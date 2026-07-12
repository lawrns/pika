# Pika Gap Report — WhatsApp-Native Collections MVP

Date: 2026-05-25
Repo: `/opt/data/pika`
Target product: **WhatsApp-native collections for Mexico** — seller creates a payment request, shares a WhatsApp link, buyer pays without an account via SPEI/provider checkout, provider webhook confirms, seller gets notified, buyer receives a receipt, and seller sees request/settlement state.

## Executive summary

The codebase is **directionally close as a prototype**, but **not production-ready for the proposed wedge**.

Current state:

- ✅ Payment request creation exists.
- ✅ Public payer page exists.
- ✅ WhatsApp sharing exists.
- ✅ CLABE receiving-account concept exists.
- ✅ Webhook-shaped confirmation exists.
- ❌ Real provider integration is not implemented; the active v1 flow uses `MockPaymentProvider`.
- ❌ Frontend still has fallback/simulated success paths that can show paid without confirmed funds.
- ❌ Contacts/reminders/customer tracking are local/mock only.
- ❌ Settlement/payout lifecycle is missing.
- ❌ KYC/KYB/risk limits are mostly placeholders.
- ❌ There are two competing backend models: legacy Prisma `/api/payments/*` and newer Appwrite-style `/api/v1/requests`.

Build health:

- Backend tests: `npm test` ✅ 5/5 passing.
- Frontend build: `npm run build` ✅ passing.

## Target user flow vs current implementation

### 1. Seller signs up / logs in

Status: **Partial**

What exists:

- Auth routes exist: `backend/src/routes/auth.js`
  - `POST /api/v1/auth/register`
  - `POST /api/v1/auth/login`
  - `GET /api/v1/auth/me`
- Frontend login/register exist:
  - `frontend/src/components/auth/LoginPage.tsx`
  - `frontend/src/components/auth/RegisterPage.tsx`
- API client stores bearer token in localStorage:
  - `frontend/src/lib/api.ts:9-28`

Gaps:

- Seller onboarding is not shaped around the first collection request.
- No proper merchant business profile setup.
- No verified seller trust state beyond static/fallback values.
- `/api/v1/me` in `backend/src/routes/v1.js:41-61` can create/return a static `Mariana Báez` profile, which is prototype behavior.

Needed:

- First-value onboarding: amount/concept first → sign up → receiving account → share link.
- Real merchant identity fields: display name, business name, phone, CLABE, verification state.
- Remove static demo profile behavior from production paths.

---

### 2. Seller adds receiving account / CLABE

Status: **Partial prototype**

What exists:

- API route exists:
  - `backend/src/routes/v1.js:80-117` — `POST /receiving-accounts`, `GET /receiving-accounts`
- CLABE modal exists in dashboard UI:
  - `frontend/src/components/pages/DashboardOverviewPage.tsx` contains “Registrar CLABE de Recibo”.
- The route masks the identifier:
  - `backend/src/routes/v1.js:88-100`

Gaps:

- CLABE is stored as `encryptedIdentifier: identifier` in `backend/src/routes/v1.js:97`; that is not encryption.
- Receiving account is hardcoded to `userId: 'usr_mariana'` at `backend/src/routes/v1.js:94`.
- `verificationStatus: 'verified'` is assigned immediately at `backend/src/routes/v1.js:100`.
- No bank validation, ownership validation, provider tokenization, or real verification lifecycle.

Needed:

- Real user binding from auth middleware.
- Encrypted/tokenized CLABE storage.
- Verification states: `pending`, `verified`, `failed`, `disabled`.
- Provider-side account validation before allowing collections/payouts.

---

### 3. Seller creates payment request

Status: **Mostly implemented as prototype**

What exists:

- Main UX exists:
  - `frontend/src/components/pages/CreateRequestPage.tsx`
- User enters:
  - amount
  - concept
  - optional note
- API route exists:
  - `backend/src/routes/v1.js:119-151` — `POST /requests`
- Request fields are created:
  - `requestId`
  - `publicSlug`
  - `amountCents`
  - `currency: MXN`
  - `concept`
  - `status: pending`
  - `expiresAt`

Gaps:

- `CreateRequestPage` is not registered in `frontend/src/App.tsx`; dashboard routes only include wallet, transactions, send, QR, contacts, settings.
- `CreateRequestPage` hardcodes production API URL instead of using `frontend/src/lib/api.ts`.
- On API failure, it creates a fake local slug and still proceeds to share state:
  - `frontend/src/components/pages/CreateRequestPage.tsx:69-78`
- Request schema has no buyer name/phone/email, order ID, delivery/reference ID, reminder state, opened timestamp, or shared channel state.
- No explicit request status lifecycle beyond `pending`/`paid`.

Needed:

- Wire `CreateRequestPage` into the actual dashboard navigation/route.
- Move requests API into `frontend/src/lib/api.ts`.
- Remove fake slug fallback.
- Add fields: `buyerName`, `buyerPhone`, `buyerEmail`, `reference`, `shareChannel`, `openedAt`, `initiatedAt`, `paidAt`, `settlementStatus`.

---

### 4. Seller shares WhatsApp link / QR

Status: **Implemented prototype**

What exists:

- WhatsApp share button:
  - `frontend/src/components/pages/CreateRequestPage.tsx:81-84`
- Copy-link button:
  - `frontend/src/components/pages/CreateRequestPage.tsx:86-90`
- QR generation client-side:
  - `frontend/src/components/pages/CreateRequestPage.tsx:65-67`
- Backend QR endpoints:
  - `backend/src/routes/v1.js:326-332`

Gaps:

- Share event is not persisted. No `sharedAt`, `sharedChannel`, `recipientPhone`, or reminder eligibility.
- WhatsApp message copy is casual but not optimized around “Pika confirms automatically, no screenshot needed.”
- No seller-side tracking of whether a buyer opened the link.
- No short branded production domain handling.

Needed:

- Add `POST /requests/:id/share` or equivalent event logging.
- Generate copy with trust message and no-screenshot value prop.
- Track opens and reminders.

---

### 5. Buyer opens public payer page

Status: **Partial**

What exists:

- Public route exists:
  - `frontend/src/App.tsx:50` — `/p/:slug`
- Public payer page exists:
  - `frontend/src/components/pages/PublicPayerPage.tsx`
- Public request API exists:
  - `backend/src/routes/v1.js:177-201` — `GET /public/requests/:publicSlug`
- Safe metadata returned:
  - requester name
  - verified flag
  - amount
  - concept
  - status
  - expiration

Gaps:

- Public payer page uses fallback demo data if API fails:
  - `frontend/src/components/pages/PublicPayerPage.tsx:32-41`
- Requester name is hardcoded to `Mariana Báez` in API:
  - `backend/src/routes/v1.js:190`
- Verified state is hardcoded true:
  - `backend/src/routes/v1.js:191`
- No “opened” event is logged when buyer views page.
- No expired/cancelled/paid-state-specific rendering based on backend status.

Needed:

- Remove fallback data in production.
- Bind requester data to real seller.
- Log `REQUEST_OPENED` once per unique visitor/session.
- Render status states honestly: expired, cancelled, already paid, failed, pending.

---

### 6. Buyer pays without an account

Status: **Prototype only**

What exists:

- Buyer does not need account in v1 public flow.
- Pay route exists:
  - `backend/src/routes/v1.js:203-256` — `POST /public/requests/:publicSlug/pay`
- Mock provider creates payment intent:
  - `backend/src/providers/payments/MockPaymentProvider.js`
  - `backend/src/routes/v1.js:214-227`
- Frontend starts payment:
  - `frontend/src/components/pages/PublicPayerPage.tsx:49-73`

Gaps:

- The active v1 route uses `MockPaymentProvider`:
  - `backend/src/routes/v1.js:3,8`
- No real MercadoPago/Conekta/Fintoc/STP payment intent creation in active flow.
- No buyer payment method choice beyond UI copy.
- No real SPEI instructions/virtual CLABE/reference returned.
- Frontend simulates success after timeout:
  - `frontend/src/components/pages/PublicPayerPage.tsx:57-65`
- On error, frontend still falls back to visual success:
  - `frontend/src/components/pages/PublicPayerPage.tsx:66-72`

This is the biggest gap.

Needed:

- Replace mock provider with real provider adapter.
- Return real payment instruction object:
  - provider name
  - CLABE/virtual account or checkout URL
  - amount
  - reference
  - expiration
  - status polling URL
- Never show success until provider-confirmed status is received.

---

### 7. Provider webhook confirms payment

Status: **Partial / mixed**

What exists:

- Generic v1 webhook route exists:
  - `backend/src/routes/v1.js:258-323` — `POST /webhooks/:provider`
- Webhook idempotency check exists against `webhook_events`:
  - `backend/src/routes/v1.js:275-280`
- Payment status update exists:
  - `backend/src/routes/v1.js:294-305`
- Request marked paid after event:
  - `backend/src/routes/v1.js:307-316`
- Legacy webhook routes exist for SPEI, CoDi, Stripe, MercadoPago:
  - `backend/src/routes/webhooks.js:74,268,429,600`

Gaps:

- Active v1 route verifies only through mock provider abstraction.
- Event hash is fake/random:
  - `backend/src/routes/v1.js:290`
- No real provider event schema normalization for production provider.
- No real HMAC/signature validation in v1 provider path.
- No amount/currency/reference matching before marking paid.
- The legacy webhook routes and v1 mock webhook route are separate systems.

Needed:

- One canonical provider adapter interface:
  - create payment intent
  - fetch status
  - verify signature
  - parse webhook
  - normalize event
- Strict matching before paid:
  - request ID
  - amount
  - currency
  - provider reference
  - idempotency key/event ID
- Persist immutable provider event payload hash.

---

### 8. Seller gets notification

Status: **Mostly missing**

What exists:

- Prisma schema has `Notification` model:
  - `backend/prisma/schema.prisma:404-439`
- Utility exists:
  - `backend/src/utils/notifications.js`

Gaps:

- v1 Appwrite request/webhook flow does not create seller notifications.
- No email/SMS/WhatsApp push integration.
- No frontend notification center tied to payment events.
- No “Carlos paid $850” operational alert.

Needed:

- On confirmed payment, create notification and dispatch channel.
- Seller-facing event copy: amount, buyer, concept, method, timestamp, receipt link.
- Start with in-app + email; WhatsApp Business can follow.

---

### 9. Buyer receipt

Status: **Weak / mostly missing**

What exists:

- `payments.receiptUrl` is saved from mock intent:
  - `backend/src/routes/v1.js:242`
- Legacy API client has placeholder receipt URL:
  - `frontend/src/lib/api.ts:162-164`
- Public payer success screen shows payment sent/completed visually.

Gaps:

- No durable receipt page route is wired in `frontend/src/App.tsx`; `PublicPayerPage` navigates to `/paid/:paymentId` but no such route exists.
- No server endpoint for receipt details in v1 flow.
- No provider-confirmed receipt generation.
- Receipt can be implied by simulated success.

Needed:

- Add `/r/:receiptId` or `/paid/:paymentId` route.
- Backend `GET /public/payments/:paymentId/receipt`.
- Receipt generated only after confirmed provider event.

---

### 10. Seller dashboard / tracking / reminders

Status: **Partial dashboard, missing collection ops**

What exists:

- Dashboard overview exists:
  - `frontend/src/components/pages/DashboardOverviewPage.tsx`
- Request list route exists:
  - `backend/src/routes/v1.js:153-160` — `GET /requests`
- Contacts UI exists:
  - `frontend/src/components/pages/ContactsPage.tsx`
- Local store supports contacts:
  - `frontend/src/store/index.ts:12,24-26,60-62`

Gaps:

- Contacts API is local/mock only:
  - `frontend/src/lib/api.ts:174-180`
- No backend contacts model/routes.
- No reminder model/routes.
- No “opened but unpaid” state.
- No per-buyer/order collection board.
- No paid/unpaid/pending segmentation for sellers.

Needed:

- Add `contacts`, `request_events`, `reminders` backend models/routes.
- Add statuses/events: created, shared, opened, payment_initiated, provider_pending, paid, expired, cancelled, failed.
- Add one-tap WhatsApp reminder message based on unpaid requests.

---

### 11. Settlement / payout lifecycle

Status: **Missing**

What exists:

- Wallet model exists in Prisma:
  - `backend/prisma/schema.prisma:134-162`
- Withdrawals intentionally disabled in frontend API client:
  - `frontend/src/lib/api.ts:136-138`

Gaps:

- No settlement table/model.
- No payout route.
- No provider settlement status sync.
- No dashboard state for `paid`, `settling`, `paid_out`.
- Product currently talks about instant settlement in places, but code does not support it.

Needed:

- Add `settlements` or `payouts` model.
- Distinguish payment confirmation from merchant payout.
- Show honest ETA: paid now, payout pending, paid out, failed.

---

### 12. Compliance / risk / limits

Status: **Mostly missing**

What exists:

- User has some business/KYC-adjacent fields in Prisma:
  - `backend/prisma/schema.prisma:31-35`
- v1 static profile has `kycLevel: 'light'`:
  - `backend/src/routes/v1.js:54`
- Wallet limit fields exist in Prisma:
  - `backend/prisma/schema.prisma:141-146`

Gaps:

- No KYC/KYB state machine in active v1 flow.
- No limits enforced by verification tier in request/pay routes.
- No risk review state.
- No admin tooling.
- No legal policy surfaces tied to onboarding.

Needed:

- Add KYC status: `unverified`, `light`, `pending_review`, `verified`, `rejected`, `restricted`.
- Enforce amount/volume limits by tier.
- Add risk flags and audit logs around payment/request events.

## Architecture problem: two competing systems

There are currently two backend/product tracks:

### Track A — legacy Prisma/payment-link/wallet system

Anchors:

- `backend/prisma/schema.prisma`
- `backend/src/routes/payments.js`
- `backend/src/routes/wallet.js`
- `backend/src/routes/webhooks.js`
- `frontend/src/lib/api.ts` mostly points to `/payments/*`, `/wallet`, `/transactions`.

This track has richer schema but is wallet/payment-link oriented and includes legacy processor hooks.

### Track B — newer Appwrite-style WhatsApp collections flow

Anchors:

- `backend/src/routes/v1.js`
- `backend/src/lib/appwrite.js`
- `backend/src/providers/payments/MockPaymentProvider.js`
- `frontend/src/components/pages/CreateRequestPage.tsx`
- `frontend/src/components/pages/PublicPayerPage.tsx`

This track matches the desired product direction better, but is mostly prototype/mocked.

Recommendation:

- Make Track B the product surface.
- Replace its mock provider and static users with real auth/provider/storage.
- Either migrate Track B concepts into Prisma/Postgres or formally commit to Appwrite; do not keep both as live product truths.

## Priority backlog

### P0 — must fix before real pilot

1. **Remove simulated payment success**
   - `frontend/src/components/pages/PublicPayerPage.tsx:57-72`
   - Success must require backend/provider-confirmed status.

2. **Replace MockPaymentProvider in active v1 flow**
   - `backend/src/routes/v1.js:3,8,214-227`
   - Implement real provider adapter.

3. **Remove fake/fallback public request data**
   - `frontend/src/components/pages/PublicPayerPage.tsx:32-41`
   - `frontend/src/components/pages/CreateRequestPage.tsx:69-78`

4. **Bind requests/accounts to real authenticated users**
   - `backend/src/routes/v1.js:94,132,190-191,222-224`

5. **Canonicalize one backend path**
   - Stop split-brain between `/api/v1/requests` and `/api/payments/links`.

### P1 — needed for the WhatsApp collections wedge

1. Wire `CreateRequestPage` into actual app routes/nav.
2. Add request event tracking: created/shared/opened/initiated/confirmed/expired.
3. Add seller request dashboard: unpaid, opened, paid, expired.
4. Add reminders: one-tap WhatsApp reminder for opened/unpaid or aged pending requests.
5. Add receipt route and provider-confirmed receipt generation.
6. Add contacts backend; remove local-only contacts API.

### P2 — needed for defensibility and compliance

1. KYC/KYB state machine and limits.
2. Settlement/payout lifecycle.
3. Admin review/risk tooling.
4. Legal docs, complaint path, refund/chargeback policy.
5. Structured observability for request/payment/webhook lifecycle.

## Suggested implementation sequence

1. **Product truth cleanup**
   - Pick v1 request flow as canonical.
   - Remove frontend success/fallback lies.
   - Add honest pending state.

2. **Provider integration**
   - Implement `PaymentProviderAdapter` for selected provider.
   - Create payment intent returns real instructions/checkout URL.
   - Webhook validates signature and marks payment confirmed.

3. **Seller operations layer**
   - Request events.
   - Dashboard statuses.
   - WhatsApp reminders.
   - Receipts.

4. **Pilot controls**
   - Receiving account verification.
   - KYC tier limits.
   - Settlement/payout visibility.

## Final verdict

Pika already has the **shape** of the product:

> create request → share WhatsApp link → payer page → payment intent → webhook-shaped update

But it does not yet have the **truth layer** that makes this a real financial product:

> real provider → verified webhook → no fake success → real seller identity → real receipt → real settlement status → reminders/tracking.

So the gap is not UI polish. The gap is **turning a convincing prototype into an honest, provider-confirmed collections system**.
