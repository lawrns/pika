# PIKA / ViajaOS

Agency OS on top of the existing PIKA quote engine: signup → 14-day/3-hub pilot → quote snapshot hub → SPEI collection into the agency's own account.

## Scripts

```bash
npm install
npm test          # Vitest contracts + domain
npm run lint
npm run build
npm run test:e2e  # Playwright (needs a built app + Chromium)
```

## Docs

- `docs/setup.md` — env, migrations, fail-closed keys
- `docs/deploy.md` — human promotion checklist (this worktree does not deploy)
- `docs/strategy/viajaos-cross-model-finalization.md` — product freeze

Migrations: `supabase/migrations/`. Verification: `scripts/verify-migration.sql` (never auto-run against production).
