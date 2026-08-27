"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const AGENTS = [
  ["brief", "Entendiendo tu viaje"],
  ["route", "Comparando rutas y escalas"],
  ["airfare", "Revisando vuelos y tarifas"],
  ["lodging", "Evaluando hospedaje"],
  ["landed_cost", "Calculando costo total"],
  ["risk", "Comprobando riesgos y documentos"],
] as const;

const EXAMPLES = [
  "Pareja de Ciudad de México a Madrid, del 5 al 12 de noviembre de 2026, vuelo y hotel, presupuesto total 90,000 MXN",
  "Familia de 4 de Guadalajara a París, del 10 al 24 de julio de 2027, apartamento, sin escala en EUA",
  "Una persona de Monterrey a Tokio, del 3 al 17 de abril de 2027, mejor valor, equipaje documentado",
];

type Stage = "idle" | "planning" | "creating" | "error";
type EngineTerminal =
  | { type: "done"; quoteId: string }
  | { type: "no_match"; reason?: string; hint?: string }
  | { type: "blocked"; reason?: string; quoteId?: string }
  | { type: "timeout" }
  | { type: "error"; error?: string };

export default function NuevoViaje() {
  const router = useRouter();
  const [message, setMessage] = useState(EXAMPLES[0]);
  const [stage, setStage] = useState<Stage>("idle");
  const [completed, setCompleted] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [readyQuoteId, setReadyQuoteId] = useState<string | null>(null);

  async function createTrip(quoteId: string) {
    setStage("creating");
    setError(null);
    try {
      const res = await fetch("/api/trips/from-quote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ quoteId }),
      });
      const json = await res.json().catch(() => ({} as Record<string, unknown>));
      if (!res.ok || typeof json.tripId !== "string") {
        setStage("error");
        const reason = String(json.error ?? "trip_failed");
        if (reason === "entitlement_required") setError("Tu cuenta todavía no tiene un piloto activo. Actívalo en Plan y vuelve a intentar.");
        else if (reason === "pilot_expired") setError("Tu piloto terminó. Elige un plan para seguir creando viajes.");
        else if (reason === "pilot_hub_cap") setError("Llegaste al límite del piloto. Elige un plan para crear más viajes.");
        else setError("La cotización quedó lista, pero no pudimos crear el viaje. Reintenta sin perder el trabajo.");
        return;
      }
      router.push(`/app/viajes/${json.tripId}`);
      router.refresh();
    } catch {
      setStage("error");
      setError("La cotización quedó lista, pero perdimos la conexión al crear el viaje. Reintenta sin perder el trabajo.");
    }
  }

  async function planTrip(e?: React.FormEvent<HTMLFormElement>) {
    e?.preventDefault();
    const brief = message.trim();
    if (brief.length < 20) {
      setError("Incluye origen, destino, fechas y cuántas personas viajan.");
      setStage("error");
      return;
    }

    setStage("planning");
    setCompleted([]);
    setError(null);
    setReadyQuoteId(null);

    let seenQuoteId: string | null = null;
    try {
      const res = await fetch("/api/engine/stream", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: brief }),
      });
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      const terminalRef: { current: EngineTerminal | null } = { current: null };
      const consume = (raw: string) => {
        const line = raw.trim();
        if (!line) return;
        let event: Record<string, unknown>;
        try {
          event = JSON.parse(line) as Record<string, unknown>;
        } catch {
          return;
        }
        if (event.type === "agent" && typeof event.agent === "string") {
          setCompleted((current) => current.includes(event.agent as string) ? current : [...current, event.agent as string]);
        }
        if (event.type === "tick" && typeof event.quoteId === "string" && event.quoteId) {
          seenQuoteId = event.quoteId;
          setReadyQuoteId(event.quoteId);
        }
        if (["done", "no_match", "blocked", "timeout", "error"].includes(String(event.type))) {
          terminalRef.current = event as EngineTerminal;
        }
      };

      while (true) {
        const chunk = await reader.read();
        if (chunk.done) {
          buffer += decoder.decode();
          consume(buffer);
          break;
        }
        buffer += decoder.decode(chunk.value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const raw of lines) consume(raw);
      }

      const terminal = terminalRef.current;
      if (terminal?.type === "done" && terminal.quoteId) {
        setReadyQuoteId(terminal.quoteId);
        await createTrip(terminal.quoteId);
        return;
      }
      setStage("error");
      if (terminal?.type === "no_match") {
        setError(terminal.hint || terminal.reason || "No encontramos una combinación comprobable. Prueba fechas flexibles o menos restricciones.");
      } else if (terminal?.type === "blocked") {
        if (terminal.quoteId) setReadyQuoteId(terminal.quoteId);
        setError(terminal.reason === "entitlement_required"
          ? "Tu cuenta necesita un piloto o plan activo. Actívalo en Plan para crear viajes."
          : "Tu acceso no permite otra cotización. Revisa tu plan para continuar.");
      } else if (seenQuoteId) {
        setError("La cotización quedó lista antes de que terminara la conexión. Crea el viaje sin volver a ejecutar el motor.");
      } else if (terminal?.type === "timeout") {
        setError("El motor tardó más de lo normal y no alcanzó a guardar una cotización. Reintenta.");
      } else {
        setError("El motor no terminó la cotización. Reintenta en un momento.");
      }
    } catch {
      setStage("error");
      setError(seenQuoteId
        ? "La cotización quedó lista antes de perder la conexión. Crea el viaje sin volver a ejecutar el motor."
        : "No pudimos conectar con el motor. Reintenta en un momento.");
    }
  }

  const busy = stage === "planning" || stage === "creating";

  return (
    <main className="wrap-tight" style={{ padding: "28px 0 80px" }}>
      <div className="kicker">Nuevo viaje</div>
      <h1 className="serif" style={{ marginBottom: 8 }}>Planea el viaje como se lo contarías a un asesor.</h1>
      <p className="lead" style={{ marginTop: 0 }}>
        PIKA investiga rutas, tarifas, hospedaje, costo total y riesgos; después crea el hub con la opción de mejor valor.
      </p>

      <form onSubmit={planTrip} className="card" style={{ display: "grid", gap: 16, marginTop: 24 }}>
        <label htmlFor="trip-brief" style={{ fontWeight: 700 }}>Describe el viaje</label>
        <textarea
          id="trip-brief"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          disabled={busy}
          rows={5}
          maxLength={800}
          placeholder="Origen, destino, fechas, personas, presupuesto y preferencias"
          style={{ width: "100%", minHeight: 132, resize: "vertical", padding: 14, borderRadius: 12, border: "1px solid var(--line)", background: "var(--paper)", color: "var(--ink)", font: "inherit" }}
        />

        <div className="chips-row" aria-label="Ejemplos de viaje">
          {EXAMPLES.map((example) => (
            <button key={example} type="button" className="chip-btn on-paper" disabled={busy} onClick={() => setMessage(example)}>
              {example.split(",")[0]}…
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <button className="btn lime" type="submit" disabled={busy}>
            {stage === "planning" ? "Planeando…" : stage === "creating" ? "Creando el hub…" : "Planear y crear viaje"}
          </button>
          <span style={{ color: "var(--muted)", fontSize: "var(--fs-120)" }}>Suele tardar 30–60 segundos.</span>
        </div>

        {(busy || completed.length > 0) && (
          <div aria-live="polite" className="grid" style={{ marginTop: 4 }}>
            {AGENTS.map(([key, label], index) => {
              const done = completed.includes(key);
              const active = stage === "planning" && !done && completed.length === index;
              return (
                <div key={key} style={{ display: "flex", gap: 10, alignItems: "center", color: done ? "var(--good)" : active ? "var(--ink)" : "var(--muted)", fontSize: "var(--fs-130)" }}>
                  <span aria-hidden="true" style={{ width: 22, textAlign: "center" }}>{done ? "✓" : active ? "●" : "○"}</span>
                  <span>{label}</span>
                </div>
              );
            })}
            {stage === "creating" && <div style={{ color: "var(--good)", fontWeight: 700 }}>✓ Cotización lista · creando tu hub</div>}
          </div>
        )}

        {error && (
          <div role="alert" style={{ padding: 14, borderRadius: 10, background: "var(--warn-tint)", color: "var(--warn-text)" }}>
            {error}
          </div>
        )}
        {stage === "error" && readyQuoteId && (
          <button type="button" className="btn outline" onClick={() => createTrip(readyQuoteId)}>Reintentar crear el viaje</button>
        )}
      </form>
    </main>
  );
}
