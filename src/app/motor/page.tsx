import Link from "next/link";
import { Hero, Band, Closing } from "@/components/page-shell";

export const dynamic = "force-dynamic";

export const metadata = { title: "TRAZA · El motor — seis agentes, una decisión", description: "Pipeline de seis agentes sobre DeepSeek: brief, rutas, tarifas, estadía larga, costo total y riesgo. Cada paso auditado." };

const AGENTS: { n: string; name: string; body: string }[] = [
  { n: "01", name: "Brief", body: "Convierte tu mensaje en restricciones estructuradas: pax, fechas, presupuesto, equipaje, flexibilidad." },
  { n: "02", name: "Rutas", body: "Evalúa aeropuertos vecinos (CUU, CJS, ELP, MTY, MEX) y reglas de tránsito. Rechaza escalas en EUA si sobran." },
  { n: "03", name: "Tarifas", body: "Estructuras de vuelo reales y banda de precio honesta, marcada como indicativa." },
  { n: "04", name: "Estadía", body: "La inversión de larga estancia: hotel por noche vs piso por mes. Con 72 noches la diferencia es 3x." },
  { n: "05", name: "Costo total", body: "Aritmética única: 3 paquetes comparables en MXN, USD y EUR. Caveats explícitos." },
  { n: "06", name: "Riesgo", body: "Conexiones, MCT, documentos, temporada. Lo que puede romper tu viaje, antes de que lo pagues." },
];

export default function Motor() {
  return (
    <main>
      <Hero
        kicker="El motor"
        title={<>Seis agentes. <em>Una decisión.</em></>}
        lead="Pipeline en paralelo sobre DeepSeek (OpenRouter). Cada paso queda registrado en el grafo de decisiones."
        stats={[
          { value: "6", label: "agentes en paralelo" },
          { value: "≈50s", label: "de corrida promedio" },
          { value: "100%", label: "de pasos auditados" },
        ]}
      />

      {/* the pipeline as a connected flow, not a flat wall */}
      <section className="block wrap">
        <div className="section-head reveal">
          <div className="kicker">Cómo trabaja</div>
          <h2 className="h2 serif">Un pipeline que investiga, comprueba y cotiza.</h2>
        </div>
        <div className="bento">
          {AGENTS.map((a, i) => (
            <div key={a.name} className={`feature-card reveal ${i === 1 || i === 4 ? "span-6" : "span-4"}`} data-d={String(i * 60)}>
              <div className="fc-num">{a.n}</div>
              <h3>{a.name}</h3>
              <p>{a.body}</p>
            </div>
          ))}
          <div className="span-12 reveal" data-d="360" style={{ marginTop: 4 }}>
            <div className="card" style={{ background: "var(--sand)", padding: "22px 24px", display: "flex", gap: 24, justifyContent: "space-between", flexWrap: "wrap", alignItems: "center" }}>
              <div style={{ maxWidth: "46ch" }}>
                <div className="kicker">Salvaguardas</div>
                <p style={{ margin: "8px 0 0", fontSize: "var(--fs-130)", color: "var(--muted)" }}>
                  Nada de precios inventados — los números entran solo desde fuentes capturadas, lo demás se etiqueta “indicativo”. Confianza visible: checkout &gt; pantalla viva &gt; caché &gt; estimado.
                </p>
              </div>
              <Link href="/#consola" className="btn lime">Correr el motor ↗</Link>
            </div>
          </div>
        </div>
      </section>

      <Band tone="night">
        <div className="bento" style={{ gap: 30 }} data-d="60">
          <div className="span-6 reveal">
            <div className="kicker on-dark">Humano al rescate</div>
            <h2 className="h2 serif" style={{ color: "var(--white)", margin: "12px 0 10px" }}>Dinero y baja confianza escalan.</h2>
            <p style={{ color: "var(--cream-muted)", fontSize: "var(--fs-140)", maxWidth: "46ch" }}>
              Un asesor revisa las decisiones sensibles. Su corrección vuelve al sistema — el motor aprende de cada viaje.
            </p>
          </div>
          <div className="span-6 reveal" data-d="120">
            <div className="numbered" style={{ color: "var(--white)" }}>
              {[
                ["Captura", "checkout > pantalla viva > caché > estimado"],
                ["Verifica", "otra capa intenta romper la recomendación"],
                ["Cotiza", "tres opciones auditables, listas para decidir"],
              ].map(([h, p], i) => (
                <div className="li" key={h}>
                  <span className="idx">0{i + 1}</span>
                  <div><h3 style={{ color: "var(--white)" }}>{h}</h3><p style={{ color: "var(--cream-muted)" }}>{p}</p></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Band>

      <Closing statement="Corre tu viaje y mira el motor trabajar." cta={{ href: "/#consola", label: "Abrir la consola" }} />
    </main>
  );
}
