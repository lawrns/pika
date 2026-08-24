"use client";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { track } from "@/components/posthog-provider";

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

type Phase = { status: "idle" | "running" | "done"; done: boolean[]; active: number };
type Outcome =
  | { kind: "idle" }
  | { kind: "running" }
  | { kind: "success"; quoteId: string }
  | { kind: "no_match"; reason: string; hint?: string }
  | { kind: "blocked"; reason: string; quoteId?: string }
  | { kind: "timeout" }
  | { kind: "error"; msg: string };

/** Rewrite the user's request with a relaxed constraint so they can retry fast. */
function stripEuConstraint(msg: string): string {
  return msg.replace(/sin escalas en EUA|sin escala en EUA|no escalas en EUA|no escala en EUA|sin parar en EUA/i, "preferible sin EUA si es posible").trim();
}
function broadenDates(msg: string): string {
  return msg.concat(", con fechas flexible ±4 días si es posible");
}
function dropStrictHints(msg: string): string {
  return msg.replace(/no[ -]?[a-zà-ú ]*scalas en EUA|exactamente|solo el [0-9]+ de[^,]*|con [a-z]* ([a-z]+ [a-z]+)/gi, "").trim().slice(0, 240);
}

const CLIENT_WATCHDOG_MS = 150000; // safety net if the Lambda is reaped before it can emit a terminal event

