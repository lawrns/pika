# Pika — AI Assistant Context

Pika is the SPEI/CoDi payments rail (Mexican bank transfers) for the fyves portfolio: Node/Express backend (`backend/`), Vite/React frontend (`frontend/`).

## Portfolio status / money path

Per cofounder/MONEY-PHILOSOPHY.md (2026-07-12): pika is a **shared rail** (SPEI), not a fast-money product — keep secure and honest, minimal investment; cobros is its first paying consumer. Merged 2026-07-12: PR #4 (webhook schema drift fix + auth/idempotency guards) and PR #6 (real wallet balance, no hardcoded $0). Money paths (webhooks, credits, balances) are P0 and fail-closed. Verify locally: `cd backend && npm run check && npm run lint` (CI offline).
