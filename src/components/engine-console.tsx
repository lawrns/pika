"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Trace = { agent: string; action: string; ms: number; confidence: number | null };

const AGENTS = [
  ["brief", "leyendo el mensaje"],
  ["route", "evaluando aeropuertos y tránsito"],
  ["airfare", "estructurando vuelos y bandas"],
  ["lodging", "resolviendo la estadía larga"],
  ["landed_cost", "armando costo total"],
  ["risk", "revisando conexiones y documentos"],
];

const EXAMPLES = [
  "Pareja de Monterrey a Tokio, del 3 al 24 de abril de 2027, vuelo y hotel, sin escalas en EUA",
  "Familia de 4 de Guadalajara a Madrid, 10 de julio al 8 de agosto de 2027, apartamento",
  "Pareja de Chihuahua a Buenos Aires, 5 al 25 de octubre de 2026, mejor valor",
];

export default function EngineConsole() {
  const [message, setMessage] = useState(
    "Pareja de Chihuahua a París, del 20 de septiembre al 1 de diciembre de 2026, vuelo y hotel, lo mejor."
  );
  const [running, setRunning] = useState(false);
  const [stage, setStage] = useState(0); // 0..6
  const [traces, setTraces] = useState<Trace[]>([]);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function run() {
    if (running) return;
    if (message.trim().length < 10) { setError("Cuéntame un poco más del viaje."); return; }
    setRunning(true); setError(null); setTraces([]); setStage(1);
    // optimistic stage ticker so the wait never feels dead
    const ticker = setInterval(() => setStage((s) => (s < AGENTS.length ? s + 1 : s)), 9000);
    try {
      const res = await fetch("/api/engine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      clearInterval(ticker);
      setTraces(data.traces ?? []);
      setStage(AGENTS.length + 1);
      setTimeout(() => router.push(`/quote/${data.quoteId}`), 900);
    } catch (e) {
      clearInterval(ticker);
      setRunning(false); setStage(0);
      setError(String(e instanceof Error ? e.message : e));
    }
  }

  return (
    <div className="console">
      <label htmlFor="traza-msg" style={{ display: "block", fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--cream-muted)", marginBottom: 8 }}>
        Tu viaje en una frase
      </label>
      <textarea id="traza-msg" value={message} onChange={(e) => setMessage(e.target.value)} rows={3} disabled={running} />
      <div className="chips-row">
        {EXAMPLES.map((x) => (
          <button key={x} className="chip-btn" disabled={running} onClick={() => setMessage(x)} title={x}>
            {x.split(",")[0]}…
          </button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 12, marginTop: 14, alignItems: "center", flexWrap: "wrap" }}>
        <button onClick={run} disabled={running} className="btn lime">
          {running ? "Investigando…" : "Cotizar ↗"}
        </button>
        <span style={{ fontSize: 11, color: "var(--cream-muted)" }}>
          6 agentes · ~30–90 s · DeepSeek v4 flash vía OpenRouter · gratis, sin registro
        </span>
      </div>

      {error && (
        <div role="alert" style={{ marginTop: 14, padding: 12, border: "1px solid rgba(255,92,53,.5)", borderRadius: 10, color: "#ffb39d", background: "rgba(255,92,53,.1)" }}>
          {error}
        </div>
      )}

      {(running || traces.length > 0) && (
        <div style={{ marginTop: 16 }} aria-live="polite">
          {AGENTS.map(([agent, doing], i) => {
            const done = stage > i + 1 || traces.length > i;
            const active = running && stage === i + 1 && traces.length <= i;
            return (
              <div key={agent} className={`step-line ${done ? "done" : active ? "active" : ""}`}>
                <span className="tick">{done ? "✓" : active ? <span className="spinner" /> : "·"}</span>
                <span style={{ minWidth: 100, fontWeight: 600 }}>{agent}</span>
                <span style={{ fontSize: 11.5 }}>{done ? traces[i]?.action ?? doing : doing}</span>
                {traces[i] && <span style={{ marginLeft: "auto", fontSize: 11, color: "rgba(255,255,255,0.5)" }}>{traces[i].ms}ms</span>}
              </div>
            );
          })}
          {stage > AGENTS.length && (
            <div className="step-line done"><span className="tick">✓</span><span style={{ minWidth: 100, fontWeight: 600 }}>dossier</span><span style={{ fontSize: 11.5 }}>abriendo cotización…</span></div>
          )}
        </div>
      )}
    </div>
  );
}
