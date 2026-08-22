# ADR 0001 — Typography: Inter-dominant hierarchy, Fraunces display-only

Date: 2026-08-22 · Status: accepted

## Context
Three families (Fraunces serif + Inter + IBM Plex Mono) competed at similar sizes/weights across the site. Result: mixed-font look that reads unfinished — headings serif, some labels serif, body sans, evidence mono, with no consistent scale relationship.

## Decision
- **Inter** is the only UI family: body, nav, buttons, cards, table content, forms.
- **Fraunces** appears ONLY in `h1.display`, section `.h2` headlines, and the thesis quote — always ≥28px, always weight 600+.
- **IBM Plex Mono** ONLY for data/evidence artifacts: timestamps, prices in chips, agent trace lines, badges.
- Type scale tokenized (--fs-*); nothing below 11px except mono badges.

## Consequences
- Mixed-font criticism resolved by rule, not taste: any new component has exactly one family choice per role.
- Serif becomes a brand signature (headlines) rather than noise.
