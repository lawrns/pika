# ViajaOS / PIKA — setup

Self-hosted Supabase/Postgres only. Do not introduce a second data plane.

## App env

Copy `.env.example` to `.env.local`. Required for marketing + engine:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE`
- engine keys already used by the quote motor

Auth cookies are httpOnly, `SameSite=Lax`. There is no localStorage session.

## Launch schema

Migrations live in `supabase/migrations/` **in this repository**. They are additive to the existing TRAZA/PIKA core (`quotes`, `trip_grants`, …). Do **not** edit `/mnt/postgres_data/traza/supabase`.

Apply on a staging clone first:

```bash
psql "$STAGING_DATABASE_URL" -f supabase/migrations/20260827000001_viajaos_tenancy.sql
psql "$STAGING_DATABASE_URL" -f scripts/verify-migration.sql
```

The SQL is replay-safe (`if not exists`, `drop policy if exists`). `trip_grants` remains the IP free-tier table.

## Named secrets for money rails

| Name | Purpose | Fail-closed if missing |
| --- | --- | --- |
| `PIKA_CLABE_KEY_VERSION` | e.g. `v1` | payout profile + SPEI instructions |
| `PIKA_CLABE_KEY_V1` | 32-byte key, base64 | same |
| `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET` + `STRIPE_PRICE_*` | SaaS checkout | manual pending intent |
| `PIKA_WHATSAPP_PROVIDER` + `PIKA_WHATSAPP_TOKEN` | reminder automation | manual `wa.me` only |
| `PIKA_SUPPLIER_PAYABLES=on` | P2 bookkeeping UI | off; no STP/VCC/PAC |

Never put live keys in git. Rotate access codes after the public `/ops` exposure (the migration deactivates existing rows).

## Auth redirect URLs in GoTrue (Self-Hosted Supabase)

Configure your self-hosted Supabase GoTrue / Auth instance:

- `GOTRUE_SITE_URL` / `SITE_URL`: `https://pika.mx`
- `GOTRUE_URI_ALLOW_LIST` / `ADDITIONAL_REDIRECT_URLS`:
  - `https://pika.mx/*`
  - `https://pika.mx/auth/callback`
  - `https://pika.mx/reset`
  - `https://www.pika.mx/*`
  - `http://127.0.0.1:3000/*`
  - `http://127.0.0.1:3000/auth/callback`
  - `http://127.0.0.1:3000/reset`
  - `http://localhost:3000/*`
  - `http://localhost:3000/auth/callback`
  - `http://localhost:3000/reset`

## Netlify Environment Variables

Configure the following environment variables in the Netlify site dashboard / `netlify.toml` (without committing secrets to git):

| Environment Variable | Description / Target |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public URL of self-hosted Supabase instance |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public anon key for client RPC calls |
| `SUPABASE_SERVICE_ROLE` | Service-role secret key (server-side only) |
| `NEXT_PUBLIC_SITE_URL` | Canonical public site URL (e.g. `https://pika.mx`) |
| `PIKA_ALLOWED_ORIGINS` | Optional extra allowed CORS origins (e.g. `https://pika.mx,https://www.pika.mx`) |
| `PIKA_CLABE_KEY_VERSION` | Active CLABE encryption key version (`v1`) |
| `PIKA_CLABE_KEY_V1` | 32-byte AES-256-GCM key encoded as base64 |
| `STRIPE_SECRET_KEY` | Stripe secret key (`sk_live_...` or `sk_test_...`) |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret (`whsec_...`) |
| `STRIPE_PRICE_DESPEGUE_MONTH` | Stripe recurring Price ID for Despegue Monthly |
| `STRIPE_PRICE_DESPEGUE_YEAR` | Stripe recurring Price ID for Despegue Annual |
| `STRIPE_PRICE_CORREDOR_MONTH` | Stripe recurring Price ID for Corredor Monthly |
| `STRIPE_PRICE_CORREDOR_YEAR` | Stripe recurring Price ID for Corredor Annual |
| `STRIPE_PRICE_FLOTA_MONTH` | Stripe recurring Price ID for Flota Monthly |
| `STRIPE_PRICE_FLOTA_YEAR` | Stripe recurring Price ID for Flota Annual |
| `PIKA_WHATSAPP_PROVIDER` | WhatsApp provider identifier (if configured) |
| `PIKA_WHATSAPP_TOKEN` | WhatsApp API authentication token |
| `PIKA_SUPPLIER_PAYABLES` | Supplier payable module toggle (`off` default) |
| `PIKA_COLLECTION_PROVIDER` | Collection provider toggle (`off` default) |
| `BUILD_SHA` | Git commit SHA of the current build (for `/api/health`) |
