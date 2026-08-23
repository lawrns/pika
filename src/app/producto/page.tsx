import Image from "next/image";
import { Hero, Band, Closing } from "@/components/page-shell";

export const dynamic = "force-dynamic";

export const metadata = { title: "TRAZA · Producto", description: "Dossier móvil con evidencia, costo total, reglas claras y monitoreo 24/7. La cotización que puedes auditar." };

const FEATURES: { n: string; unit?: string; title: string; body: string }[] = [
  { n: "03", title: "Tres opciones, un criterio", body: "Menor costo aceptable, mejor valor y viaje más fluido. Cada una con el mismo desglose, comparables de un vistazo." },
  { n: "100%", title: "Evidencia o se dice", body: "Cada precio y regla con fuente, hora de captura y método. Lo indicativo se etiqueta como tal. Nunca un número sin origen." },
  { n: "01", title: "Costo total, no aforos", body: "Vuelos + estadía + traslados + impuestos en una sola cifra comparable. Sin sorpresas en el checkout." },
  { n: "24/7", title: "Monitoreo tras reservar", body: "Vigilamos precio, cambios de horario y disrupciones hasta que vuelves a casa." },
  { n: "✓", title: "Reglas en español simple", body: "Equipaje, cambios, cancelaciones y riesgo de conexión, sin letra chica." },
  { n: "✓", title: "Documentos al día", body: "Pasaporte, visados, ESTA, Schengen: lo que aplica a tu ruta y tus fechas exactas." },
];

export default function Producto() {
  return (
    <main>
      <Hero
        kicker="Producto"
        title={<>Una cotización que <em>puedes auditar.</em></>}
        lead="No es un buscador. Es un equipo de agentes que investiga tu viaje como un experto senior — y te enseña su trabajo."
        image="/img/airport.webp"
        stats={[
          { value: "6", label: "agentes por cotización" },
          { value: "≈50s", label: "de investigación en vivo" },
          { value: "100%", label: "de afirmaciones trazables" },
        ]}
      />

      {/* product proof — framed screenshot does the selling */}
      <section className="block wrap">
        <div className="bento">
          <div className="span-8 reveal">
            <figure className="proof-frame" style={{ margin: 0 }}>
              <Image src="/img/studio.webp" alt="Dossier móvil de TRAZA" width={1024} height={640} style={{ width: "100%", height: "auto" }} />
              <span className="cap">Cotización · 3 opciones · evidencia</span>
            </figure>
          </div>
          <div className="span-4 reveal" data-d="80" style={{ display: "flex", alignItems: "center" }}>
            <div>
              <div className="kicker">El entregable</div>
              <h2 className="h2 serif" style={{ margin: "10px 0 12px" }}>Un dossier móvil, no un chat infinito.</h2>
              <p className="lead" style={{ fontSize: "var(--fs-140)" }}>
                Tres caminos claros, cada uno con su costo total, su evidencia y sus reglas. El cliente entiende la decisión en una pantalla.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* features — bento with one dominant tile */}
      <section className="block wrap">
        <div className="section-head reveal">
          <div className="kicker">Lo que recibes</div>
          <h2 className="h2 serif">Seis cosas que una cotización normal no te da.</h2>
        </div>
        <div className="bento">
          {FEATURES.map((f, i) => (
            <div
              key={f.title}
              className={`feature-card reveal ${i === 1 ? "span-6" : i === 0 ? "span-6" : "span-4"}`}
              data-d={String(i * 60)}
            >
              <div className="fc-num">{f.n}<small>{f.unit ?? ""}</small></div>
              <h3>{f.title}</h3>
              <p>{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* full-bleed band — the inversion story, big number */}
      <Band tone="night" style={{ padding: "58px 0" }}>
        <div className="bento" style={{ gap: 34 }}>
          <div className="span-5 reveal">
            <div className="kicker on-dark">La estadía larga</div>
            <h2 className="h2 serif" style={{ margin: "12px 0 10px", color: "var(--white)" }}>El hotel pierde por 3×.</h2>
            <p style={{ color: "var(--cream-muted)", fontSize: "var(--fs-140)", maxWidth: "42ch" }}>
              Para más de 21 noches, TRAZA invierte el análisis: compara el hotel por noche contra un estudio amueblado por mes. Casi siempre gana el piso.
            </p>
          </div>
          <div className="span-7 reveal" data-d="80">
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
              <div>
                <div className="giant-num" style={{ color: "var(--orange)" }}>3×</div>
                <div className="giant-unit">más caro el hotel</div>
              </div>
              <div>
                <div className="mono" style={{ color: "var(--cream-muted)", fontSize: "var(--fs-110)", marginBottom: 6 }}>72 noches · París</div>
                <div className="giant-num" style={{ color: "var(--lime)" }}>67–86<small style={{ fontSize: ".5em", color: "var(--cream-muted)" }}> mil MXN</small></div>
                <div className="giant-unit">vs 250–330 mil</div>
              </div>
            </div>
          </div>
        </div>
      </Band>

      <section className="block-tight wrap">
        <div className="numbered">
          {[
            ["Escribe tu viaje", "Una frase: origen, destino, fechas, cuántos viajan."],
            ["Los agentes investigan", "Rutas sin EUA si no quieres, tarifas, estadía, costo, riesgo."],
            ["Recibes 3 opciones", "Cada una con evidencia, fuente y reglas en claro."],
            ["Aprueba y bloquea", "Por WhatsApp con un asesor. Emisión en 24–48 h."],
          ].map(([h, p], i) => (
            <div className="li reveal" key={h} data-d={String(i * 60)}>
              <span className="idx">0{i + 1}</span>
              <div><h3>{h}</h3><p>{p}</p></div>
            </div>
          ))}
        </div>
      </section>

      <Closing statement="Pruébalo con tu viaje real." cta={{ href: "/#consola", label: "Abrir el motor" }} />
    </main>
  );
}
