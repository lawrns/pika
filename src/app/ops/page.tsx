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
  const { data: codes } = await db
    .from("access_codes").select("code, label, active, max_ips, used_ips, last_used_at")
    .order("created_at", { ascending: true });
  const { count: grants } = await db
    .from("trip_grants").select("*", { count: "exact", head: true });
  const { data: leads } = await db
    .from("agency_leads").select("id, whatsapp, destination, quote_id, status, created_at")
    .order("created_at", { ascending: false }).limit(20);

  return (
    <main className="wrap" style={{ padding: "40px 0 80px" }}>
      <div className="kicker">PIKA · <span className="es">Consola de asesores</span><span className="en">Advisor console</span></div>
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

      <h2 className="serif" style={{ fontSize: "var(--fs-220)", margin: "34px 0 12px", fontWeight: 600 }}>
        <span className="es">Códigos de acceso</span><span className="en">Access codes</span>
      </h2>
      <p style={{ margin: "0 0 12px", color: "var(--muted)", fontSize: "var(--fs-120)" }}>
        <span className="es">
          {grants ?? 0} conexiones usaron su viaje gratis. Códigos activos para clientes de agencias (desbloquean cotizaciones ilimitadas):
        </span>
        <span className="en">
          {grants ?? 0} connections used their free trip. Active codes for agency clients (unlock unlimited quotes):
        </span>
      </p>
      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <table className="money">
          <thead><tr>
            <th><span className="es">Código</span><span className="en">Code</span></th><th><span className="es">Cliente</span><span className="en">Client</span></th>
            <th>Estado</th><th>Conexiones</th><th><span className="es">Último uso</span><span className="en">Last used</span></th>
          </tr></thead>
          <tbody>
            {(codes ?? []).map((c) => (
              <tr key={c.code}>
                <td className="mono" style={{ fontSize: "var(--fs-120)", fontWeight: 600 }}>{c.code}</td>
                <td>{c.label ?? "—"}</td>
                <td>{c.active
                  ? <span className="pill mono" style={{ fontSize: "var(--fs-100)" }}><span className="dot" />activa</span>
                  : <span style={{ color: "var(--muted)" }}>inactiva</span>}</td>
                <td className="mono" style={{ fontSize: "var(--fs-120)" }}>{(c.used_ips ?? []).length} / {c.max_ips}</td>
                <td className="mono" style={{ fontSize: "var(--fs-110)" }}>{c.last_used_at ? new Date(c.last_used_at).toISOString().slice(0, 16).replace("T", " ") : "—"}</td>
              </tr>
            ))}
            {!codes?.length && <tr><td colSpan={5} style={{ color: "var(--muted)" }}>Sin códigos.</td></tr>}
          </tbody>
        </table>
      </div>

      <h2 className="serif" style={{ fontSize: "var(--fs-220)", margin: "34px 0 12px", fontWeight: 600 }}>
        <span className="es">Leads de asesor (B2C que superó el gratis)</span><span className="en">Advisor leads (B2C past the free tier)</span>
      </h2>
      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <table className="money">
          <thead><tr>
            <th><span className="es">Fecha</span><span className="en">Date</span></th><th><span className="es">Contacto</span><span className="en">Contact</span></th>
            <th><span className="es">Destino / intento</span><span className="en">Destination</span></th><th>Quote</th><th>Estado</th>
          </tr></thead>
          <tbody>
            {(leads ?? []).map((l) => (
              <tr key={l.id}>
                <td className="mono" style={{ fontSize: "var(--fs-110)" }}>{new Date(l.created_at).toISOString().slice(0, 16).replace("T", " ")}</td>
                <td className="mono" style={{ fontSize: "var(--fs-110)" }}>{l.whatsapp ?? "—"}</td>
                <td style={{ fontSize: "var(--fs-120)" }}>{(l.destination ?? "").slice(0, 60)}</td>
                <td className="mono" style={{ fontSize: "var(--fs-110)" }}>{l.quote_id ? <Link href={`/quote/${l.quote_id}`} className="mono">abrir</Link> : "—"}</td>
                <td><span className="pill mono" style={{ fontSize: "var(--fs-100)" }}><span className="dot" />{l.status}</span></td>
              </tr>
            ))}
            {!leads?.length && <tr><td colSpan={5} style={{ color: "var(--muted)" }}>Sin leads aún.</td></tr>}
          </tbody>
        </table>
      </div>
    </main>
  );
}
