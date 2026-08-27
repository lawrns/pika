import Image from "next/image";
import { Hero, Band, Closing } from "@/components/page-shell";
import { supabaseAdmin } from "@/lib/supabase";

export const metadata = { title: "PIKA para agencias de viajes", description: "El motor de cotización para tu agencia: WhatsApp + correo entran, dossier con tu marca sale. De horas a minutos." };

export const dynamic = "force-dynamic";

export default async function Agencias() {
  const db = supabaseAdmin();
  let quoteCount: number | null = 0;
  let traceCount: number | null = 0;
  let quotes: { created_at: string; origin: string; destination: string }[] | null = [];
  let medianMs: number | null = null;
  try {
    const [q, t, recent] = await Promise.all([
      db.from("quotes").select("id", { count: "exact", head: true }),
      db.from("decision_traces").select("id", { count: "exact", head: true }),
      db.from("quotes").select("created_at, origin, destination").order("created_at", { ascending: false }).limit(5),
    ]);
    quoteCount = q.count;
    traceCount = t.count;
    quotes = recent.data;
    const avgMs = await db.from("decision_traces").select("duration_ms");
    const msList = (avgMs.data ?? []).map((r) => r.duration_ms ?? 0);
    medianMs = msList.length ? msList.sort((a, b) => a - b)[Math.floor(msList.length / 2)] : null;
  } catch {
    quoteCount = 0;
    traceCount = 0;
    quotes = [];
  }

  return (
    <main>
      <Hero
        kicker="Para agencias de viajes"
        title={<>Tu agencia vende <em>confianza.</em> PIKA la fabrica.</>}
        lead="Conecta WhatsApp y correo de tu agencia. PIKA investiga, verifica y arma el dossier con tu marca. Tu asesor revisa, ajusta y envía. De horas a minutos, sin contratar más personal."
        stats={[
          { value: String(quoteCount ?? 0), label: "cotizaciones en el grafo" },
          { value: String(traceCount ?? 0), label: "pasos de agentes auditados" },
          { value: medianMs ? `${(medianMs / 1000).toFixed(1)}s` : "—", label: "mediana por agente" },
        ]}
      />

      {/* live proof — the product operating now */}
      <section className="block wrap">
        <div className="section-head reveal">
          <div className="kicker">El producto operando hoy</div>
          <h2 className="h2 serif">Números reales del grafo, no renders.</h2>
        </div>
        {quotes && quotes.length > 0 && (
          <div className="card reveal" style={{ padding: 0, overflow: "hidden", marginBottom: 20 }}>
            <table className="money">
              <thead><tr><th>Cotizaciones recientes en el grafo</th><th>Ruta</th><th /></tr></thead>
              <tbody>
                {quotes.map((q, i) => (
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

        <div className="bento">
          {[
            [{ n: "01", title: "Entra el pedido", body: "WhatsApp o correo del cliente llega al motor." }],
            [{ n: "02", title: "El motor investiga", body: "6 agentes corren; trazas auditables en tu tablero." }],
            [{ n: "03", title: "Tu asesor aprueba", body: "Revisa opciones, ajusta margen, toca enviar." }],
            [{ n: "04", title: "El cliente decide", body: "Dossier con tu marca, evidencia incluida." }],
          ].flat().map((f, i) => (
            <div key={f.n} className="feature-card reveal" data-d={String(i * 60)}>
              <div className="fc-num">{f.n}</div>
              <h3>{f.title}</h3>
              <p>{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* dashboard — framed product preview + narrative */}
      <section className="block wrap">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%, 320px),1fr))", gap: 34, alignItems: "center" }}>
          <div className="reveal">
            <div className="kicker">Tablero del asesor</div>
            <h2 className="h2 serif" style={{ margin: "10px 0 10px" }}>Cada corrida, a la vista. Cada dato, con fuente.</h2>
            <p className="lead">
              Cola de cotizaciones en vivo, traza completa por agente, tiempos y niveles de confianza.
              Lo que antes vivía en la cabeza de tu mejor asesor, ahora queda en el grafo.
            </p>
            <a href="/ops" className="btn outline" style={{ marginTop: 18 }}>Abrir el tablero real ↗</a>
          </div>
          <figure className="proof-frame reveal" data-d="120" style={{ margin: 0 }}>
            <Image src="/img/airport.webp" alt="Tablero PIKA para agencias" width={720} height={420} style={{ width: "100%", height: "auto", opacity: 0.94 }} />
            <span className="cap">Consola en vivo</span>
          </figure>
        </div>
      </section>

      <Band tone="night">
        <div className="bento" style={{ gap: 30 }}>
          <div className="span-5 reveal">
            <div className="kicker on-dark">White-label</div>
            <h2 className="h2 serif" style={{ color: "var(--white)", margin: "12px 0 10px" }}>Tu marca, en cada cotización.</h2>
            <p style={{ color: "var(--cream-muted)", fontSize: "var(--fs-140)", maxWidth: "40ch" }}>
              Logo, nombre y WhatsApp de tu agencia en el dossier. Para tu cliente, el trabajo es tuyo — el motor lo hizo en silencio.
            </p>
          </div>
          <div className="span-7 reveal" data-d="80">
            <div className="feature-card" style={{ borderTop: "0", paddingTop: 4 }}>
              <div className="fc-num">4×</div>
              <h3 style={{ color: "var(--white)" }}>margen declarado, no escondido</h3>
              <p style={{ color: "var(--cream-muted)" }}>Cobramos sobre costo real y lo publicamos. Tú pones tu marca y tu margen — la confianza no se improvisa.</p>
            </div>
          </div>
        </div>
      </Band>

      <Closing statement="¿Cuánto cuesta no responder en minutos?" cta={{ href: "/precios", label: "Ver precios" }} />
    </main>
  );
}
