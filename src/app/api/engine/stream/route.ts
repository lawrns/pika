import { runEngine } from "@/lib/engine/run";
import type { Trace } from "@/lib/engine/llm";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/** Netlify's gateway idles any sync function that sends no bytes for ~30s, and
 *  its Lambda runtime cannot flush a true text/event-stream over HTTP/2.
 *  So we stream NDJSON: a keepalive {type:"tick"} every 6s keeps the gateway
 *  open while the engine runs, per-agent {type:"agent"} lines stream progress,
 *  then an explicit terminal event so the client NEVER has to guess:
 *    - {type:"done", quoteId}            → success, navigate
 *    - {type:"no_match", reason, hint}   → recoverable no match, offer alternatives
 *    - {type:"timeout"}                  → engine exceeded budget (cold Lambda)
 *    - {type:"error", error}             → real failure
 *  A hard watchdog races the engine so a killed Lambda surfaces as "timeout"
 *  (client can retry) rather than a silent stream end. */
const ENGINE_BUDGET_MS = 120000; // Netlify Pro sync now allows 300s; give the engine headroom

export async function POST(req: Request) {
  const { message } = await req.json().catch(() => ({ message: "" }));
  if (!message || typeof message !== "string" || message.trim().length < 10) {
    return new Response(JSON.stringify({ error: "message too short" }), { status: 400 });
  }

  const enc = new TextEncoder();
  let closed = false;
  let finished = false;
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => { if (!closed) controller.enqueue(enc.encode(JSON.stringify(obj) + "\n")); };
      const keepalive = setInterval(() => { if (!finished) send({ type: "tick", t: Date.now() }); }, 6000);
      const end = (obj: unknown) => { if (finished) return; finished = true; clearInterval(keepalive); send(obj); send({ type: "eof" }); closed = true; try { controller.close(); } catch { /* done */ } };
      const t0 = Date.now();

      const watchdog = new Promise<"timeout">((resolve) => {
        setTimeout(() => resolve("timeout"), ENGINE_BUDGET_MS);
      });

      const runP = (async () => {
        const onTrace = (t: Trace) => send({ type: "agent", agent: t.agent, ms: t.ms, confidence: t.confidence });
        const res = await runEngine(message.trim(), onTrace);
        if (res.noMatch) {
          end({ type: "no_match", reason: res.noMatch.reason, hint: res.noMatch.hint });
        } else {
          end({ type: "done", quoteId: res.quoteId, ms: Date.now() - t0 });
        }
      })();

      try {
        const winner = await Promise.race([runP.then(() => "done" as const), watchdog]);
        if (winner === "timeout") end({ type: "timeout" });
      } catch (e) {
        end({ type: "error", error: String(e instanceof Error ? e.message : e).slice(0, 300) });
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
