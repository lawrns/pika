# ADR-0005 — Guardrail is commit-on-success + B2C lead rail (free tier is acquisition, not a dead end)

**Status:** Accepted · **2026-08-23**

## Context

The original free-tier guardrail consumed the "1 free trip per IP" *before* the engine
ran (`checkAndRecordRun`). Three problems:
1. A run that ended in error/timeout/no-match **burned the free trip** — the visitor
   could never retry, and the engine cost was spent on nothing. Violates "never charged
   for research that didn't complete" (ADR-0004).
2. `checkAndRecordRun` also mutated *code* seat usage pre-run; a wasted code use.
3. The B2C free run had **no paid path**. After the cap, the traveller was told to "pedir
   un código a tu asesor" — but a traveller has no asesor. The funnel dead-ended with the
   visitor holding a quote and no way forward.

## Decision

- **Read-only gate, commit-on-success.** Split into `checkRun(req)` — which validates
  permission (free allowance or valid active code with free seat) and mutates nothing —
  and `commitRun(req, …)`, called *only after a quote is produced*.
- **Never consume on failure:** error/timeout/no-match => no grant, no code-seat use; the
  visitor (or agency) can retry. Trade-off accepted: two concurrent first-runs from one
  IP can both pass the read-only gate; the first success wins the grant, the second
  increments `runs_total`. COGS per quote is ~$0.65 — acceptable.
- **B2C lead rail.** A traveller at the cap is offered a **human-advisor handoff**: leave
  a destination + voluntary WhatsApp contact, stored as a `agency_lead` and shown in the
  /ops console for routing to an agency. This turns the free run into an *acquisition*
  asset instead of a dead end. The **access code** is relabeled as an agency-staff
  credential only (never a consumer pay-per-trip token).
- **Recovery anchor.** `trip_grants.last_quote_id` is written by `commitRun` on success,
  and the blocked event carries it — so if the response stream dies (Netlify gateway cut)
  after the quote was saved, the visitor still gets the "open your quote" link.

## Consequences

- The guardrail is now a *policy* gate, not a mutation gate; a failed run never costs
  anyone their allowance.
- The B2C funnel has a monetisation edge (leads → agencies) rather than a wall.
- Code semantics are unambiguous: seats for agency staff, recorded atomically via
  `pika_code_commit` only on success, seat ceiling enforced read-only pre-run.
