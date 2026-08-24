# ADR-0007 — Engine fail-back: a partial failure yields a complete, honest "degraded" quote (never empty)

**Status:** Accepted · **2026-08-23**

## Context

The engine is 6 LLM agents over DeepSeek v4-flash, which returns empty/truncated content
a large fraction of the time (~1/3 in direct tests). When the airfare or lodging agent
failed, `step()` fell back to `{}`, `structures` was empty, and the pipeline threw
`engine_incomplete` or returned a **"no matches"** — handing the customer a dead end while
the engine cost was spent. Worse, the free-trip guardrail consumed the allowance on that
same failed run (now fixed by ADR-0005).

## Decision

- **Never return an empty quote because a model call hiccuped.** When the airfare or
  lodging agent fails, fill a **conservative indicative fallback band** (wide ranges,
  `confidence: 0.4`, always labeled estimate) so the quote still completes.
- **"Degraded" is distinct from "no match".** The quote is marked `degraded` in the result
  and each option carries an honest caveat: *"Estimación amplia: un agente del motor no
  respondió; confirma la cifra con tu asesor."* The UI can surface a degraded banner.
- **Genuine no-match is preserved**, not masked: if the airfare agent *ran fine* and
  returned empty structures, that is a real "no match" (recoverable, with alternatives) —
  a fallback is only applied when the agent *failed*.
- Fail-closed money math already lives in `determinePackages` (deterministic, never the
  LLM), and the fallback band feeds it with real numbers so packages are still arithmetic.

## Consequences

- A single flaky model call can no longer produce an empty quote or a false "no matches".
- The product honors "we never charge for research that didn't complete": a degraded
  quote is a real deliverable; a true failure still costs the visitor nothing (ADR-0005).
- Debugging stays honest: `decision_traces` record the failure as well as the fallback.
