# CONTEXT.md — PIKA glossary

Canonical vocabulary for the PIKA product surface. Implementation-free.

## Terms

- **Cotización (Quotation)** — a researched, evidenced travel decision package: 3 options (lowest / best_value / smoothest), each with flight legs, stay, total landed cost, caveats, and confidence labels. NOT a booking. PIKA never transacts; the agency books.
- **Opción (Option)** — one alternative inside a cotización. Canonical labels: `lowest`, `best_value`, `smoothest`. UI copy may translate ("Menor costo aceptable", "Mejor valor ★", "Más fluido") but labels stay canonical in code/DB.
- **Evidencia (Evidence)** — a claim + source URL + capture timestamp + method (`checkout` > `live_screen` > `cached` > `estimate`). Every material number shown to a client MUST have an evidence row or be labeled indicative.
- **Trazas (Decision traces)** — append-only log of each agent step (input keys, output keys, confidence, duration). The compounding asset. Never deleted.
- **Motor (Engine)** — the 6-agent pipeline: brief → route → airfare → lodging → landed_cost → risk. Client-facing name: "el motor".
- **Dossier** — the client-facing rendered page of a cotización. Mobile-first, ES/EN.
- **Confianza (Confidence)** — per-claim label derived from method. Never numeric in client UI; badge text only.
- **Asesor (Advisor)** — a human travel advisor at an agency who reads quotes and sells the trip. The seat that PIKA bills per-active-user.
- **Asiento de agencia (Agency seat)** — one active advisor's usage entitlement, included in a tier's base count; extra seats billed monthly.
- **Margen (Margin)** — **two distinct things, never conflated:** (1) **margen de venta** = the agency's profit on a trip they sell, which is 100% theirs, untouched by PIKA; (2) **markup de PIKA** = ×4 over PIKA's measured cost per quote, what PIKA charges the agency for engine usage. UI must make clear which is which. Never call the agency's trip margin "PIKA's margin."
- **Costo medido (Measured COGS)** — PIKA's actual cost per quote, verified: ≈ $0.65 (≈ $0.55 LLM + $0.10 egress). The ×4 markup is literally cost × 4 = $2.60, auditable. Not an invented number, and not "the margin."
- **Uso justo (Fair use)** — the included monthly quotation allowance for a tier (e.g. 600 for Corredor). Beyond it, quotes are billed per usage at the ×4 markup. Never charged for a quote that didn't complete.
- **Código de acceso (Access code)** — a credential issued to a real agency customer (not to a traveler) that unlocks unlimited/additional quotes for that agency's advisors. It is a B2B entitlement, never a consumer "pay-per-trip" token.
- **Lead de asesor (Advisor lead)** — a B2C traveller who hit the free-tier cap and asked a human advisor to finish; captured (destination + voluntary contact) and routed to an agency. This is how the free B2C run becomes money/opportunity, not a dead end.
- **Cotización degradada (Degraded quote)** — a quote built from a conservative indicative fallback because one or more engine agents failed (ADR-0007). It is complete and honest, labeled wide, never an empty result; and it is NOT a "no match."
- **CTA primario (Primary CTA)** — exactly one verb phrase site-wide: "Cotiza tu viaje gratis" (lime pill). Secondary actions are ghost buttons. No competing verbs ("Ver motor", "Empezar").

## Anti-glossary (never user-facing)

- Rolly, Hermes, DeepSeek model ids, Supabase, OpenRouter — internal infrastructure names never appear in UI copy.
