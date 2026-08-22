# CONTEXT.md — TRAZA glossary

Canonical vocabulary for the TRAZA product surface. Implementation-free.

## Terms

- **Cotización (Quotation)** — a researched, evidenced travel decision package: 3 options (lowest / best_value / smoothest), each with flight legs, stay, total landed cost, caveats, and confidence labels. NOT a booking.
- **Opción (Option)** — one alternative inside a cotización. Canonical labels: `lowest`, `best_value`, `smoothest`. UI copy may translate ("Menor costo aceptable", "Mejor valor ★", "Más fluido") but labels stay canonical in code/DB.
- **Evidencia (Evidence)** — a claim + source URL + capture timestamp + method (`checkout` > `live_screen` > `cached` > `estimate`). Every material number shown to a client MUST have an evidence row or be labeled indicative.
- **Trazas (Decision traces)** — append-only log of each agent step (input keys, output keys, confidence, duration). The compounding asset. Never deleted.
- **Motor (Engine)** — the 6-agent pipeline: brief → route → airfare → lodging → landed_cost → risk. Client-facing name: "el motor".
- **Dossier** — the client-facing rendered page of a cotización. Mobile-first, ES/EN.
- **Confianza (Confidence)** — per-claim label derived from method. Never numeric in client UI; badge text only.
- **CTA primario (Primary CTA)** — exactly one verb phrase site-wide: "Cotiza tu viaje gratis" (lime pill). Secondary actions are ghost buttons. No competing verbs ("Ver motor", "Empezar").

## Anti-glossary (never user-facing)

- Rolly, Hermes, DeepSeek model ids, Supabase, OpenRouter — internal infrastructure names never appear in UI copy.
