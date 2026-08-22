"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

const AGENTS = [
  ["brief", "leyendo el mensaje"],
  ["route", "evaluando aeropuertos y tránsito"],
  ["airfare", "estructurando vuelos y bandas"],
  ["lodging", "resolviendo la estadía larga"],
  ["landed_cost", "armando costo total"],
  ["risk", "revisando conexiones y documentos"],
] as const;

const EXAMPLES = [
  "Pareja de Monterrey a Tokio, del 3 al 24 de abril de 2027, vuelo y hotel, sin escalas en EUA",
  "Familia de 4 de Guadalajara a Madrid, 10 de julio al 8 de agosto de 2027, apartamento",
  "Pareja de Chihuahua a Buenos Aires, 5 al 25 de octubre de 2026, mejor valor",
];

type Phase = { status: "idle" | "running" | "error"; done: boolean[]; active: number };

export default function EngineConsole() {
  const [message, setMessage] = useState(
    "Pareja de Chihuahua a París, del 20 de septiembre al 1 de diciembre de 2026, vuelo y hotel, lo mejor."
  );
  const [phase, setPhase] = useState<Phase>({ status: "idle", done: AGENTS.map(() => false), active: -1 });
  const [timings, setTimings] = useState<(number | null)[]>(AGENTS.map(() => null));
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function run() {
    if (phase.status === "running") return;
    if (message.trim().length < 10) { setError("Cuéntame un poco más del viaje."); return; }
    setError(null);
    setPhase({ status: "running", done: AGENTS.map(() => false), active: 0 });
    setTimings(AGENTS.map(() => null));

    try {
      const res = await fetch("/api/engine/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let quoteId: string | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const parts = buf.split("\n\n");
        buf = parts.pop() ?? "";
        for (const part of parts) {
          const line = part.split("\n").find((l) => l.startsWith("data: "));
          if (!line) continue;
          const ev = JSON.parse(line.slice(6));
          if (ev.type === "agent_start") {
            const idx = AGENTS.findIndex(([a]) => a === ev.agent);
            setPhase((p) => ({ ...p, active: idx }));
          } else if (ev.type === "agent_done") {
            const idx = AGENTS.findIndex(([a]) => a === ev.agent);
            setPhase((p) => {
              const d = [...p.done]; d[idx] = true;
              return { ...p, done: d, active: Math.min(idx + 1, AGENTS.length - 1) };
            });
            setTimings((t) => { const n = [...t]; n[idx] = ev.trace?.ms ?? null; return n; });
          } else if (ev.type === "done") {
            quoteId = ev.quoteId;
          } else if (ev.type === "error") {
            throw new Error(ev.error);
          }
        }
      }

      setPhase({ status: "idle", done: AGENTS.map(() => true), active: -1 });
      if (quoteId) setTimeout(() => router.push(`/quote/${quoteId}`), 700);
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
      setPhase({ status: "error", done: AGENTS.map(() => false), active: -1 });
    }
  }

  return (
    <div className="console">
      <label htmlFor="traza-msg" style={{ display: "block", fontSize: "var(--fs-11)", letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--cream-muted)", marginBottom: 8 }}>
        Tu viaje en una frase
      </label>
      <textarea id="traza-msg" value={message} onChange={(e) => setMessage(e.target.value)} rows={3} disabled={phase.status === "running"} />
      <div className="chips-row">
        {EXAMPLES.map((x) => (
          <button key={x} className="chip-btn" disabled={phase.status === "running"} onClick={() => setMessage(x)}>
            {x.split(",")[0]}…
          </button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 12, marginTop: 14, alignItems: "center", flexWrap: "wrap" }}>
        <button onClick={run} disabled={phase.status === "running"} className="btn lime">
          {phase.status === "running" ? "Investigando…" : "Cotiza tu viaje gratis"}
        </button>
        <span style={{ fontSize: "var(--fs-11)", color: "var(--cream-muted)" }}>
          6 agentes · streaming en vivo · DeepSeek v4 flash vía OpenRouter · gratis, sin registro
        </span>
      </div>

      {error && (
        <div role="alert" style={{ marginTop: 14, padding: 12, border: "1px solid rgba(255,92,53,.5)", borderRadius: 10, color: "#ffb39d", background: "rgba(255,92,53,.1)" }}>
          {error}
        </div>
      )}

      {(phase.status === "running" || phase.done.some(Boolean)) && (
        <div style={{ marginTop: 16 }} aria-live="polite">
          {AGENTS.map(([agent, doing], i) => {
            const done = phase.done[i];
            const active = phase.status === "running" && phase.active === i && !done;
            return (
              <div key={agent} className={`step-line ${done ? "done" : active ? "active" : ""}`}>
                <span className="tick">{done ? "✓" : active ? <span className="spinner" /> : "·"}</span>
                <span style={{ minWidth: 100, fontWeight: 600 }}>{agent}</span>
                <span style={{ fontSize: "var(--fs-115)" }}>{doing}</span>
                {timings[i] != null && <span style={{ marginLeft: "auto", fontSize: "var(--fs-11)", color: "rgba(255,255,255,0.5)" }}>{timings[i]}ms</span>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
