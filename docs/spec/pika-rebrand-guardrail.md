# PIKA (formerly TRAZA) — Rebrand + Free-Tier Guardrail Spec

**Date:** 2026-08-23 · **Status:** Approved direction (user directive) · **Branch:** `pika` off `main@dce107f8`

## 1. Goal

The travel product built as **TRAZA** becomes **PIKA**, tagline **"Pica y Viaja"**.
pika.mx serves it in prod. Everything on pika.mx — site, env, deploys — is fully
replaced by the traza build. The previous pika.mx site ("Pika - Payment App" Vite
SPA) is archived, never deleted.

## 2. Diagnosis snapshot (2026-08-23, pre-work)

| Fact | Value |
|---|---|
| Traza repo | `/mnt/postgres_data/traza/web`, git, NO remote |
| Live site | traza-mx.netlify.app, deploy 6a8a4cdc ready, HEAD `dce107f8` |
| Deploy model | CLI artifact deploys from this host (`netlify deploy --build`) |
| Site env | NEXT_PUBLIC_SUPABASE_URL = quick-tunnel URL; PUBLISHABLE_KEY; OPENROUTER_API_KEY; SUPABASE_SERVICE_ROLE (secret) |
| DB | docker `supabase_db_traza` :6422, API :6421, exposed via ephemeral cloudflared quick-tunnel |
| Engine | 6-agent OpenRouter/deepseek-v4-flash pipeline → deterministic cost math → Supabase persist |
| pika.mx DNS | Registered to Laurence @ HOSPEDANDO.MX (created 2025-11-01, exp 2026-11-01), NS `ns401/402.controldns.mx` are DEAD → SERVFAIL |
| Old pika sites | Netlify `pika-mx` (Vite SPA "Pika - Payment App", July deploy) + `pika-frontend` (same SPA, Feb) — both no custom domain |

**Critical fragility found:** prod engine depends on an *ephemeral* quick-tunnel
URL baked/env'd at build time. Tunnel restart ⇒ new URL ⇒ prod engine dead until
redeploy. Out of scope today but recorded.

## 3. Brand surface changes

- Wordmark: TRAZA → **PIKA** (nav logo, footer line)
- Tagline: **"Pica y Viaja"** — hero H1 support line + meta description
- metadataBase: `https://trazar.mx` → `https://pika.mx`
- Copy: product name references only. The travel voice, structure, pages,
  design system stay untouched (authored design is a hard constraint).
- Internal identifiers (DB tables, agent names, `TRAZA_MODEL`, decision traces)
  unchanged — internal infra names never appear in UI copy anyway (CONTEXT.md rule).

## 4. Free-trier guardrail: 1 free trip per IP, SaaS-consumer codes unlock more

### Product rules

R1. Every visitor gets **exactly one free engine run per IP address** (lifetime,
    not rolling window). No signup, no email.
R2. After the free trip, further runs require an **access code** held by real
    paying SaaS consumers (agencies plan).
R3. A code grants unlimited trips while active; agency owners can issue them to
    their own staff (v1: codes seeded/managed by us in /ops).
R4. Invalid/exhausted codes fail closed with honest copy. Rate-limit code attempts
    (10/hour/IP) against brute force.
R5. Fail-closed: if grant bookkeeping errors AFTER a run starts, the quote still
    completes and is delivered — we never eat a customer's completed work, but the
    next attempt from that IP will be blocked unless a valid code was supplied.

### Data model (Supabase, service-role only; no anon policies)

```sql
create table if not exists public.trip_grants (
  ip           text primary key,          -- client IP at first successful run
  free_used_at timestamptz not null default now(),
  runs_total   int not null default 1,
  last_run_at  timestamptz,
  user_agent   text
);
create table if not exists public.access_codes (
  id          uuid primary key default gen_random_uuid(),
  code        text unique not null,       -- e.g. PIKA-XXXX-XXXX
  label       text,                       -- who it belongs to
  active      boolean not null default true,
  max_ips     int not null default 25,    -- seat ceiling for shared-code abuse
  used_ips    text[] not null default '{}',
  created_at  timestamptz not null default now(),
  last_used_at timestamptz
);
alter table public.trip_grants enable row level security;
alter table public.access_codes enable row level security;
```

### Enforcement point

Single choke function `checkAndRecordRun(ip, code?)` in `src/lib/guardrail.ts`,
called at the TOP of both `/api/engine` and `/api/engine/stream` before any LLM
call:

```
ip := x-forwarded-for[0] || x-nf-client-connection-ip || "unknown"
code normalized: trim, uppercase
if code present:
    lookup active code → miss ⇒ { ok:false, reason:"invalid_code" }
    ip in used_ips or len(used_ips)<max_ips ⇒ record ip+last_used, {ok:true}
    else { ok:false, reason:"code_exhausted" }
else:
    select trip_grants by ip
      none   ⇒ insert grant, return {ok:true, free:true}
      exists ⇒ { ok:false, reason:"free_used", freeUsedAt }
```

Race note: two concurrent first-runs from one IP can both pass a check-then-insert
(both get "free"). Accepted: PK on ip makes second insert fail → mapped to
`free_used`. Insert-conflict path returns blocked.

Responses:
- `402 { error:"payment_required", reason:"free_used", freeUsedAt }`
- `402 reason:"invalid_code"` / `"code_exhausted"`
- `429` on code brute-force guard (in-memory per-instance map, v1)

### UX when blocked (engine-console)

After terminal event `{type:"blocked", reason}` the console shows:
- headline "Tu viaje gratis ya voló ✈️"
- body: one free trip per connection; agencies/consumers unlock with their code
- input: `Código de acceso` + button "Desbloquear" → retries with code attached
- invalid code inline error, honest, no dark patterns.

### Code distribution (v1)

Codes seeded into `access_codes` (PIKA-XXXX-XXXX format, crypto-random). Visible
only in /ops console (which already exists) so support can read them out to real
consumers. /ops gains a "Access codes" panel listing code/label/active/used/max.

## 5. Deployment topology

1. Branch `pika` in local repo (no remote exists).
2. Build locally with `.env.production.local`: tunnel URL + keys (bake model).
3. Create Netlify env on `pika-mx` site: same 4 vars as traza-mx production values.
4. `netlify deploy --site pika-mx --build --prod --json` from branch checkout;
   record SHA + deploy id.
5. DNS: create zone `pika.mx` on Netlify (Netlify DNS), add `pika.mx` apex +
   `www` to site pika-mx, then **Laurence flips NS at HOSPEDANDO.MX to
   `dns1.p0N.nlsn.dev` / `dns2.p0N.nlsn.dev`** (exact values from zone create —
   single manual step, founder-owned).

## 6. Acceptance gates (all must pass)

A1. pika-mx.netlify.app serves PIKA brand + tagline; old payment-app content gone.
A2. Fresh-IP engine run succeeds end-to-end on PROD (done event + quote page 200).
A3. Second run same IP → HTTP 402/blocked event, honest UX shown.
A4. Wrong code → invalid_code. Valid code → run succeeds; grant recorded.
A5. Old sites preserved: pika-mx prior deploy reachable by id; mirror zip stored.
A6. Env on pika-mx == traza-mx (all four vars).
A7. No regression of cache/reveal fixes (force-dynamic intact, reveal progressive).
