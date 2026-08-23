import { runEngine } from "@/lib/engine/run";
import type { Trace } from "@/lib/engine/llm";
import { checkAndRecordRun, extractIp } from "@/lib/guardrail";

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
  const body = await req.json().catch(() => ({}) as Record<string, unknown>);
  const message = typeof body.message === "string" ? body.message : "";
  if (!message || message.trim().length < 10) {
    return new Response(JSON.stringify({ error: "message too short" }), { status: 400 });
  }
  // PIKA free-tier guardrail: 1 free trip per IP; access codes unlock more.
  // Denied BEFORE any LLM work (R5: never destroy started customer work).
  // Stream shape: a blocked request is an explicit terminal NDJSON event so the
  // console can render the unlock UX without breaking the streaming protocol.
  const g = await checkAndRecordRun(
    req,
    typeof body.code === "string" ? body.code : undefined
  );
  if (!g.ok) {
    const enc0 = new TextEncoder();
    const blockedStream = new ReadableStream({
      start(c) {
        c.enqueue(enc0.encode(JSON.stringify({ type: "blocked", reason: g.reason, ...(g.reason === "free_used" && g.lastQuoteId ? { quoteId: g.lastQuoteId } : {}) }) + "\n"));
        c.enqueue(enc0.encode(JSON.stringify({ type: "eof" }) + "\n"));
        c.close();
      },
    });
    return new Response(blockedStream, {
      headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const enc = new TextEncoder();
  let closed = false;
  let finished = false;
  const stream = new ReadableStream({
    async start(controller) {
      let readyQuoteId: string | null = null;
      const send = (obj: unknown) => { if (!closed) controller.enqueue(enc.encode(JSON.stringify(obj) + "\n")); };
      const keepalive = setInterval(() => {
        if (!finished) send(readyQuoteId ? { type: "tick", t: Date.now(), quoteId: readyQuoteId } : { type: "tick", t: Date.now() });
      }, 6000);
      const end = (obj: unknown) => { if (finished) return; finished = true; clearInterval(keepalive); send(obj); send({ type: "eof" }); closed = true; try { controller.close(); } catch { /* done */ } };
      const t0 = Date.now();

      const watchdog = new Promise<"timeout">((resolve) => {
        setTimeout(() => resolve("timeout"), ENGINE_BUDGET_MS);
      });

      const runP = (async () => {
        const onTrace = (t: Trace) => send({ type: "agent", agent: t.agent, ms: t.ms, confidence: t.confidence });
        const res = await runEngine(message.trim(), onTrace, extractIp(req), (qid) => { readyQuoteId = qid; });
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
