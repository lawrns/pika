import { runEngine } from "@/lib/engine/run";
import { checkAndRecordRun, extractIp, guardrailResponse } from "@/lib/guardrail";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/** Non-streaming SSE-free engine run. Netlify Lambda can't stream SSE over
 *  HTTP/2 reliably (transport resets mid-stream). This returns a JSON
 *  { quoteId, ms, traces } once the engine completes. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}) as Record<string, unknown>);
  const message = typeof body.message === "string" ? body.message : "";
  if (!message || message.trim().length < 10) {
    return new Response(JSON.stringify({ error: "message too short" }), { status: 400 });
  }
  // PIKA free-tier guardrail: 1 free trip per IP; access codes unlock more.
  const g = await checkAndRecordRun(req, typeof (body as Record<string, unknown>).code === "string" ? String((body as Record<string, unknown>).code) : undefined);
  if (!g.ok) return guardrailResponse(g.reason);
  const t0 = Date.now();
  try {
    const { quoteId } = await runEngine(message.trim(), undefined, extractIp(req));
    return Response.json({ quoteId, ms: Date.now() - t0 });
  } catch (e) {
    const msg = String(e instanceof Error ? e.message : e);
    // don't leak secrets; just surface the class
    return new Response(JSON.stringify({ error: "engine_failed", detail: msg.slice(0, 300) }), { status: 500 });
  }
}
