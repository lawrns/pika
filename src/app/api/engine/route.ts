import { runEngine } from "@/lib/engine/run";
import { checkRun, commitRun, extractIp, guardrailResponse } from "@/lib/guardrail";
import { MAX_ENGINE_MESSAGE_CHARS, shouldCommitGrant, tooLongMessage } from "@/lib/viajaos/request-limits";
import { forbidUnlessSameOrigin } from "@/lib/viajaos/origin";
import { attachQuoteToAgency, engineAccessDecision } from "@/lib/viajaos/engine-access";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/** Non-streaming SSE-free engine run. Netlify Lambda can't stream SSE over
 *  HTTP/2 reliably (transport resets mid-stream). This returns a JSON
 *  { quoteId, ms, traces } once the engine completes. */
export async function POST(req: Request) {
  const denied = forbidUnlessSameOrigin(req);
  if (denied) return denied;
  const body = await req.json().catch(() => ({} as Record<string, unknown>));
  const message = typeof body.message === "string" ? body.message : "";
  if (!message || message.trim().length < 10) {
    return new Response(JSON.stringify({ error: "message too short" }), { status: 400 });
  }
  if (tooLongMessage(message) || message.length > MAX_ENGINE_MESSAGE_CHARS) {
    return new Response(JSON.stringify({ error: "message too long" }), { status: 413 });
  }
  // PIKA free-tier guardrail: 1 free trip per IP; access codes unlock more.
  // Read-only gate (ADR-0005): a failed run must never consume the allowance.
  const code = typeof body.code === "string" ? body.code : undefined;
  const access = await engineAccessDecision();
  if (access.kind === "entitlement_required") {
    return Response.json({ error: "entitlement_required" }, { status: 402 });
  }
  const membership = access.kind === "allowed" ? access : null;
  const g = membership ? null : await checkRun(req, code);
  if (g && !g.ok) return guardrailResponse(g.reason, ("lastQuoteId" in g ? g.lastQuoteId : undefined));
  const t0 = Date.now();
  try {
    const result = await runEngine(message.trim(), undefined, extractIp(req));
    if (!result.noMatch) {
      if (membership) await attachQuoteToAgency(result.quoteId, membership.agencyId);
      else if (g?.ok) await commitRun(req, { free: g.free, code: g.code, quoteId: result.quoteId });
    }
    if (result.noMatch) {
      return Response.json({ noMatch: result.noMatch, ms: Date.now() - t0 });
    }
    if (!shouldCommitGrant(result) && result.noMatch) {
      return Response.json({ noMatch: result.noMatch });
    }
    return Response.json({ quoteId: result.quoteId, ms: Date.now() - t0 });
  } catch (e) {
    const msg = String(e instanceof Error ? e.message : e);
    // don't leak secrets; just surface the class
    return new Response(JSON.stringify({ error: "engine_failed", detail: msg.slice(0, 300) }), { status: 500 });
  }
}
