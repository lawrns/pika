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
              De un mensaje a un viaje <em>comprobado.</em>
            </h1>
            <p className="lead" style={{ color: "var(--cream-muted)" }}>
              Escribe tu viaje en una frase. Seis agentes investigan rutas,
              tarifas y estancias largas, verifican cada dato y te entregan
              tres opciones con fuente, hora y nivel de confianza.
            </p>
            <div className="chips" style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 26 }}>
              {["Cotizaciones <10 min", "Costo real", "Evidencia visible", "Monitoreo continuo"].map((c) => (
                <span key={c} className="pill" style={{ background: "var(--white-a06)", borderColor: "var(--cream-line-strong)", color: "rgba(255,255,255,0.8)" }}>{c}</span>
              ))}
            </div>
            <div style={{ display: "flex", gap: 12, marginTop: 30, flexWrap: "wrap" }}>
              <a href="#consola" className="btn lime">Cotizar ahora ↗</a>
              <Link href="/demo-paris" className="btn ghost on-dark">Ver demo París</Link>
            </div>
          </div>

          {/* incoming request artifact */}
          <aside className="card reveal" data-d="120" style={{ transform: "rotate(1.4deg)", boxShadow: "0 34px 90px rgba(0,0,0,.45)", padding: 24, borderRadius: 4, color: "var(--ink)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--fs-95)", letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--muted)" }}>
              <span>Solicitud entrante</span><span>WhatsApp · 20:16</span>
            </div>
            <p className="serif" style={{ fontSize: "var(--fs-230)", lineHeight: 1.28, margin: "38px 0 30px", letterSpacing: "-0.02em", fontWeight: 400 }}>
              “Una pareja de Chihuahua a París. Del 20 de septiembre al 1 de diciembre. Vuelo y hotel. Encuéntrame lo mejor.”
            </p>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid var(--line)", borderBottom: "1px solid var(--line)", padding: "14px 0" }}>
              <div><b style={{ display: "block", fontSize: "var(--fs-260)", letterSpacing: "-0.04em" }}>CUU</b><span style={{ fontSize: "var(--fs-100)", color: "var(--muted)" }}>Chihuahua</span></div>
              <span style={{ color: "var(--orange)", fontSize: "var(--fs-190)" }}>✦ →</span>
              <div style={{ textAlign: "right" }}><b style={{ display: "block", fontSize: "var(--fs-260)", letterSpacing: "-0.04em" }}>PAR</b><span style={{ fontSize: "var(--fs-100)", color: "var(--muted)" }}>París</span></div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 15, fontSize: "var(--fs-110)", color: "var(--muted)" }}>
              <span className="dot" /><span>6 agentes investigando · fuentes y precios en verificación</span>
            </div>
          </aside>
        </div>
      </section>

      {/* LIVE ENGINE */}
      <section id="consola" className="block wrap-tight">
        <div className="kicker reveal">El motor · en vivo</div>
        <h2 className="h2 serif reveal" data-d="60" style={{ margin: "10px 0 8px" }}>Escríbelo como se lo dirías a un asesor.</h2>
        <p className="lead reveal" data-d="100" style={{ marginBottom: 24 }}>
          Corre el pipeline real (DeepSeek vía OpenRouter): brief → ruta → tarifas → estadía → costo total → riesgo. Todo queda auditado en la base.
        </p>
        <div className="reveal" data-d="140"><EngineConsole /></div>
      </section>

      {/* MANIFESTO — 3 color cards (original palette) */}
      <section className="block-tight" style={{ background: "var(--sand)" }}>
        <div className="wrap">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 40, alignItems: "end", marginBottom: 26 }}>
            <div>
              <div className="kicker reveal">La oportunidad</div>
              <h2 className="h2 reveal" data-d="60" style={{ margin: "10px 0 0" }}>La agencia tradicional vende acceso. TRAZA vende certeza.</h2>
            </div>
            <p className="reveal" data-d="100" style={{ margin: 0, fontSize: "var(--fs-135)", color: "var(--muted)" }}>
              El inventario ya está en internet. Lo escaso es convertir miles de opciones, reglas y riesgos en una recomendación confiable antes de que el precio cambie.
            </p>
          </div>
          <div className="grid grid-3">
            <article className="bigcard c-blue reveal"><div className="mono" style={{ fontSize: "var(--fs-105)", fontWeight: 700, letterSpacing: "0.12em" }}>01 · VELOCIDAD</div><h3>Minutos, no días</h3><p>Agentes especializados investigan en paralelo y producen una primera cotización mientras una agencia convencional sigue interpretando el brief.</p></article>
            <article className="bigcard c-orange reveal" data-d="80"><div className="mono" style={{ fontSize: "var(--fs-105)", fontWeight: 700, letterSpacing: "0.12em" }}>02 · PROFUNDIDAD</div><h3>El costo que sí pagarás</h3><p>Equipaje, traslados, escalas, reglas, riesgo, impuestos y hotel se convierten en una sola decisión comparable.</p></article>
            <article className="bigcard c-lime reveal" data-d="160"><div className="mono" style={{ fontSize: "var(--fs-105)", fontWeight: 700, letterSpacing: "0.12em" }}>03 · CONFIANZA</div><h3>Cada afirmación se prueba</h3><p>Fuente, hora, condiciones y nivel de confianza. La interfaz muestra lo que sabemos, lo que cambia y lo que falta confirmar.</p></article>
          </div>
        </div>
      </section>

      {/* IMAGE BAND — night flight */}
      <section className="wrap">
        <figure className="imgband reveal" style={{ margin: 0, minHeight: 320 }}>
          <Image src="/img/night-flight.webp" alt="Vuelo nocturno sobre el Atlántico" fill sizes="(max-width:900px) 100vw, 1100px" style={{ objectFit: "cover", maxHeight: 420 }} />
          <figcaption style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "70px 26px 20px", background: "linear-gradient(transparent, rgba(16,25,39,.88))", color: "var(--white)" }}>
            <span className="serif" style={{ fontSize: clampFs(), letterSpacing: "-0.02em" }}>Cotizamos mientras duermes. Monitoreamos mientras vuelas.</span>
          </figcaption>
        </figure>
      </section>

      {/* STANDARDS */}
      <section className="block wrap">
        <div className="kicker reveal">El estándar</div>
        <h2 className="h2 serif reveal" data-d="60" style={{ margin: "10px 0 28px" }}>Cada afirmación lleva fuente, hora y confianza.</h2>
        <div className="grid grid-4">
          {[["<10 min", "primera cotización objetivo"], ["3", "decisiones verdaderamente distintas"], ["100%", "de afirmaciones trazables"], ["24/7", "monitoreo hasta tu regreso"]].map(([n, t], i) => (
            <div key={n} className="card reveal" data-d={String(i * 70)}>
              <div className="serif" style={{ fontSize: "var(--fs-340)", fontWeight: 700, letterSpacing: "-0.03em" }}>{n}</div>
              <div style={{ color: "var(--muted)", fontSize: "var(--fs-125)", marginTop: 6 }}>{t}</div>
            </div>
          ))}
        </div>
      </section>

      {/* MOAT — dark band */}
      <section className="block" style={{ background: "var(--night)", color: "var(--white)" }}>
        <div className="wrap" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 14 }}>
          <article style={{ border: "1px solid var(--cream-line)", borderRadius: 14, padding: 26, minHeight: 300, background: "var(--white-a04)" }}>
            <div className="kicker on-dark reveal">Activo propietario</div>
            <h3 className="serif reveal" data-d="60" style={{ fontSize: "var(--fs-270)", letterSpacing: "-0.03em", margin: "54px 0 12px" }}>Mexico Travel Decision Graph</h3>
            <p className="reveal" data-d="100" style={{ fontSize: "var(--fs-130)", color: "var(--cream-muted)", margin: 0 }}>
              Cada brief conecta restricciones, opciones observadas, precios, reglas, fallas, recomendación, elección, booking y resultado del viaje.
            </p>
            <ul className="reveal" data-d="140" style={{ listStyle: "none", padding: 0, margin: "20px 0 0" }}>
              {["Predice bookability y costo oculto", "Ranquea proveedores por confiabilidad real", "Entrena agentes con casos propios", "Personaliza sin empezar desde cero"].map((li) => (
                <li key={li} style={{ borderTop: "1px solid var(--cream-line)", padding: "8px 0", fontSize: "var(--fs-120)" }}>{li}</li>
              ))}
            </ul>
          </article>
          <article style={{ border: "1px solid var(--cream-line)", borderRadius: 14, padding: 26, minHeight: 300 }}>
            <div className="kicker reveal" style={{ color: "var(--electric)" }}>Flywheel</div>
            <h3 className="serif reveal" data-d="60" style={{ fontSize: "var(--fs-270)", letterSpacing: "-0.03em", margin: "54px 0 12px" }}>Más viajes → mejores decisiones → más confianza</h3>
            <p className="reveal" data-d="100" style={{ fontSize: "var(--fs-130)", color: "var(--cream-muted)", margin: 0 }}>
              Mejores cotizaciones convierten más. Más conversiones producen resultados observables. Esos resultados reducen costo, tiempo y error.
            </p>
            <ul className="reveal" data-d="140" style={{ listStyle: "none", padding: 0, margin: "20px 0 0" }}>
              {["Datos de intención que un OTA no captura", "Razones de rechazo, no solo clics", "Memoria de disrupciones e intervenciones", "Distribución acumulativa vía asesores"].map((li) => (
                <li key={li} style={{ borderTop: "1px solid var(--cream-line)", padding: "8px 0", fontSize: "var(--fs-120)" }}>{li}</li>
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
          <div className="kicker reveal">El wedge mexicano</div>
          <h2 className="h2 serif reveal" data-d="60" style={{ margin: "10px 0 14px" }}>Comenzar donde la complejidad ya duele.</h2>
          <p className="lead reveal" data-d="100">
            Internacional complejo desde ciudades regionales: 72 noches cambian la respuesta de hotel a piso amueblado. Una agencia tradicional nunca te lo va a decir.
          </p>
          <div style={{ display: "flex", gap: 10, marginTop: 20, flexWrap: "wrap" }}>
            {["Regional → mundo", "Complejidad rentable", "WhatsApp primero", "Humano cuando importa"].map((t) => (
              <span key={t} className="pill">{t}</span>
            ))}
          </div>
          <Link href="/producto" className="btn lime" style={{ marginTop: 24 }}>Ver el producto</Link>
        </div>
      </section>

      {/* FOR AGENCIES — SaaS wedge */}
      <section className="block-tight wrap">
        <div className="card feature reveal" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 26, alignItems: "center", padding: 28 }}>
          <div>
            <div className="kicker">Para agencias de viajes</div>
            <h3 className="serif" style={{ fontSize: "var(--fs-280)", margin: "10px 0 10px", letterSpacing: "-0.025em" }}>
              El motor detrás de tu agencia, no otro competidor.
            </h3>
            <p style={{ color: "var(--muted)", fontSize: "var(--fs-140)", margin: "0 0 16px" }}>
              Conecta tu WhatsApp y correo. TRAZA investiga y arma el dossier con tu marca;
              tu asesor aprueba y envía. De horas a minutos, con margen transparente ×4 sobre costo.
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link href="/agencias" className="btn">Ver TRAZA para agencias</Link>
              <Link href="/precios" className="btn outline">Precios</Link>
            </div>
          </div>
          <div style={{ display: "grid", gap: 8, fontSize: "var(--fs-130)" }}>
            {[["$149", "Despegue · 1–3 asesores"], ["$449", "Corredor · 4–15 asesores, ilimitado justo"], ["$1,199", "Flota · 16+ asesores, SLA 99.9%"]].map(([pr, t]) => (
              <div key={pr} style={{ display: "flex", gap: 14, alignItems: "baseline", borderTop: "1px solid var(--line)", paddingTop: 8 }}>
                <b className="serif" style={{ fontSize: "var(--fs-240)", letterSpacing: "-0.02em", minWidth: 86 }}>{pr}</b>
                <span style={{ color: "var(--muted)" }}>{t}</span>
              </div>
            ))}
            <div style={{ fontSize: "var(--fs-115)", color: "var(--muted)", marginTop: 4 }}>USD/mes · anual −17% · markup ×4 declarado sobre COGS</div>
          </div>
        </div>
      </section>

      {/* ROADMAP strip */}
      <section className="block-tight" style={{ background: "var(--blue)", color: "var(--white)" }}>
        <div className="wrap" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(250px,1fr))", gap: 14 }}>
          {[
            ["0–30 DÍAS", "Concierge instrumentado", "WhatsApp + agentes en paralelo + verificador humano. 50 cotizaciones reales."],
            ["31–60 DÍAS", "Motor repetible", "Plantillas por corredor, scoring, fuente visible, seguimiento automático."],
            ["61–90 DÍAS", "Prueba comercial", "Cien clientes, fee de diseño, cohortes, NPS, errores medidos."],
          ].map(([b, h, p], i) => (
            <article key={b} className="reveal" data-d={String(i * 80)} style={{ background: "rgba(255,255,255,0.09)", border: "1px solid rgba(255,255,255,0.18)", borderRadius: 12, padding: 22, minHeight: 190 }}>
              <div className="mono" style={{ color: "var(--lime)", fontSize: "var(--fs-105)", fontWeight: 700, letterSpacing: "0.1em" }}>{b}</div>
              <h3 style={{ fontSize: "var(--fs-190)", margin: "40px 0 8px", letterSpacing: "-0.02em" }}>{h}</h3>
              <p style={{ margin: 0, fontSize: "var(--fs-120)", color: "rgba(255,255,255,0.7)" }}>{p}</p>
            </article>
          ))}
        </div>
      </section>

      {/* THESIS */}
      <section style={{ background: "var(--orange)", color: "var(--white)", padding: "76px 0" }}>
        <div className="wrap-tight">
          <blockquote className="serif reveal" style={{ margin: 0, fontSize: "clamp(30px,4.6vw,56px)", lineHeight: 1.04, letterSpacing: "-0.045em", fontStyle: "italic" }}>
            La agencia del futuro no tendrá más opciones. Tendrá una mejor razón para cada decisión.
          </blockquote>
          <small className="reveal" data-d="100" style={{ display: "block", marginTop: 22, fontSize: "var(--fs-115)", color: "rgba(255,255,255,0.75)" }}>
            TRAZA · Nombre de trabajo sujeto a validación legal, lingüística, de marca y dominio.
          </small>
        </div>
      </section>
    </main>
  );
}

function clampFs() {
  return "clamp(20px, 3vw, 30px)";
}
