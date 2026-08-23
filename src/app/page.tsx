export const dynamic = "force-dynamic";

import Link from "next/link";
import Image from "next/image";
import EngineConsole from "@/components/engine-console";
import MeshGradient from "@/components/mesh-gradient";

export default function Home() {
  return (
    <main>
      {/* HERO — night navy w/ mesh + Paris photo */}
      <section style={{ position: "relative", background: "var(--night)", color: "var(--white)", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, opacity: 0.5 }}>
          <Image src="/img/paris-hero.webp" alt="" fill priority sizes="100vw" style={{ objectFit: "cover", objectPosition: "center 30%" }} />
        </div>
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(100deg, rgba(16,25,39,0.94) 0%, rgba(16,25,39,0.78) 46%, rgba(16,25,39,0.42) 100%)" }} />
        <div style={{ position: "absolute", inset: 0, opacity: 0.32 }}>
          <MeshGradient speed={4} grain={0.6} />
        </div>
        <div className="wrap" style={{ position: "relative", zIndex: 2, padding: "92px 0 72px", display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(330px,1fr))", gap: 44, alignItems: "center" }}>
          <div>
            <div className="kicker on-dark">Travel Intelligence Network · México</div>
            <h1 className="display" style={{ margin: "18px 0 22px" }}>
              <span className="es">De un mensaje a un viaje <em>comprobado.</em></span>
              <span className="en">From a message to a <em>proven</em> trip.</span>
            </h1>
            <p className="lead" style={{ color: "var(--cream-muted)" }}>
              <span className="es">
                Escribe tu viaje en una frase. Seis agentes investigan rutas,
                tarifas y estancias largas, verifican cada dato y te entregan
                tres opciones con fuente, hora y nivel de confianza.
              </span>
              <span className="en">
                Write your trip in a sentence. Six agents research routes,
                fares and long stays, verify every data point and deliver
                three options with source, time and confidence level.
              </span>
            </p>
            <div className="chips" style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 26 }}>
              {[
                ["Cotizaciones <10 min", "Quotes <10 min"],
                ["Costo real", "Real cost"],
                ["Evidencia visible", "Visible evidence"],
                ["Monitoreo continuo", "Continuous monitoring"],
              ].map(([es, en]) => (
                <span key={es} className="pill" style={{ background: "var(--white-a06)", borderColor: "var(--cream-line-strong)", color: "rgba(255,255,255,0.8)" }}>
                  <span className="es">{es}</span>
                  <span className="en">{en}</span>
                </span>
              ))}
            </div>
            <div style={{ display: "flex", gap: 12, marginTop: 30, flexWrap: "wrap" }}>
              <a href="#consola" className="btn lime">
                <span className="es">Cotiza tu viaje gratis</span>
                <span className="en">Quote your trip for free</span>
              </a>
              <Link href="/demo-paris" className="btn ghost on-dark">
                <span className="es">Ver demo París</span>
                <span className="en">View Paris demo</span>
              </Link>
            </div>
          </div>

          {/* incoming request artifact */}
          <aside className="card reveal" data-d="120" style={{ transform: "rotate(1.4deg)", boxShadow: "0 34px 90px rgba(0,0,0,.45)", padding: 24, borderRadius: 4, color: "var(--ink)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--fs-95)", letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--muted)" }}>
              <span>
                <span className="es">Solicitud entrante</span>
                <span className="en">Incoming request</span>
              </span>
              <span>WhatsApp · 20:16</span>
            </div>
            <p className="serif" style={{ fontSize: "var(--fs-230)", lineHeight: 1.28, margin: "38px 0 30px", letterSpacing: "-0.02em", fontWeight: 400 }}>
              <span className="es">“Una pareja de Chihuahua a París. Del 20 de septiembre al 1 de diciembre. Vuelo y hotel. Encuéntrame lo mejor.”</span>
              <span className="en">“A couple from Chihuahua to Paris. September 20 to December 1. Flight and hotel. Find me the best.”</span>
            </p>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid var(--line)", borderBottom: "1px solid var(--line)", padding: "14px 0" }}>
              <div><b style={{ display: "block", fontSize: "var(--fs-260)", letterSpacing: "-0.04em" }}>CUU</b><span style={{ fontSize: "var(--fs-100)", color: "var(--muted)" }}>Chihuahua</span></div>
              <span style={{ color: "var(--orange)", fontSize: "var(--fs-190)" }}>✦ →</span>
              <div style={{ textAlign: "right" }}><b style={{ display: "block", fontSize: "var(--fs-260)", letterSpacing: "-0.04em" }}>PAR</b><span style={{ fontSize: "var(--fs-100)", color: "var(--muted)" }}>París</span></div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 15, fontSize: "var(--fs-110)", color: "var(--muted)" }}>
              <span className="dot" />
              <span>
                <span className="es">6 agentes investigando · fuentes y precios en verificación</span>
                <span className="en">6 agents researching · sources and prices verifying</span>
              </span>
            </div>
          </aside>
        </div>
      </section>

      {/* LIVE ENGINE */}
      <section id="consola" className="block wrap-tight">
        <div className="kicker reveal">
          <span className="es">El motor · en vivo</span>
          <span className="en">The engine · live</span>
        </div>
        <h2 className="h2 serif reveal" data-d="60" style={{ margin: "10px 0 8px" }}>
          <span className="es">Escríbelo como se lo dirías a un asesor.</span>
          <span className="en">Write it as you would tell an advisor.</span>
        </h2>
        <p className="lead reveal" data-d="100" style={{ marginBottom: 24 }}>
          <span className="es">Corre el pipeline real (DeepSeek vía OpenRouter): brief → ruta → tarifas → estadía → costo total → riesgo. Todo queda auditado en la base.</span>
          <span className="en">Run the real pipeline (DeepSeek via OpenRouter): brief → route → airfare → stay → total cost → risk. Everything is audited in the database.</span>
        </p>
        <div className="reveal" data-d="140"><EngineConsole humanWhatsapp="5216141234567" /></div>
      </section>

      {/* MANIFESTO — 3 color cards (original palette) */}
      <section className="block-tight" style={{ background: "var(--sand)" }}>
        <div className="wrap">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 40, alignItems: "end", marginBottom: 26 }}>
            <div>
              <div className="kicker reveal">
                <span className="es">La oportunidad</span>
                <span className="en">The opportunity</span>
              </div>
              <h2 className="h2 reveal" data-d="60" style={{ margin: "10px 0 0" }}>
                <span className="es">La agencia tradicional vende acceso. TRAZA vende certeza.</span>
                <span className="en">Traditional agencies sell access. TRAZA sells certainty.</span>
              </h2>
            </div>
            <p className="reveal" data-d="100" style={{ margin: 0, fontSize: "var(--fs-135)", color: "var(--muted)" }}>
              <span className="es">El inventario ya está en internet. Lo escaso es convertir miles de opciones, reglas y riesgos en una recomendación confiable antes de que el precio cambie.</span>
              <span className="en">Inventory is already online. What is scarce is turning thousands of options, rules and risks into a reliable recommendation before the price changes.</span>
            </p>
          </div>
          <div className="grid grid-3">
            <article className="bigcard c-blue reveal">
              <div className="mono" style={{ fontSize: "var(--fs-105)", fontWeight: 700, letterSpacing: "0.12em" }}>
                <span className="es">01 · VELOCIDAD</span>
                <span className="en">01 · SPEED</span>
              </div>
              <h3>
                <span className="es">Minutos, no días</span>
                <span className="en">Minutes, not days</span>
              </h3>
              <p>
                <span className="es">Agentes especializados investigan en paralelo y producen una primera cotización mientras una agencia convencional sigue interpretando el brief.</span>
                <span className="en">Specialized agents research in parallel and produce a first quote while a conventional agency is still interpreting the brief.</span>
              </p>
            </article>
            <article className="bigcard c-orange reveal" data-d="80">
              <div className="mono" style={{ fontSize: "var(--fs-105)", fontWeight: 700, letterSpacing: "0.12em" }}>
                <span className="es">02 · PROFUNDIDAD</span>
                <span className="en">02 · DEPTH</span>
              </div>
              <h3>
                <span className="es">El costo que sí pagarás</span>
                <span className="en">The cost you actually pay</span>
              </h3>
              <p>
                <span className="es">Equipaje, traslados, escalas, reglas, riesgo, impuestos y hotel se convierten en una sola decisión comparable.</span>
                <span className="en">Baggage, transfers, layovers, rules, risk, taxes and hotel become a single comparable decision.</span>
              </p>
            </article>
            <article className="bigcard c-lime reveal" data-d="160">
              <div className="mono" style={{ fontSize: "var(--fs-105)", fontWeight: 700, letterSpacing: "0.12em" }}>
                <span className="es">03 · CONFIANZA</span>
                <span className="en">03 · TRUST</span>
              </div>
              <h3>
                <span className="es">Cada afirmación se prueba</span>
                <span className="en">Every claim is proven</span>
              </h3>
              <p>
                <span className="es">Fuente, hora, condiciones y nivel de confianza. La interfaz muestra lo que sabemos, lo que cambia y lo que falta confirmar.</span>
                <span className="en">Source, time, conditions and confidence level. The interface shows what we know, what fluctuates and what remains to be confirmed.</span>
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* IMAGE BAND — night flight */}
      <section className="wrap">
        <figure className="imgband reveal" style={{ margin: 0, minHeight: 320 }}>
          <Image src="/img/night-flight.webp" alt="Vuelo nocturno sobre el Atlántico" fill sizes="(max-width:900px) 100vw, 1100px" style={{ objectFit: "cover", maxHeight: 420 }} />
          <figcaption style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "70px 26px 20px", background: "linear-gradient(transparent, rgba(16,25,39,.88))", color: "var(--white)" }}>
            <span className="serif" style={{ fontSize: clampFs(), letterSpacing: "-0.02em" }}>
              <span className="es">Cotizamos mientras duermes. Monitoreamos mientras vuelas.</span>
              <span className="en">We quote while you sleep. We monitor while you fly.</span>
            </span>
          </figcaption>
        </figure>
      </section>

      {/* STANDARDS */}
      <section className="block wrap">
        <div className="kicker reveal">
          <span className="es">El estándar</span>
          <span className="en">The standard</span>
        </div>
        <h2 className="h2 serif reveal" data-d="60" style={{ margin: "10px 0 28px" }}>
          <span className="es">Cada afirmación lleva fuente, hora y confianza.</span>
          <span className="en">Every claim carries source, time and confidence.</span>
        </h2>
        <div className="grid grid-4">
          {[
            [["<10 min", "<10 min"], ["primera cotización objetivo", "first target quote"]],
            [["3", "3"], ["decisiones verdaderamente distintas", "truly distinct decisions"]],
            [["100%", "100%"], ["de afirmaciones trazables", "traceable claims"]],
            [["24/7", "24/7"], ["monitoreo hasta tu regreso", "monitoring until your return"]],
          ].map(([n, t], i) => (
            <div key={n[0]} className="card reveal" data-d={String(i * 70)}>
              <div className="serif" style={{ fontSize: "var(--fs-340)", fontWeight: 700, letterSpacing: "-0.03em" }}>{n[0]}</div>
              <div style={{ color: "var(--muted)", fontSize: "var(--fs-125)", marginTop: 6 }}>
                <span className="es">{t[0]}</span>
                <span className="en">{t[1]}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* MOAT — dark band */}
      <section className="block" style={{ background: "var(--night)", color: "var(--white)" }}>
        <div className="wrap" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 14 }}>
          <article style={{ border: "1px solid var(--cream-line)", borderRadius: 14, padding: 26, minHeight: 300, background: "var(--white-a04)" }}>
            <div className="kicker on-dark reveal">
              <span className="es">Activo propietario</span>
              <span className="en">Proprietary asset</span>
            </div>
            <h3 className="serif reveal" data-d="60" style={{ fontSize: "var(--fs-270)", letterSpacing: "-0.03em", margin: "54px 0 12px" }}>Mexico Travel Decision Graph</h3>
            <p className="reveal" data-d="100" style={{ fontSize: "var(--fs-130)", color: "var(--cream-muted)", margin: 0 }}>
              <span className="es">Cada brief conecta restricciones, opciones observadas, precios, reglas, fallas, recomendación, elección, booking y resultado del viaje.</span>
              <span className="en">Each brief connects constraints, observed options, prices, rules, failures, recommendation, choice, booking and trip outcome.</span>
            </p>
            <ul className="reveal" data-d="140" style={{ listStyle: "none", padding: 0, margin: "20px 0 0" }}>
              {[
                ["Predice bookability y costo oculto", "Predicts bookability and hidden cost"],
                ["Ranquea proveedores por confiabilidad real", "Ranks providers by actual reliability"],
                ["Entrena agentes con casos propios", "Trains agents with proprietary cases"],
                ["Personaliza sin empezar desde cero", "Personalizes without starting from scratch"],
              ].map(([es, en]) => (
                <li key={es} style={{ borderTop: "1px solid var(--cream-line)", padding: "8px 0", fontSize: "var(--fs-120)" }}>
                  <span className="es">{es}</span>
                  <span className="en">{en}</span>
                </li>
              ))}
            </ul>
          </article>
          <article style={{ border: "1px solid var(--cream-line)", borderRadius: 14, padding: 26, minHeight: 300 }}>
            <div className="kicker reveal" style={{ color: "var(--electric)" }}>Flywheel</div>
            <h3 className="serif reveal" data-d="60" style={{ fontSize: "var(--fs-270)", letterSpacing: "-0.03em", margin: "54px 0 12px" }}>
              <span className="es">Más viajes → mejores decisiones → más confianza</span>
              <span className="en">More trips → better decisions → more trust</span>
            </h3>
            <p className="reveal" data-d="100" style={{ fontSize: "var(--fs-130)", color: "var(--cream-muted)", margin: 0 }}>
              <span className="es">Mejores cotizaciones convierten más. Más conversiones producen resultados observables. Esos resultados reducen costo, tiempo y error.</span>
              <span className="en">Better quotes convert more. More conversions produce observable results. Those results reduce cost, time and error.</span>
            </p>
            <ul className="reveal" data-d="140" style={{ listStyle: "none", padding: 0, margin: "20px 0 0" }}>
              {[
                ["Datos de intención que un OTA no captura", "Intent data an OTA cannot capture"],
                ["Razones de rechazo, no solo clics", "Rejection reasons, not just clicks"],
                ["Memoria de disrupciones e intervenciones", "Memory of disruptions and interventions"],
                ["Distribución acumulativa vía asesores", "Cumulative distribution via travel advisors"],
              ].map(([es, en]) => (
                <li key={es} style={{ borderTop: "1px solid var(--cream-line)", padding: "8px 0", fontSize: "var(--fs-120)" }}>
                  <span className="es">{es}</span>
                  <span className="en">{en}</span>
                </li>
              ))}
            </ul>
          </article>
        </div>
      </section>

      {/* WEDGE — studio image split */}
      <section className="block wrap" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))", gap: 36, alignItems: "center" }}>
        <figure className="imgband reveal" style={{ margin: 0, minHeight: 340 }}>
          <Image src="/img/studio.webp" alt="Estudio amueblado en París" fill sizes="(max-width:900px) 100vw, 520px" style={{ objectFit: "cover", maxHeight: 420 }} />
        </figure>
        <div>
          <div className="kicker reveal">
            <span className="es">El wedge mexicano</span>
            <span className="en">The Mexican wedge</span>
          </div>
          <h2 className="h2 serif reveal" data-d="60" style={{ margin: "10px 0 14px" }}>
            <span className="es">Comenzar donde la complejidad ya duele.</span>
            <span className="en">Starting where complexity already hurts.</span>
          </h2>
          <p className="lead reveal" data-d="100">
            <span className="es">Internacional complejo desde ciudades regionales: 72 noches cambian la respuesta de hotel a piso amueblado. Una agencia tradicional nunca te lo va a decir.</span>
            <span className="en">Complex international travel from regional cities: 72 nights change the answer from hotel to furnished apartment. A traditional agency will never tell you that.</span>
          </p>
          <div style={{ display: "flex", gap: 10, marginTop: 20, flexWrap: "wrap" }}>
            {[
              ["Regional → mundo", "Regional → world"],
              ["Complejidad rentable", "Profitable complexity"],
              ["WhatsApp primero", "WhatsApp first"],
              ["Humano cuando importa", "Human when it matters"],
            ].map(([es, en]) => (
              <span key={es} className="pill">
                <span className="es">{es}</span>
                <span className="en">{en}</span>
              </span>
            ))}
          </div>
          <div style={{ marginTop: 24 }}>
            <Link href="/producto" className="btn ghost">
              <span className="es">Ver el producto →</span>
              <span className="en">See the product →</span>
            </Link>
          </div>
        </div>
      </section>

      {/* FOR AGENCIES — SaaS wedge */}
      <section className="block-tight wrap">
        <div className="card feature reveal" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 26, alignItems: "center", padding: 28 }}>
          <div>
            <div className="kicker">
              <span className="es">Para agencias de viajes</span>
              <span className="en">For travel agencies</span>
            </div>
            <h3 className="serif" style={{ fontSize: "var(--fs-280)", margin: "10px 0 10px", letterSpacing: "-0.025em" }}>
              <span className="es">El motor detrás de tu agencia, no otro competidor.</span>
              <span className="en">The engine behind your agency, not another competitor.</span>
            </h3>
            <p style={{ color: "var(--muted)", fontSize: "var(--fs-140)", margin: "0 0 16px" }}>
              <span className="es">Conecta tu WhatsApp y correo. TRAZA investiga y arma el dossier con tu marca; tu asesor aprueba y envía. De horas a minutos, con margen transparente ×4 sobre costo.</span>
              <span className="en">Connect your WhatsApp and email. TRAZA researches and builds the dossier with your brand; your advisor approves and sends. From hours to minutes, with transparent 4x margin over cost.</span>
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link href="/agencias" className="btn ghost">
                <span className="es">Ver TRAZA para agencias</span>
                <span className="en">TRAZA for agencies</span>
              </Link>
              <Link href="/precios" className="btn ghost">
                <span className="es">Precios</span>
                <span className="en">Pricing</span>
              </Link>
            </div>
          </div>
          <div style={{ display: "grid", gap: 8, fontSize: "var(--fs-130)" }}>
            {[
              [["$149", "$149"], ["Despegue · 1–3 asesores", "Takeoff · 1–3 advisors"]],
              [["$449", "$449"], ["Corredor · 4–15 asesores, ilimitado justo", "Corridor · 4–15 advisors, fair unlimited"]],
              [["$1,199", "$1,199"], ["Flota · 16+ asesores, SLA 99.9%", "Fleet · 16+ advisors, 99.9% SLA"]],
            ].map(([pr, t]) => (
              <div key={pr[0]} style={{ display: "flex", gap: 14, alignItems: "baseline", borderTop: "1px solid var(--line)", paddingTop: 8 }}>
                <b className="serif" style={{ fontSize: "var(--fs-240)", letterSpacing: "-0.02em", minWidth: 86 }}>{pr[0]}</b>
                <span style={{ color: "var(--muted)" }}>
                  <span className="es">{t[0]}</span>
                  <span className="en">{t[1]}</span>
                </span>
              </div>
            ))}
            <div style={{ fontSize: "var(--fs-115)", color: "var(--muted)", marginTop: 4 }}>
              <span className="es">USD/mes · anual −17% · markup ×4 declarado sobre COGS</span>
              <span className="en">USD/mo · annual −17% · declared 4x markup over COGS</span>
            </div>
          </div>
        </div>
      </section>

      {/* TRUST STRIP — Pilot program transparency */}
      <section className="block-tight" style={{ background: "var(--sand)" }}>
        <div className="wrap">
          <div style={{ marginBottom: 24 }}>
            <div className="kicker reveal">
              <span className="es">Confianza · Piloto</span>
              <span className="en">Trust · Pilot</span>
            </div>
            <h2 className="h2 serif reveal" data-d="60" style={{ margin: "10px 0 0" }}>
              <span className="es">Primeras 50 cotizaciones instrumentadas</span>
              <span className="en">First 50 instrumented quotations</span>
            </h2>
          </div>
          <div className="grid grid-3">
            <article className="card reveal" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", minHeight: 200 }}>
              <div>
                <h3 style={{ fontSize: "var(--fs-180)", margin: "4px 0 8px", letterSpacing: "-0.02em" }}>
                  <span className="es">Piloto fundador</span>
                  <span className="en">Founding pilot</span>
                </h3>
                <p style={{ margin: "0 0 16px", fontSize: "var(--fs-130)", color: "var(--muted)" }}>
                  <span className="es">Precio congelado 12 meses para primeras 10 agencias</span>
                  <span className="en">Price frozen for 12 months for first 10 agencies</span>
                </p>
              </div>
              <div>
                <Link href="/precios" className="btn ghost sm">
                  <span className="es">Ver precios ↗</span>
                  <span className="en">View pricing ↗</span>
                </Link>
              </div>
            </article>

            <article className="card reveal" data-d="80" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", minHeight: 200 }}>
              <div>
                <h3 style={{ fontSize: "var(--fs-180)", margin: "4px 0 8px", letterSpacing: "-0.02em" }}>
                  <span className="es">Evidencia pública</span>
                  <span className="en">Public evidence</span>
                </h3>
                <p style={{ margin: "0 0 16px", fontSize: "var(--fs-130)", color: "var(--muted)" }}>
                  <span className="es">Cada cotización auditable con fuente y hora</span>
                  <span className="en">Every quote auditable with source and timestamp</span>
                </p>
              </div>
              <div>
                <Link href="/demo-paris" className="btn ghost sm">
                  <span className="es">Ver demo París ↗</span>
                  <span className="en">View Paris demo ↗</span>
                </Link>
              </div>
            </article>

            <article className="card reveal" data-d="160" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", minHeight: 200 }}>
              <div>
                <h3 style={{ fontSize: "var(--fs-180)", margin: "4px 0 8px", letterSpacing: "-0.02em" }}>
                  <span className="es">Sin letra chica</span>
                  <span className="en">No fine print</span>
                </h3>
                <p style={{ margin: "0 0 16px", fontSize: "var(--fs-130)", color: "var(--muted)" }}>
                  <span className="es">Markup ×4 declarado sobre costo real</span>
                  <span className="en">Declared 4x markup over real cost</span>
                </p>
              </div>
              <div>
                <Link href="/precios" className="btn ghost sm">
                  <span className="es">Ver precios ↗</span>
                  <span className="en">View pricing ↗</span>
                </Link>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* ROADMAP strip */}
      <section className="block-tight" style={{ background: "var(--blue)", color: "var(--white)" }}>
        <div className="wrap" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(250px,1fr))", gap: 14 }}>
          {[
            [["0–30 DÍAS", "0–30 DAYS"], ["Concierge instrumentado", "Instrumented concierge"], ["WhatsApp + agentes en paralelo + verificador humano. 50 cotizaciones reales.", "WhatsApp + parallel agents + human verifier. 50 real quotes."]],
            [["31–60 DÍAS", "31–60 DAYS"], ["Motor repetible", "Repeatable engine"], ["Plantillas por corredor, scoring, fuente visible, seguimiento automático.", "Templates by corridor, scoring, visible source, automated tracking."]],
            [["61–90 DÍAS", "61–90 DAYS"], ["Prueba comercial", "Commercial trial"], ["Cien clientes, fee de diseño, cohortes, NPS, errores medidos.", "One hundred clients, design fee, cohorts, NPS, measured error rate."]],
          ].map(([b, h, p], i) => (
            <article key={b[0]} className="reveal" data-d={String(i * 80)} style={{ background: "rgba(255,255,255,0.09)", border: "1px solid rgba(255,255,255,0.18)", borderRadius: 12, padding: 22, minHeight: 190 }}>
              <div className="mono" style={{ color: "var(--lime)", fontSize: "var(--fs-105)", fontWeight: 700, letterSpacing: "0.1em" }}>
                <span className="es">{b[0]}</span>
                <span className="en">{b[1]}</span>
              </div>
              <h3 style={{ fontSize: "var(--fs-190)", margin: "40px 0 8px", letterSpacing: "-0.02em" }}>
                <span className="es">{h[0]}</span>
                <span className="en">{h[1]}</span>
              </h3>
              <p style={{ margin: 0, fontSize: "var(--fs-120)", color: "rgba(255,255,255,0.7)" }}>
                <span className="es">{p[0]}</span>
                <span className="en">{p[1]}</span>
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* THESIS */}
      <section style={{ background: "var(--orange)", color: "var(--white)", padding: "76px 0" }}>
        <div className="wrap-tight">
          <blockquote className="serif reveal" style={{ margin: 0, fontSize: "clamp(30px,4.6vw,56px)", lineHeight: 1.04, letterSpacing: "-0.045em", fontStyle: "italic" }}>
            <span className="es">La agencia del futuro no tendrá más opciones. Tendrá una mejor razón para cada decisión.</span>
            <span className="en">The agency of the future will not have more options. It will have a better reason for every decision.</span>
          </blockquote>
          <small className="reveal" data-d="100" style={{ display: "block", marginTop: 22, fontSize: "var(--fs-115)", color: "rgba(255,255,255,0.75)" }}>
            <span className="es">TRAZA · Nombre de trabajo sujeto a validación legal, lingüística, de marca y dominio.</span>
            <span className="en">TRAZA · Working name subject to legal, linguistic, brand and domain validation.</span>
          </small>
        </div>
      </section>

      {/* STICKY MOBILE BOTTOM BAR */}
      <div className="mobile-bottom-bar">
        <a href="#consola" className="btn lime" style={{ width: "100%", justifyContent: "center" }}>
          <span className="es">Cotiza tu viaje gratis</span>
          <span className="en">Quote your trip for free</span>
        </a>
      </div>

      <style>{`
        .mobile-bottom-bar {
          display: none;
        }
        @media (max-width: 720px) {
          .mobile-bottom-bar {
            display: block;
            position: fixed;
            bottom: 0;
            left: 0;
            right: 0;
            padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0px));
            background: color-mix(in srgb, var(--paper) 92%, transparent);
            backdrop-filter: blur(12px);
            -webkit-backdrop-filter: blur(12px);
            border-top: 1px solid var(--line);
            z-index: 50;
          }
          footer.site {
            padding-bottom: calc(84px + env(safe-area-inset-bottom, 0px)) !important;
          }
        }
        .btn.ghost {
          background: transparent;
          color: var(--ink);
          border: 1px solid var(--line-strong);
        }
        .btn.ghost:hover {
          background: color-mix(in srgb, var(--sand) 60%, transparent);
        }
        .btn.ghost.on-dark {
          background: rgba(255, 255, 255, 0.04);
          color: #fff;
          border-color: var(--cream-line);
        }
        .btn.ghost.on-dark:hover {
          background: rgba(255, 255, 255, 0.09);
        }
      `}</style>
    </main>
  );
}

function clampFs() {
  return "clamp(20px, 3vw, 30px)";
}
