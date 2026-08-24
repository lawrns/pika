# ADR-0004 — Pricing: per-active-asesor seat + per-quote overage, value-priced tiers

**Status:** Accepted · **2026-08-23**

## Context

The previous pricing ("Despegue $149 / Corredor $449 / Flota $1199", "×4 markup") had
three flaws:
1. **Math bug** — the ×4 markup was applied to the $0.55 LLM cost only, ignoring the
   $0.10 egress around it. Real markup was 3.4×, not 4×. The claim "×4, sin letra chica"
   was not literally true.
2. **Hidden cost** — `infraPerMonthUsd: 60` was passed into the pricing component but
   never rendered. The "$60/mo platform" line item wasn't in any table, contradicting the
   "no fine print" promise.
3. **Wrong value metric** — units (quotes/seat) were mixed and unstated. PIKA cannot see
   the agency's sale (the agency owns the CRM), so pricing on "% of closed margin" is
   unmeasurable; per-quote alone disincentivises agency volume (they'd throttle); a pure
   per-seat fee ignored usage entirely.

## Decision

Price on **per-active-asesor seat + per-quote overage**, with tiers priced on value, and
the ×4 markup used honestly as the *usage* accounting floor — not as the anchor:

- **COGS per quote measured & verifiable:** ≈ $0.65 (≈ $0.55 LLM + $0.10 egress).
- **Quote-usage overage = cost × 4 = $2.60** — literally 4×, auditable.
- **Monthly fee** covers platform infrastructure (~$60/mo), SLA-backed support, and
  white-label dossiers; each tier includes a set of active-asesor seats and a fair-use
  quotation allowance.
- **Extra seat = $30/mo.** Overage quotes = $2.60 each. Both explicitly rendered.
- **Tiers:** Despegue $149 (3 seats · 45 quotes/mo) · Corredor $449 (15 seats ·
  600 fair-use quotes/mo, + auto-monitor, WhatsApp alerts, API/webhooks, multi-corredor,
  SLA 99.5%) · Flota $1199 (unlimited seats, volume rate-limit, fine-tuned model, SSO,
  white-label, SLA 99.9%). Annual −17% (2 months free).

## Consequences

- The "margen" word is now unambiguous: the agency's **sale margin** is 100% theirs;
  PIKA's **markup** is ×4 on measured quote cost. Both are stated on the pricing page.
- Volume overages are the honest ×4 floor; the tiers' value is in seats + SLA + features,
  not in cost-plus gymnastics. When the model gets cheaper, PIKA's *margin* grows — the
  ×4 overage floor stays the same for the customer.
- A quote that did not complete is never billed or counted against fair use (see ADR-0005).
