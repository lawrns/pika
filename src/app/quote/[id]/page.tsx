import { supabaseAdmin } from "@/lib/supabase";
import { notFound } from "next/navigation";
import LangToggle from "@/components/lang-toggle";
import EvidenceChips from "./evidence-chips";
import LegCard from "./leg-card";
import StayCard from "./stay-card";

export const dynamic = "force-dynamic";

type Leg = {
  from: string; to: string; date: string; dep: string; arr: string;
  stops?: { airport: string; layover: string }[];
  duration: string; carrier: string; fare_brand: string; bags: string;
};
type Stay = {
  type: string; provider: string; districts?: string[]; locations?: string[];
  monthly_eur?: number[]; nightly_eur?: number[]; total_nights: number;
};

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = supabaseAdmin();

  const { data: quote, error: qErr } = await db.from("quotes").select("*").eq("id", id).single();
  const dbDown = qErr && (qErr.message.includes("fetch failed") || qErr.message.includes("ECONNREFUSED") || qErr.code === "");
  if (!quote) {
    if (dbDown) {
      return (
        <main className="wrap-tight" style={{ padding: "90px 0", textAlign: "center" }}>
          <div className="kicker">TRAZA</div>
          <h1 className="serif" style={{ fontSize: "var(--fs-2xl)", margin: "12px 0 10px" }}>
            <span className="es">Cotizaciones en mantenimiento.</span>
            <span className="en">Quotes are under maintenance.</span>
          </h1>
          <p className="lead" style={{ margin: "0 auto 22px" }}>
            <span className="es">El grafo de decisiones se está sincronizando. El resto del sitio funciona — prueba el motor en vivo.</span>
            <span className="en">The decision graph is syncing. The rest of the site works — try the live engine.</span>
          </p>
          <a href="/" className="btn lime"><span className="es">Ir al motor</span><span className="en">Go to the engine</span></a>
        </main>
      );
    }
    notFound();
  }

  const { data: options } = await db
    .from("quote_options").select("*").eq("quote_id", id).order("rank", { ascending: true });
  const optionIds = (options ?? []).map((o) => o.id);
  const { data: evidence } = await db
    .from("evidence").select("*").in("option_id", optionIds.length ? optionIds : ["-"]);

  return (
    <main>
      {/* header band */}
      <section style={{ background: "var(--night)", color: "var(--white)" }}>
        <div className="wrap" style={{ padding: "34px 0 40px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16 }}>
            <div>
              <div className="kicker on-dark">TRAZA · <span className="es">Cotización</span><span className="en">Quotation</span></div>
              <h1 className="serif" style={{ fontSize: "clamp(30px,5vw,52px)", letterSpacing: "-0.02em", margin: "8px 0 6px", fontWeight: 600 }}>
                {quote.title ?? `${quote.origin} → ${quote.destination}`}
              </h1>
              <div className="mono" style={{ fontSize: "var(--fs-130)", color: "rgba(255,255,255,0.65)" }}>
                {quote.origin} → {quote.destination} · {quote.depart_date} → {quote.return_date} · {quote.nights} <span className="es">noches</span><span className="en">nights</span> · {quote.brief?.pax ?? 2} pax
              </div>
            </div>
            <LangToggle />
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 18, flexWrap: "wrap" }}>
            <span className="pill" style={{ borderColor: "var(--cream-line-strong)", color: "rgba(255,255,255,0.8)", background: "var(--white-a05)" }}><span className="dot" /><span className="es">Sin escala en EUA</span><span className="en">No US transit</span></span>
            {["CDG","ORY","FCO","MAD","BCN","LIS","AMS","BER","MUC","ZRH","VIE","ATH","DUB","LHR","LGW"].includes(quote.destination) && (
              <span className="pill" style={{ borderColor: "var(--cream-line-strong)", color: "rgba(255,255,255,0.8)", background: "var(--white-a05)" }}>Schengen {quote.nights}/90</span>
            )}
            <span className="pill" style={{ borderColor: "var(--cream-line-strong)", color: "rgba(255,255,255,0.8)", background: "var(--white-a05)" }}><span className="es">Precios: indicativos, no bloqueados</span><span className="en">Prices: indicative, not locked</span></span>
          </div>
        </div>
      </section>

      {/* options */}
      <section className="wrap" style={{ padding: "40px 0 20px" }}>
        <div className="kicker"><span className="es">Tres caminos, un criterio: valor total</span><span className="en">Three paths, one criterion: total value</span></div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 14, marginTop: 16 }}>
          {(options ?? []).map((o, i) => {
            const legs: Leg[] = o.flight?.legs ?? [];
            const stay: Stay | null = o.stay;
            const best = o.label === "best_value";
            return (
              <article key={o.id} className="card" style={best ? { border: "1.5px solid var(--ink)", background: "var(--paper-2)" } : {}}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span className="kicker">{o.label === "lowest" ? <><span className="es">A · Menor costo aceptable</span><span className="en">A · Lowest acceptable</span></> : o.label === "best_value" ? <><span className="es">B · Mejor valor ★</span><span className="en">B · Best value ★</span></> : <><span className="es">C · Más fluido</span><span className="en">C · Smoothest</span></>}</span>
                  <EvidenceChips confidence={o.confidence} count={evidence?.filter((e) => e.option_id === o.id).length ?? 0} />
                </div>
                <h2 className="serif" style={{ fontSize: "var(--fs-220)", margin: "10px 0 4px", fontWeight: 600, letterSpacing: "-0.01em", minHeight: 58 }}>{o.headline}</h2>
                <div className="serif" style={{ fontSize: "var(--fs-320)", fontWeight: 600, margin: "6px 0 2px" }}>
                  {new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(Number(o.total_mxn))}
                </div>
                <div style={{ color: "var(--muted)", fontSize: "var(--fs-125)" }}>
                  ≈ {new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(Number(o.total_usd))} · {new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(Number(o.total_eur))} · 2 pax
                </div>

                <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
                  {legs.map((leg, j) => <LegCard key={j} leg={leg} />)}
                  {stay && <StayCard stay={stay} />}
                </div>

                <ul style={{ listStyle: "none", padding: 0, margin: "14px 0 0", fontSize: "var(--fs-130)" }}>
                  {(o.caveats ?? []).map((c: string, j: number) => (
                    <li key={j} style={{ borderTop: "1px solid var(--line)", padding: "8px 0", color: "var(--muted)" }}>⚠ {c}</li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </section>

      {/* evidence ledger */}
      <section className="wrap" style={{ padding: "26px 0 30px" }}>
        <div className="kicker"><span className="es">Evidencia · cada afirmación con fuente</span><span className="en">Evidence · every claim sourced</span></div>
        <div className="card" style={{ marginTop: 14, padding: 0, overflow: "hidden" }}>
          <table className="money">
            <thead><tr><th><span className="es">Afirmación</span><span className="en">Claim</span></th><th><span className="es">Fuente</span><span className="en">Source</span></th><th><span className="es">Captura</span><span className="en">Captured</span></th><th className="num"><span className="es">Método</span><span className="en">Method</span></th></tr></thead>
            <tbody>
              {(evidence ?? []).map((e) => (
                <tr key={e.id}>
                  <td style={{ maxWidth: 340 }}>{e.claim}</td>
                  <td><a href={e.source_url} target="_blank" rel="noreferrer" className="mono" style={{ color: "var(--accent)", fontSize: "var(--fs-120)", wordBreak: "break-all" }}>{new URL(e.source_url).host}</a></td>
                  <td className="mono" style={{ fontSize: "var(--fs-120)" }}>{new Date(e.captured_at).toISOString().slice(0, 16).replace("T", " ")} UTC</td>
                  <td className="num"><span className="pill mono" style={{ fontSize: "var(--fs-100)" }}>{e.method}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* next steps */}
      <section className="wrap" style={{ padding: "0 0 80px" }}>
        <div className="card" style={{ display: "grid", gap: 10 }}>
          <div className="kicker"><span className="es">Siguientes pasos</span><span className="en">Next steps</span></div>
          <ol style={{ margin: 0, paddingLeft: 20, fontSize: "var(--fs-140)" }}>
            <li><span className="es">Aprobar opción por WhatsApp/escrito. Esta hoja no es boleto.</span><span className="en">Approve an option in writing. This sheet is not a ticket.</span></li>
            <li><span className="es">Emitir en 24–48 h; la tarifa se mueve diario.</span><span className="en">Ticket within 24–48 h; fares move daily.</span></li>
            <li><span className="es">Reservar estadía con contrato + depósito por separado.</span><span className="en">Book stay with contract + separate deposit.</span></li>
            <li><span className="es">Seguro de viaje {quote.nights} días con asistencia médica.</span><span className="en">{quote.nights}-day travel insurance with medical cover.</span></li>
            <li><span className="es">Pasaportes vigentes +3 meses después del {quote.return_date}.</span><span className="en">Passports valid 3+ months past {quote.return_date}.</span></li>
          </ol>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", color: "var(--muted)", fontSize: "var(--fs-115)", marginTop: 18 }}>
          <span>TRAZA · <span className="es">Documento para el cliente. No es confirmación de reserva.</span><span className="en">Client document. Not a booking confirmation.</span></span>
          <span className="mono">{quote.depart_date} → {quote.return_date}</span>
        </div>
      </section>
    </main>
  );
}
