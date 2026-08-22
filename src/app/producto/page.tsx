import Link from "next/link";
import Image from "next/image";

export const metadata = { title: "TRAZA · Producto", description: "Dossier móvil con evidencia, costo total, reglas claras y monitoreo 24/7. La cotización que puedes auditar." };


export default function Producto() {
  return (
    <main>
      <section style={{ background: "var(--night)", color: "var(--white)", position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, opacity: 0.35 }}>
          <Image src="/img/airport.webp" alt="" fill priority sizes="100vw" style={{ objectFit: "cover" }} />
        </div>
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(rgba(16,25,39,.82), rgba(16,25,39,.9))" }} />
        <div className="wrap" style={{ position: "relative", zIndex: 2, padding: "72px 0 58px" }}>
          <div className="kicker on-dark">Producto</div>
          <h1 className="display" style={{ fontSize: "clamp(36px,5.6vw,64px)", margin: "14px 0 16px" }}>Una cotización que puedes auditar.</h1>
          <p className="lead" style={{ color: "var(--cream-muted)" }}>
            No es un buscador. Es un equipo de agentes que investiga tu viaje como un experto senior — y te enseña su trabajo.
          </p>
        </div>
      </section>

      <section className="block wrap">
        <div className="kicker reveal">Lo que recibes</div>
        <div className="grid grid-3" style={{ marginTop: 16 }}>
          {[
            ["Dossier móvil", "Una página clara con 3 opciones: menor costo aceptable, mejor valor y viaje más fluido."],
            ["Evidencia", "Cada precio y cada regla con fuente, hora de captura y método. Lo indicativo se etiqueta."],
            ["Costo total", "Vuelos + estadía + traslados + impuestos en una sola cifra comparable. Sin sorpresas."],
            ["Reglas en claro", "Equipaje, cambios, cancelaciones y riesgo de conexión explicados en español simple."],
            ["Documentos", "Pasaporte, visados, ESTA, Schengen: lo que aplica a tu ruta y tus fechas."],
            ["Monitoreo", "Después de reservar: vigilamos precio y disrupciones hasta que regreses a casa."],
          ].map(([h, p], i) => (
            <div key={h} className="card reveal" data-d={String(i * 60)}>
              <h3 style={{ fontSize: "var(--fs-180)", margin: "4px 0 8px", letterSpacing: "-0.02em" }}>{h}</h3>
              <p style={{ margin: 0, fontSize: "var(--fs-130)", color: "var(--muted)" }}>{p}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="block-tight wrap">
        <figure className="imgband reveal" style={{ margin: 0, minHeight: 260 }}>
          <Image src="/img/studio.webp" alt="Estudio amueblado" fill sizes="100vw" style={{ objectFit: "cover", maxHeight: 340 }} />
        </figure>
      </section>

      <section className="block-tight wrap-tight" style={{ textAlign: "center", paddingBottom: 70 }}>
        <h2 className="h2 serif reveal">Pruébalo con tu viaje real.</h2>
        <p className="lead reveal" data-d="60" style={{ margin: "12px auto 24px" }}>Una frase basta. El motor corre en vivo.</p>
        <Link href="/#consola" className="btn lime reveal" data-d="100">Abrir el motor ↗</Link>
      </section>
    </main>
  );
}
