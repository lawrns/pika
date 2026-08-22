import Link from "next/link";
import MeshGradient from "@/components/mesh-gradient";

export const metadata = { title: "TRAZA · El motor — seis agentes, una decisión", description: "Pipeline de seis agentes sobre DeepSeek: brief, rutas, tarifas, estadía larga, costo total y riesgo. Cada paso auditado." };


export default function Motor() {
  const agents: [string, string, string][] = [
    ["01", "Brief", "Convierte tu mensaje en restricciones estructuradas: pax, fechas, presupuesto, equipaje, flexibilidad."],
    ["02", "Rutas", "Evalúa aeropuertos vecinos (CUU, CJS, ELP, MTY, MEX) y reglas de tránsito. Rechaza escalas en EUA si sobran."],
    ["03", "Tarifas", "Estructuras de vuelo reales (aerolínea, conexión, duración) y banda de precio honesta, marcada como indicativa."],
    ["04", "Estadía", "La inversión de larga estancia: hotel por noche vs piso amueblado por mes. Con 72 noches la diferencia es 3x."],
    ["05", "Costo total", "Aritmética única: 3 paquetes comparables en MXN, USD y EUR. Caveats explícitos."],
    ["06", "Riesgo", "Conexiones, MCT, documentos, temporada. Lo que puede romper tu viaje, antes de que lo pagues."],
  ];
  return (
    <main>
      <section style={{ position: "relative", background: "var(--night)", color: "var(--white)", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, opacity: 0.4 }}><MeshGradient speed={5} grain={0.7} /></div>
        <div className="wrap" style={{ position: "relative", zIndex: 1, padding: "72px 0 58px" }}>
          <div className="kicker on-dark">El motor</div>
          <h1 className="display" style={{ fontSize: "clamp(36px,5.6vw,64px)", margin: "14px 0 16px" }}>Seis agentes. Una decisión.</h1>
          <p className="lead" style={{ color: "var(--cream-muted)" }}>
            Pipeline en paralelo sobre DeepSeek (OpenRouter). Cada paso queda registrado en el grafo de decisiones.
          </p>
        </div>
      </section>

      <section className="block wrap">
        <div className="grid grid-3">
          {agents.map(([n, h, p], i) => (
            <article key={n} className="card reveal" data-d={String(i * 60)} style={{ minHeight: 190 }}>
              <div className="mono" style={{ fontSize: "var(--fs-105)", fontWeight: 700, letterSpacing: "0.14em", color: "var(--orange)" }}>{n}</div>
              <h3 className="serif" style={{ fontSize: "var(--fs-220)", margin: "42px 0 8px", letterSpacing: "-0.02em" }}>{h}</h3>
              <p style={{ margin: 0, fontSize: "var(--fs-130)", color: "var(--muted)" }}>{p}</p>
            </article>
          ))}
        </div>

        <div className="card reveal" style={{ marginTop: 24, background: "var(--sand)" }}>
          <div className="kicker">Salvaguardas</div>
          <ul style={{ margin: "12px 0 0", paddingLeft: 20, fontSize: "var(--fs-140)", display: "grid", gap: 8 }}>
            <li><strong>Nada de precios inventados:</strong> los números entran solo desde fuentes capturadas; lo demás se etiqueta “indicativo”.</li>
            <li><strong>Confianza visible:</strong> checkout &gt; pantalla viva &gt; caché &gt; estimado.</li>
            <li><strong>Humano al rescate:</strong> dinero y baja confianza escalan a un asesor — su corrección entrena al sistema.</li>
          </ul>
        </div>
        <div style={{ marginTop: 26, textAlign: "center" }}>
          <Link href="/#consola" className="btn lime">Correr el motor ↗</Link>
        </div>
      </section>
    </main>
  );
}
