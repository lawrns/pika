import { supabaseAdmin } from "@/lib/supabase";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function Ops() {
  const db = supabaseAdmin();
  const { data: quotes } = await db
    .from("quotes").select("id, title, status, origin, destination, depart_date, return_date, nights, created_at")
    .order("created_at", { ascending: false });
  const { data: traces } = await db
    .from("decision_traces").select("quote_id, agent, action, confidence, created_at")
    .order("created_at", { ascending: false }).limit(12);

  return (
    <main className="wrap" style={{ padding: "40px 0 80px" }}>
      <div className="kicker">TRAZA · <span className="es">Consola de asesores</span><span className="en">Advisor console</span></div>
      <h1 className="serif" style={{ fontSize: "clamp(26px,4vw,40px)", margin: "8px 0 24px", fontWeight: 600, letterSpacing: "-0.02em" }}>
        <span className="es">Cola de cotizaciones</span><span className="en">Quotation queue</span>
      </h1>

      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <table className="money">
          <thead><tr>
            <th><span className="es">Cotización</span><span className="en">Quote</span></th><th><span className="es">Estado</span><span className="en">Status</span></th>
            <th><span className="es">Ruta</span><span className="en">Route</span></th><th><span className="es">Fechas</span><span className="en">Dates</span></th><th />
          </tr></thead>
          <tbody>
            {(quotes ?? []).map((q) => (
              <tr key={q.id}>
                <td style={{ fontWeight: 600 }}>{q.title}</td>
                <td><span className="pill mono" style={{ fontSize: "var(--fs-100)" }}><span className="dot" />{q.status}</span></td>
                <td className="mono" style={{ fontSize: "var(--fs-120)" }}>{q.origin}→{q.destination}</td>
                <td className="mono" style={{ fontSize: "var(--fs-120)" }}>{q.depart_date} → {q.return_date} ({q.nights}n)</td>
                <td className="num"><Link href={`/quote/${q.id}`} className="btn ghost" style={{ fontSize: "var(--fs-120)", padding: "6px 12px" }}><span className="es">Abrir</span><span className="en">Open</span></Link></td>
              </tr>
            ))}
            {!quotes?.length && <tr><td colSpan={5} style={{ color: "var(--muted)" }}><span className="es">Sin cotizaciones aún.</span><span className="en">No quotes yet.</span></td></tr>}
          </tbody>
        </table>
      </div>

      <h2 className="serif" style={{ fontSize: "var(--fs-220)", margin: "34px 0 12px", fontWeight: 600 }}>
        <span className="es">Últimos pasos del motor (decision graph)</span><span className="en">Latest engine steps (decision graph)</span>
      </h2>
      <div className="card mono" style={{ fontSize: "var(--fs-120)", fontFamily: "var(--font-mono)", display: "grid", gap: 6 }}>
        {(traces ?? []).map((t, i) => (
          <div key={i} style={{ display: "flex", gap: 10, flexWrap: "wrap", borderBottom: "1px solid var(--line)", paddingBottom: 6 }}>
            <span style={{ color: "var(--muted)" }}>{new Date(t.created_at).toISOString().slice(11, 19)}</span>
            <span style={{ color: "var(--accent)", fontWeight: 500, minWidth: 90 }}>{t.agent}</span>
            <span>{t.action}</span>
            <span style={{ marginLeft: "auto", color: "var(--muted)" }}>conf {t.confidence}</span>
          </div>
        ))}
        {!traces?.length && <div style={{ color: "var(--muted)" }}>—</div>}
      </div>
    </main>
  );
}