export default function EngineConsole({ humanWhatsapp }: { humanWhatsapp?: string }) {
  const [message, setMessage] = useState(
    "Pareja de Chihuahua a París, del 20 de septiembre al 1 de diciembre de 2026, vuelo y hotel, lo mejor."
  );
  const [phase, setPhase] = useState<Phase>({ status: "idle", done: AGENTS.map(() => false), active: -1 });
  const [timings, setTimings] = useState<(number | null)[]>(AGENTS.map(() => null));
  const [outcome, setOutcome] = useState<Outcome>({ kind: "idle" });
  const [code, setCode] = useState("");
  // B2C lead handoff (ADR-0005): a traveler who hit the free cap reaches a human.
  const [leadWhatsapp, setLeadWhatsapp] = useState("");
  const [leadMessage, setLeadMessage] = useState("");
  const [leadSent, setLeadSent] = useState(false);
  const [leadErr, setLeadErr] = useState<string | null>(null);
  const watchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const router = useRouter();

  const endWatchdog = () => { if (watchdogRef.current) { clearTimeout(watchdogRef.current); watchdogRef.current = null; } };
  const armWatchdog = () => {
    endWatchdog();
    watchdogRef.current = setTimeout(() => {
      setOutcome({ kind: "timeout" });
      setPhase((p) => ({ ...p, status: "idle" }));
    }, CLIENT_WATCHDOG_MS);
  };

  useEffect(() => () => endWatchdog(), []);

  async function run(text?: string, withCode?: string) {
    const msg = (text ?? message).trim();
    if (msg.length < 10) { setOutcome({ kind: "error", msg: "Cuéntame un poco más del viaje (ciudad, fechas, cuántos viajan)." }); return; }
    setOutcome({ kind: "running" });
    setPhase({ status: "running", done: AGENTS.map(() => false), active: 0 });
    setTimings(AGENTS.map(() => null));
    endWatchdog();
    track("free_quote_started", { hasCode: Boolean(withCode) });
    if (withCode) track("code_requested");

    try {
      const res = await fetch("/api/engine/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withCode ? { message: msg, code: withCode } : { message: msg }),
      });
      if (!res.ok || !res.body) throw new Error(res.status >= 500 ? "engine_down" : `HTTP ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let seenQuoteId: string | null = null;
      let terminal: Outcome = { kind: "timeout" }; // default if stream ends silently
      armWatchdog();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const raw of lines) {
          const line = raw.trim();
          if (!line) continue;
          let ev: Record<string, unknown>;
          try { ev = JSON.parse(line); } catch { continue; }
          if (ev.type === "agent" && typeof ev.agent === "string") {
            const idx = AGENTS.findIndex(([a]) => a === ev.agent);
            if (idx >= 0) {
              setPhase((p) => {
                const d = [...p.done]; d[idx] = true;
                return { ...p, done: d, active: Math.min(idx + 1, AGENTS.length - 1) };
              });
              setTimings((t) => { const n = [...t]; n[idx] = ev.ms as number; return n; });
            }
          } else if (ev.type === "done") {
            terminal = { kind: "success", quoteId: String(ev.quoteId ?? seenQuoteId ?? "") };
            track("free_quote_done", { quoteId: terminal.quoteId, degraded: Boolean(ev.degraded) });
            if (ev.degraded) track("engine_degraded", { quoteId: terminal.quoteId });
          } else if (ev.type === "no_match") {
            terminal = { kind: "no_match", reason: String(ev.reason ?? ""), hint: (ev.hint as string) || undefined };
          } else if (ev.type === "blocked") {
            terminal = { kind: "blocked", reason: String(ev.reason ?? ""), quoteId: typeof ev.quoteId === "string" ? ev.quoteId : undefined };
            track("free_quote_blocked", { reason: terminal.reason });
          } else if (ev.type === "tick" && typeof ev.quoteId === "string" && ev.quoteId) {
            seenQuoteId = ev.quoteId;
          } else if (ev.type === "timeout") {
            terminal = { kind: "timeout" };
          } else if (ev.type === "error") {
            terminal = { kind: "error", msg: friendlyError(String(ev.error)) };
          }
        }
      }

      endWatchdog();
      setPhase((p) => ({ ...p, status: "idle" }));

      if (terminal.kind === "success" && terminal.quoteId) {
        setTimeout(() => router.push(`/quote/${terminal.quoteId}`), 600);
      } else if (terminal.kind === "timeout" && seenQuoteId) {
        setTimeout(() => router.push(`/quote/${seenQuoteId}`), 400);
      } else {
        setOutcome(terminal);
      }
    } catch (e) {
      endWatchdog();
      const m = String(e instanceof Error ? e.message : e);
      setOutcome(m === "engine_down" ? { kind: "error", msg: "El motor no respondió. Es un problema temporal — reinténtalo en un momento." } : friendlyErr(m));
      setPhase((p) => ({ ...p, status: "idle" }));
    }
  }

  async function submitLead() {
    setLeadErr(null);
    if (!leadWhatsapp && !leadMessage) { setLeadErr("Cuéntanos cómo contactarte (WhatsApp) o a dónde quieres ir."); return; }
    const quoteId = (outcome as { quoteId?: string }).quoteId;
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ whatsapp: leadWhatsapp, destination: message, message: leadMessage || "Quiero que un asesor termine mi cotización.", quoteId: quoteId || undefined }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setLeadSent(true);
      track("agency_inquiry", { channel: "blocked_panel" });
    } catch {
      setLeadErr("No pudimos enviar tu solicitud. Intenta de nuevo o escríbenos por WhatsApp.");
    }
  }

  function friendlyErr(m: string): Outcome {
    if (/timeout/i.test(m)) return { kind: "timeout" };
    return { kind: "error", msg: friendlyError(m) };
  }

  function friendlyError(m: string): string {
    if (/fetch failed/i.test(m)) return "El motor no está disponible ahora. Intenta de nuevo en unos segundos.";
    if (/engine_failed/i.test(m) || /quote insert/i.test(m)) return "El motor tuvo un problema al guardar tu cotización. Reintenta — es temporal.";
    if (/engine_incomplete/i.test(m)) return "El motor no terminó de armar tu cotización. Es temporal — reintenta en un momento.";
    return m;
  }

  function resetForRetry(newMsg?: string) {
    setOutcome({ kind: "idle" });
    setPhase({ status: "idle", done: AGENTS.map(() => false), active: -1 });
    setTimings(AGENTS.map(() => null));
    if (newMsg) setMessage(newMsg);
  }

  const running = phase.status === "running" || outcome.kind === "running";

  return (
    <div className="console">
      <label htmlFor="pika-msg" style={{ display: "block", fontSize: "var(--fs-11)", letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--cream-muted)", marginBottom: 8 }}>
        Tu viaje en una frase
      </label>
      <textarea id="pika-msg" value={message} onChange={(e) => setMessage(e.target.value)} rows={3} disabled={running} />
      <div className="chips-row">
        {EXAMPLES.map((x) => (
          <button key={x} className="chip-btn" disabled={running} onClick={() => setMessage(x)}>{x.split(",")[0]}…</button>
        ))}
      </div>

      <div style={{ display: "flex", gap: 12, marginTop: 14, alignItems: "center", flexWrap: "wrap" }}>
        <button onClick={() => run()} disabled={running} className="btn lime">
          {running ? "Investigando…" : outcome.kind === "timeout" || outcome.kind === "error" || outcome.kind === "no_match" ? "Reintentar" : "Cotiza tu viaje gratis"}
        </button>
        <span style={{ fontSize: "var(--fs-11)", color: "var(--cream-muted)" }}>
          6 agentes · DeepSeek v4 flash vía OpenRouter · 1 cotización gratis por conexión
        </span>
      </div>

      {outcome.kind === "blocked" && (
        <div role="status" style={{ marginTop: 16, padding: 16, borderRadius: 12, background: "rgba(79,117,255,.1)", border: "1px solid rgba(79,117,255,.35)" }}>
          <div style={{ fontWeight: 700, color: "var(--white)", marginBottom: 6, fontFamily: "var(--font-fraunces), serif", fontSize: 15 }}>
            <span className="es">Tu viaje gratis ya voló ✈️</span>
            <span className="en">Your free trip already flew ✈️</span>
          </div>
          {outcome.quoteId ? (
            <div style={{ margin: "6px 0 12px" }}>
              <a href={`/quote/${outcome.quoteId}`} className="btn lime sm">
                <span className="es">Abrir la cotización que ya generamos</span>
                <span className="en">Open the quote we already built</span> ←
              </a>
            </div>
          ) : null}
          <p style={{ margin: "0 0 12px", fontSize: 13.5, color: "rgba(255,255,255,.82)" }}>
            <span className="es">
              Incluye una cotización gratis por conexión. ¿Quieres que un asesor la termine
              y la haga reservable? Déjanos tu contacto y un asesor de una agencia afiliada
              te alcanza. También puedes desbloquear cotizaciones ilimitadas con el código
              de tu agencia.
            </span>
            <span className="en">
              One free quote per connection. Want a human advisor to finish it and make it
              bookable? Leave your contact and an affiliated-agency advisor will reach out.
              Agency customers can unlock unlimited quotes with their code.
            </span>
          </p>

          {/* PRIMARY: human advisor lead handoff (ADR-0005) */}
          {leadSent ? (
            <div style={{ padding: 12, borderRadius: 10, background: "rgba(89,201,127,.12)", border: "1px solid rgba(89,201,127,.4)", color: "#b9e6c7", fontSize: 13.5 }}>
              <span className="es">¡Listo! Un asesor te contacta en breve.</span>
              <span className="en">Done — an advisor will reach out shortly.</span>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 8, marginBottom: 6 }}>
              <input
                value={leadWhatsapp}
                onChange={(e) => setLeadWhatsapp(e.target.value)}
                placeholder="Tu WhatsApp (opcional)"
                aria-label="WhatsApp"
                disabled={running}
                style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid rgba(255,255,255,.25)", background: "rgba(255,255,255,.06)", color: "var(--white)", fontSize: 13 }}
              />
              <input
                value={leadMessage}
                onChange={(e) => setLeadMessage(e.target.value)}
                placeholder="¿A dónde quieres ir o qué necesitas ajustar?"
                aria-label="Destino o ajuste"
                disabled={running}
                style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid rgba(255,255,255,.25)", background: "rgba(255,255,255,.06)", color: "var(--white)", fontSize: 13 }}
              />
              <button className="btn lime" disabled={running} onClick={submitLead}>
                <span className="es">Quiero que un asesor lo termine</span>
                <span className="en">Have an advisor finish it</span>
              </button>
              {leadErr && <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#ffb39d" }}>{leadErr}</p>}
            </div>
          )}

          {/* SECONDARY: agency code unlock */}
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid rgba(255,255,255,.12)" }}>
            <div style={{ fontSize: 12.5, color: "rgba(255,255,255,.6)", marginBottom: 8 }}>
              <span className="es">¿Eres una agencia? Usa tu código de acceso.</span>
              <span className="en">Agency customer? Use your access code.</span>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="PIKA-XXXX-XXXX"
                aria-label="Código de acceso"
                disabled={running}
                style={{
                  padding: "10px 12px", borderRadius: 8, border: "1px solid rgba(255,255,255,.25)",
                  background: "rgba(255,255,255,.06)", color: "var(--white)",
                  fontFamily: "var(--font-mono), monospace", fontSize: 13, minWidth: 190,
                }}
              />
              <button className="btn ghost on-dark sm" disabled={running || code.trim().length < 4} onClick={() => run(undefined, code.trim())}>
                Desbloquear
              </button>
            </div>
            {outcome.reason === "invalid_code" && <p style={{ margin: "8px 0 0", fontSize: 12.5, color: "#ffb39d" }}>Ese código no es válido o ya no está activo. Verifica con tu asesor.</p>}
            {outcome.reason === "code_exhausted" && <p style={{ margin: "8px 0 0", fontSize: 12.5, color: "#ffb39d" }}>Este código llegó a su límite de conexiones. Pide uno nuevo a tu asesor.</p>}
            {outcome.reason === "rate_limited" && <p style={{ margin: "8px 0 0", fontSize: 12.5, color: "#ffb39d" }}>Demasiados intentos de código desde tu conexión. Espera una hora y vuelve a intentar.</p>}
          </div>
          {humanWhatsapp && (
            <a href={`https://wa.me/${humanWhatsapp}?text=${encodeURIComponent("Hola, quiero un código de acceso PIKA para cotizar.")}`} target="_blank" rel="noopener noreferrer" className="btn ghost on-dark" style={{ marginTop: 12 }}>
              <span className="es">Pedir un código por WhatsApp</span><span className="en">Request a code on WhatsApp</span> ←
            </a>
          )}
        </div>
      )}

      {outcome.kind === "no_match" && (
        <div role="status" style={{ marginTop: 16, padding: 14, borderRadius: 12, background: "rgba(79,117,255,.1)", border: "1px solid rgba(79,117,255,.35)" }}>
          <div style={{ fontWeight: 700, color: "var(--white)", marginBottom: 6, fontFamily: "var(--font-fraunces), serif", fontSize: 15 }}>
            Sin coincidencias esta vez
          </div>
          <p style={{ margin: "0 0 6px", fontSize: 13.5, color: "rgba(255,255,255,.82)" }}>{outcome.reason}</p>
          {outcome.hint && <p style={{ margin: 0, fontSize: 12.5, color: "rgba(255,255,255,.62)" }}>{outcome.hint}</p>}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
            <button className="chip-btn" onClick={() => run(stripEuConstraint(message))} disabled={running}>
              <span className="es">Quitar EUA si es posible</span><span className="en">Allow US if needed</span>
            </button>
            <button className="chip-btn" onClick={() => run(broadenDates(message))} disabled={running}>
              <span className="es">Fechas más flexibles</span><span className="en">Flexible dates</span>
            </button>
            <button className="chip-btn" onClick={() => run(dropStrictHints(message))} disabled={running}>
              <span className="es">Sin restricciones estrictas</span><span className="en">Drop strict filters</span>
            </button>
          </div>
          {humanWhatsapp && (
            <a href={`https://wa.me/${humanWhatsapp}?text=${encodeURIComponent(`Hola, busqué un viaje y no salieron coincidencias. Mi intento: "${message}". ¿Me ayudan con una propuesta directa?`)}`} target="_blank" rel="noopener noreferrer" className="btn ghost on-dark" style={{ marginTop: 12 }}>
              <span className="es">Hablar con un asesor</span><span className="en">Talk to an advisor</span> ←
            </a>
          )}
        </div>
      )}

      {outcome.kind === "timeout" && (
        <div role="status" style={{ marginTop: 16, padding: 14, borderRadius: 12, background: "rgba(255,92,53,.12)", border: "1px solid rgba(255,92,53,.4)" }}>
          <div style={{ fontWeight: 700, color: "var(--white)", marginBottom: 6, fontFamily: "var(--font-fraunces), serif", fontSize: 15 }}>
            Se está tardando más de lo normal
          </div>
          <p style={{ margin: "0 0 6px", fontSize: 13.5, color: "rgba(255,255,255,.82)" }}>
            A veces la primera consulta tarda porque el motor arranca en caliente. No perdimos tu viaje.
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
            <button className="btn lime" onClick={() => run()} disabled={running}>Reintentar ahora</button>
            {humanWhatsapp && (
              <a href={`https://wa.me/${humanWhatsapp}?text=${encodeURIComponent(`Hola, mi consulta tardó demasiado: "${message}". ¿Me ayudan directamente?`)}`} target="_blank" rel="noopener noreferrer" className="btn ghost on-dark">
                <span className="es">Que me ayude un asesor</span><span className="en">Get an advisor</span>
              </a>
            )}
          </div>
        </div>
      )}

      {outcome.kind === "error" && (
        <div role="alert" style={{ marginTop: 16, padding: 12, border: "1px solid rgba(255,92,53,.5)", borderRadius: 10, color: "#ffb39d", background: "rgba(255,92,53,.1)" }}>
          {outcome.msg}
          <div style={{ marginTop: 10 }}>
            <button className="btn lime" onClick={() => run()} disabled={running}>Reintentar</button>
          </div>
        </div>
      )}

      {(running || phase.done.some(Boolean)) && (
        <div style={{ marginTop: 16 }} aria-live="polite">
          {AGENTS.map(([agent, doing], i) => {
            const done = phase.done[i];
            const active = running && phase.active <= i && !done;
            return (
              <div key={agent} className={`step-line ${done ? "done" : active ? "active" : ""}`}>
                <span className="tick">{done ? "✓" : active ? <span className="spinner" /> : "·"}</span>
                <span style={{ minWidth: 100, fontWeight: 600 }}>{agent}</span>
                <span style={{ fontSize: "var(--fs-115)" }}>{done ? "listo" : doing}</span>
                {timings[i] != null && <span style={{ marginLeft: "auto", fontSize: "var(--fs-11)", color: "rgba(255,255,255,0.5)" }}>{timings[i]}ms</span>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
