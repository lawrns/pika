import Link from "next/link";
import Image from "next/image";
import { supabaseAdmin } from "@/lib/supabase";

export const metadata = { title: "TRAZA para agencias de viajes", description: "El motor de cotización para tu agencia: WhatsApp + correo entran, dossier con tu marca sale. De horas a minutos." };


export const dynamic = "force-dynamic";

export default async function Agencias() {
  // real numbers from the decision graph
  const db = supabaseAdmin();
  const [{ count: quoteCount }, { data: traces }, { data: quotes }] = await Promise.all([
    db.from("quotes").select("id", { count: "exact", head: true }),
    db.from("decision_traces").select("id", { count: "exact", head: true }),
    db.from("quotes").select("created_at, origin, destination").order("created_at", { ascending: false }).limit(5),
  ]);
  const avgMs = await db.from("decision_traces").select("duration_ms");
  const msList = (avgMs.data ?? []).map((r) => r.duration_ms ?? 0);
  const medianMs = msList.length ? msList.sort((a, b) => a - b)[Math.floor(msList.length / 2)] : null;

  return (
    <main>
      <section style={{ background: "var(--night)", color: "var(--white)" }}>
        <div className="wrap" style={{ padding: "64px 0 52px", maxWidth: 780 }}>
          <div className="kicker on-dark">Para agencias de viajes</div>
          <h1 className="display" style={{ fontSize: "clamp(34px,5vw,58px)", margin: "14px 0 14px" }}>
            Tu agencia vende confianza. <em>TRAZA la fabrica.</em>
          </h1>
          <p className="lead" style={{ color: "var(--cream-muted)" }}>
            Conecta WhatsApp y correo de tu agencia. TRAZA investiga, verifica y arma
            el dossier con tu marca. Tu asesor revisa, ajusta y envía. De horas a minutos,
            sin contratar más personal.
          </p>
          <div style={{ display: "flex", gap: 12, marginTop: 26, flexWrap: "wrap" }}>
            <Link href="/precios" className="btn lime">Ver precios</Link>
            <Link href="/#consola" className="btn ghost on-dark">Probar el motor</Link>
          </div>
        </div>
      </section>

      {/* the product, not promises: live graph stats */}
      <section className="block wrap">
        <div className="section-head reveal">
          <div className="kicker">El producto operando hoy</div>
          <h2 className="h2 serif">Números reales del grafo, no renders.</h2>
        </div>
        <div className="grid grid-4">
          {[
            [String(quoteCount ?? 0), "cotizaciones en el grafo"],
            [String(traces?.length ?? 0), "pasos de agentes auditados"],
            [medianMs ? `${(medianMs / 1000).toFixed(1)}s` : "—", "mediana por agente"],
            ["6", "agentes por cotización"],
          ].map(([n, t], i) => (
            <div key={String(n) + i} className="card card-hover reveal" data-d={String(i * 60)}>
              <div className="serif" style={{ fontSize: "var(--fs-340)", fontWeight: 700, letterSpacing: "-0.03em" }}>{n}</div>
              <div style={{ color: "var(--muted)", fontSize: "var(--fs-125)", marginTop: 6 }}>{t}</div>
            </div>
          ))}
        </div>

        {/* recent corridors from DB */}
        {(quotes ?? []).length > 0 && (
          <div className="card reveal" data-d="120" style={{ marginTop: 14, padding: 0, overflow: "hidden" }}>
            <table className="money">
              <thead><tr><th>Cotizaciones recientes en el grafo</th><th>Ruta</th><th /></tr></thead>
              <tbody>
                {(quotes ?? []).map((q, i) => (
                  <tr key={i}>
                    <td>{new Date(q.created_at).toISOString().slice(0, 10)}</td>
                    <td className="mono">{q.origin} → {q.destination}</td>
                    <td className="num"><span className="badge estimate">grafo</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* workflow */}
      <section className="block-tight" style={{ background: "var(--sand)" }}>
        <div className="wrap">
          <div className="section-head reveal">
            <div className="kicker">Cómo trabaja tu agencia con TRAZA</div>
            <h2 className="h2 serif">Cuatro pasos. Tu asesor sigue al mando.</h2>
          </div>
          <div className="grid grid-4">
            {[
              ["01", "Entra el pedido", "WhatsApp o correo del cliente llega al motor."],
              ["02", "El motor investiga", "6 agentes corren; trazas auditables en tu tablero."],
              ["03", "Tu asesor aprueba", "Revisa opciones, ajusta margen, toca enviar."],
              ["04", "El cliente decide", "Dossier con tu marca, evidencia incluida."],
            ].map(([n, h, p], i) => (
              <div key={n} className="card card-hover reveal" data-d={String(i * 70)} style={{ minHeight: 180 }}>
                <span className="mono" style={{ fontSize: "var(--fs-105)", fontWeight: 800, letterSpacing: "0.12em", color: "var(--orange)" }}>{n}</span>
                <h3 style={{ fontSize: "var(--fs-180)", margin: "40px 0 6px" }}>{h}</h3>
                <p style={{ margin: 0, fontSize: "var(--fs-130)", color: "var(--muted)" }}>{p}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* dashboard preview — the actual ops console */}
      <section className="block wrap">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))", gap: 34, alignItems: "center" }}>
          <div className="reveal">
            <div className="kicker">Tablero del asesor</div>
            <h2 className="h2 serif" style={{ margin: "10px 0 10px" }}>Cada corrida, a la vista. Cada dato, con fuente.</h2>
            <p className="lead">
              Cola de cotizaciones en vivo, traza completa por agente, tiempos y niveles de confianza.
              Lo que antes vivía en la cabeza de tu mejor asesor, ahora queda en el grafo.
            </p>
            <Link href="/ops" className="btn outline" style={{ marginTop: 18 }}>Abrir el tablero real ↗</Link>
          </div>
          <figure className="shot-frame reveal" data-d="120" style={{ margin: 0 }}>
            <Image src="/img/airport.webp" alt="Tablero TRAZA para agencias" width={720} height={420} style={{ width: "100%", height: "auto", opacity: 0.9 }} />
          </figure>
        </div>
      </section>

      <section className="block-tight wrap-tight" style={{ paddingBottom: 72, textAlign: "center" }}>
        <h2 className="h2 serif reveal">¿Cuánto cuesta no responder en minutos?</h2>
        <p className="lead reveal" data-d="60" style={{ margin: "10px auto 22px" }}>Tu competencia ya contestó. Nosotros te ponemos al día.</p>
        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
          <Link href="/precios" className="btn lime reveal" data-d="100">Ver precios</Link>
          <Link href="/#consola" className="btn ghost reveal" data-d="140">Correr una prueba</Link>
        </div>
      </section>
    </main>
  );
}
