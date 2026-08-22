import Link from "next/link";
import Image from "next/image";

export const metadata = { title: "TRAZA · Demo París — Chihuahua→París, 72 noches", description: "Caso real: rutas regionales, estancia larga y la inversión hotel→piso que una agencia nunca te diría." };


export default function DemoParis() {
  return (
    <main>
      <section style={{ position: "relative", background: "var(--night)", color: "var(--white)", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, opacity: 0.55 }}>
          <Image src="/img/paris-hero.webp" alt="" fill priority sizes="100vw" style={{ objectFit: "cover", objectPosition: "center 35%" }} />
        </div>
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(rgba(16,25,39,.78), rgba(16,25,39,.92))" }} />
        <div className="wrap" style={{ position: "relative", zIndex: 2, padding: "72px 0 58px" }}>
          <div className="kicker on-dark">Demostración real · 21 ago 2026</div>
          <h1 className="display" style={{ fontSize: "clamp(36px,5.6vw,64px)", margin: "14px 0 16px" }}>Chihuahua → París, 72 noches.</h1>
          <p className="lead" style={{ color: "var(--cream-muted)" }}>
            El caso que rompe a una agencia tradicional: origen regional, estancia larga, reglas de tránsito y una decisión de alojamiento que invierte todo.
          </p>
          <Link href="/quote/22222222-2222-2222-2222-222222222222" className="btn lime" style={{ marginTop: 22 }}>Abrir la cotización completa ↗</Link>
        </div>
      </section>

      <section className="block wrap-tight">
        <div className="kicker reveal">Lo que encontró el motor</div>
        <div style={{ display: "grid", gap: 12, marginTop: 16 }}>
          {[
            ["No existe vuelo directo CUU–París", "La mejor estructura es SkyTeam con una escala en Ciudad de México. Sin tránsito en EUA: sin ESTA."],
            ["La tarifa honesta es una banda", "Publicamos el rango (USD 1,150–1,400 pp ida y vuelta con maleta) y lo etiquetamos como indicativo."],
            ["El hotel pierde por 3x", "72 noches de 4★ en París: MXN 250–330 mil. Un estudio amueblado para las mismas fechas: MXN 67–86 mil."],
            ["Schengen cabe justo", "72 nochas dentro del límite de 90 días; pasaporte mexicano no requiere visa. Verificado contra fechas exactas."],
          ].map(([h, p], i) => (
            <div key={h} className="card reveal" data-d={String(i * 60)}>
              <h3 className="serif" style={{ fontSize: "var(--fs-200)", margin: "2px 0 8px", letterSpacing: "-0.02em" }}>{h}</h3>
              <p style={{ margin: 0, fontSize: "var(--fs-135)", color: "var(--muted)" }}>{p}</p>
            </div>
          ))}
        </div>

        <figure className="imgband reveal" style={{ margin: "26px 0", minHeight: 280 }}>
          <Image src="/img/night-flight.webp" alt="" fill sizes="(max-width:900px) 100vw, 840px" style={{ objectFit: "cover", maxHeight: 360 }} />
          <figcaption style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "60px 24px 18px", background: "linear-gradient(transparent, rgba(16,25,39,.9))", color: "var(--white)", fontSize: "var(--fs-130)" }}>
            Regreso CDG 11:45 → CUU 23:35, misma noche en casa.
          </figcaption>
        </figure>

        <div className="card reveal" style={{ textAlign: "center", background: "var(--sand)" }}>
          <p className="serif" style={{ fontSize: "var(--fs-230)", margin: 0, letterSpacing: "-0.02em", fontStyle: "italic" }}>
            “La agencia del futuro no tendrá más opciones. Tendrá una mejor razón para cada decisión.”
          </p>
        </div>
      </section>
    </main>
  );
}
