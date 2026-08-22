import type { Metadata } from "next";
import PricingTable from "@/components/pricing-table";

export const metadata: Metadata = { title: "TRAZA · Precios para agencias" };

export default function Precios() {
  return (
    <main>
      <section style={{ background: "var(--night)", color: "var(--white)" }}>
        <div className="wrap-tight" style={{ padding: "64px 0 48px", textAlign: "center" }}>
          <div className="kicker on-dark"><span className="es">Precios · para agencias</span><span className="en">Pricing · for agencies</span></div>
          <h1 className="display" style={{ fontSize: "clamp(34px,5vw,58px)", margin: "14px 0 14px" }}>
            <span className="es">El motor que cotiza como tu mejor asesor. <em>Siempre despierto.</em></span>
            <span className="en">The engine that quotes like your best advisor. <em>Always awake.</em></span>
          </h1>
          <p className="lead" style={{ margin: "0 auto", color: "var(--cream-muted)" }}>
            <span className="es">TRAZA es la infraestructura de cotización para agencias de viajes mexicanas:
            seis agentes investigan, verifican y arman el dossier de tu cliente en minutos.
            Tú vendes y cierras. Precio transparente, margen transparente.</span><span className="en">TRAZA is the quoting infrastructure for Mexican travel agencies:
            six agents research, verify and build your client's dossier in minutes.
            You sell and close. Transparent price, transparent margin.</span>
          </p>
        </div>
      </section>

      <section className="block wrap">
        <PricingTable cogs={{ llmPerQuoteUsd: 0.55, infraPerMonthUsd: 60, targetMarginX: 4 }} />
      </section>

      {/* unit economics — transparency block */}
      <section className="block-tight wrap-tight">
        <div className="card reveal" style={{ background: "var(--sand)" }}>
          <div className="kicker">Cómo fijamos el precio</div>
          <h2 className="serif" style={{ fontSize: "var(--fs-240)", margin: "8px 0 10px", letterSpacing: "-0.02em" }}>Markup ×4 sobre costo real medido. Sin letra chica.</h2>
          <table className="money">
            <thead><tr><th>Componente</th><th className="num">Costo nuestro (COGS)</th><th className="num">Te cobramos</th></tr></thead>
            <tbody>
              <tr><td>Investigación LLM por cotización (6 agentes, DeepSeek vía OpenRouter)</td><td className="num mono">≈ $0.55</td><td className="num mono">$2.20</td></tr>
              <tr><td>Egreso + infraestructura por cotización</td><td className="num mono">≈ $0.10</td><td className="num mono">incluido</td></tr>
              <tr><td>Monitoreo de precio (cron, 1 opción activa)</td><td className="num mono">≈ $0.02/día</td><td className="num mono">incluido en Corredor+</td></tr>
            </tbody>
          </table>
          <p style={{ fontSize: "var(--fs-125)", color: "var(--muted)", marginBottom: 0 }}>
            El fee mensual cubre plataforma, soporte, SLA y mejora continua del modelo.
            Los excedentes de volumen se cobran solo por uso real, al mismo markup ×4 —
            nunca te cobramos investigación que no se ejecutó.
          </p>
        </div>
      </section>

      <section className="block-tight wrap-tight" style={{ paddingBottom: 70, textAlign: "center" }}>
        <h2 className="h2 serif reveal">Pruébalo antes de pagarlo.</h2>
        <p className="lead reveal" data-d="60" style={{ margin: "10px auto 22px" }}>Corre una cotización real ahora. Si convence a tu equipo, hablamos.</p>
        <a href="/#consola" className="btn lime reveal" data-d="100">Cotizar gratis ↗</a>
      </section>
    </main>
  );
}
