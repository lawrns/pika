import { runEngine } from "@/lib/engine/run";
import type { Trace } from "@/lib/engine/llm";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/** Netlify's gateway idles any sync function that sends no bytes for ~30s, and
 *  its Lambda runtime cannot flush a true text/event-stream over HTTP/2.
 *  So we stream NDJSON: a keepalive {type:"tick"} every 6s keeps the gateway
 *  open while the engine runs, per-agent {type:"agent"} lines stream progress,
 *  and the final {type:"done", quoteId} tells the client where to navigate.
 *  runEngine persists the quote (single row) — no pre-created stub needed. */
export async function POST(req: Request) {
  const { message } = await req.json().catch(() => ({ message: "" }));
  if (!message || typeof message !== "string" || message.trim().length < 10) {
    return new Response(JSON.stringify({ error: "message too short" }), { status: 400 });
  }

  const enc = new TextEncoder();
  let closed = false;
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => { if (!closed) controller.enqueue(enc.encode(JSON.stringify(obj) + "\n")); };
      const keepalive = setInterval(() => send({ type: "tick", t: Date.now() }), 6000);
      const t0 = Date.now();
      try {
        const onTrace = (t: Trace) => send({ type: "agent", agent: t.agent, ms: t.ms, confidence: t.confidence });
        const res = await runEngine(message.trim(), onTrace);
        send({ type: "done", quoteId: res.quoteId, ms: Date.now() - t0 });
      } catch (e) {
        send({ type: "error", error: String(e instanceof Error ? e.message : e).slice(0, 300) });
      } finally {
        clearInterval(keepalive);
        if (!closed) send({ type: "eof" });
        closed = true;
        try { controller.close(); } catch { /* already closed */ }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache",
      "X-Accel-Buffering": "no",
    },
  });
}
