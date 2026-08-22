# ADR 0002 — One primary CTA site-wide

Date: 2026-08-22 · Status: accepted

## Context
Pages carried competing CTAs ("Ver demo París", "Abrir el motor", "Empezar con X", "Ver precios") with equal visual weight. No single conversion path; the booking/quote action was not obvious.

## Decision
- Exactly ONE primary CTA verb site-wide: **"Cotiza tu viaje gratis"** (lime pill, arrow).
- Appears: nav (compact), home hero, after each major home section, /producto end, /precios end, sticky mobile bottom bar on marketing pages.
- All other actions are `.btn.ghost` (outline). Tier CTAs on /precios keep their labels but inherit ghost styling except the featured tier.
- The CTA always scrolls/links to `#consola` (the live engine) — the product IS the conversion.

## Consequences
- Conversion path unambiguous; analytics can track one event.
- New pages must not invent new primary verbs.
