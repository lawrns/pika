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

## Auth redirect URLs in GoTrue

Allow `https://pika.mx/auth/callback` and local `http://127.0.0.1:3000/auth/callback`.
