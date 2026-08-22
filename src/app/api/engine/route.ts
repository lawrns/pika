import { runEngine } from "@/lib/engine/run";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/** Non-streaming SSE-free engine run. Netlify Lambda can't stream SSE over
 *  HTTP/2 reliably (transport resets mid-stream). This returns a JSON
 *  { quoteId, ms, traces } once the engine completes. */
export async function POST(req: Request) {
  const { message } = await req.json().catch(() => ({ message: "" }));
  if (!message || typeof message !== "string" || message.trim().length < 10) {
    return new Response(JSON.stringify({ error: "message too short" }), { status: 400 });
  }
  const t0 = Date.now();
  try {
    const { quoteId } = await runEngine(message.trim());
    return Response.json({ quoteId, ms: Date.now() - t0 });
  } catch (e) {
    const msg = String(e instanceof Error ? e.message : e);
    // don't leak secrets; just surface the class
    return new Response(JSON.stringify({ error: "engine_failed", detail: msg.slice(0, 300) }), { status: 500 });
  }
}
