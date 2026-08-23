import Link from "next/link";
import Image from "next/image";
import { Hero, Band, Closing } from "@/components/page-shell";

export const dynamic = "force-dynamic";

export const metadata = { title: "TRAZA · Demo París — Chihuahua→París, 72 noches", description: "Caso real: rutas regionales, estancia larga y la inversión hotel→piso que una agencia nunca te diría." };

export default function DemoParis() {
  return (
    <main>
      <Hero
        kicker="Demostración real · 21 ago 2026"
        title={<>Chihuahua → París, <em>72 noches.</em></>}
        lead="El caso que rompe a una agencia tradicional: origen regional, estancia larga, reglas de tránsito y una decisión de alojamiento que invierte todo."
        image="/img/paris-hero.webp"
      >
        <Link href="/quote/22222222-2222-2222-2222-222222222222" className="btn lime" style={{ marginTop: 22 }}>Abrir la cotización completa ↗</Link>
      </Hero>

      {/* findings as an editorial numbered list, not a flat card grid */}
      <section className="block wrap">
        <div className="section-head reveal">
          <div className="kicker">Lo que encontró el motor</div>
          <h2 className="h2 serif">Cuatro hallazgos que cambian el viaje.</h2>
        </div>
        <div className="numbered">
          {[
            ["No existe vuelo directo CUU–París", "La mejor estructura es SkyTeam con una escala en Ciudad de México. Sin tránsito en EUA: sin ESTA."],
            ["La tarifa honesta es una banda", "Publicamos el rango (USD 1,150–1,400 pp ida y vuelta con maleta) y lo etiquetamos como indicativo."],
            ["El hotel pierde por 3x", "72 noches de 4★ en París: MXN 250–330 mil. Un estudio amueblado: MXN 67–86 mil."],
            ["Schengen cabe justo", "72 noches dentro del límite de 90 días; pasaporte mexicano no requiere visa. Verificado contra fechas exactas."],
          ].map(([h, p], i) => (
            <div className="li reveal" key={h} data-d={String(i * 60)}>
              <span className="idx">0{i + 1}</span>
              <div><h3>{h}</h3><p>{p}</p></div>
            </div>
          ))}
        </div>
      </section>

      {/* the decisive inversion, big-number editorial band */}
      <Band tone="sand">
        <div className="bento" style={{ gap: 34 }}>
          <div className="span-7 reveal">
            <figure className="proof-frame" style={{ margin: 0 }}>
              <Image src="/img/night-flight.webp" alt="Regreso nocturno CDG→CUU" width={1024} height={600} style={{ width: "100%", height: "auto" }} />
              <span className="cap">Regreso CDG 11:45 → CUU 23:35</span>
            </figure>
          </div>
          <div className="span-5 reveal" data-d="80" style={{ display: "flex", alignItems: "center" }}>
            <div>
              <div className="kicker">La inversión de estadía</div>
              <div className="giant-num" style={{ color: "var(--orange)" }}>3×</div>
              <div className="giant-unit" style={{ marginBottom: 10 }}>más caro el hotel que el piso</div>
              <p style={{ fontSize: "var(--fs-140)", color: "var(--muted)", maxWidth: "38ch" }}>
                Mismo viaje, misma fecha. La diferencia de 72 noches separa una decisión inteligente de una que cuesta una fortuna.
              </p>
            </div>
          </div>
        </div>
      </Band>

      <section className="block-tight wrap" style={{ paddingBottom: 72, textAlign: "center" }}>
        <p className="serif" style={{ fontSize: "var(--fs-230)", maxWidth: "26ch", margin: "0 auto", letterSpacing: "-0.02em", fontStyle: "italic" }}>
          “La agencia del futuro no tendrá más opciones. Tendrá una mejor razón para cada decisión.”
        </p>
      </section>

      <Closing statement="Cada cifra de arriba tiene una fuente." cta={{ href: "/quote/22222222-2222-2222-2222-222222222222", label: "Ver la evidencia" }} />
    </main>
  );
}
