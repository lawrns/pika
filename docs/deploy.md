# Deploy notes (do not run from this worktree as production)

This isolated worktree must not deploy, apply production migrations, or touch Linear.

When a human operator promotes a build:

1. Commit SHA recorded (this repo).
2. `npm run build && npm test && npm run lint`.
3. Apply `supabase/migrations/*.sql` to **staging** Postgres first; run `scripts/verify-migration.sql`.
4. Netlify env: same names as `.env.example`. Missing Stripe/CLABE/WhatsApp keys fail closed and are visible in the UI.
5. Canary production only after staging evidence: signup, quote→hub, public `/t/:token`, SPEI receipt, operator activation.
6. Record Netlify deploy ID, DB timestamps, and delete the test tenant.

Outbound payout rails stay off. Do not enable `PIKA_SUPPLIER_PAYABLES` without a named partner contract.
