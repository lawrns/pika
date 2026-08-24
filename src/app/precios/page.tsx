import type { Metadata } from "next";
import Link from "next/link";
import PricingTable from "@/components/pricing-table";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "PIKA · Precios para agencias" };

const faqs = [
  {
    qEs: '¿Qué significa que un precio sea "indicativo"?',
    qEn: 'What does it mean for a price to be "indicative"?',
    aEs: 'Un precio indicativo es una estimación fundamentada en fuentes reales y condiciones actuales de ruta antes de la confirmación final de compra. No constituye un bloqueo de inventario ni un boleto emitido, sino una referencia transparente con respaldo verificable. Cada cifra en PIKA incluye su nivel de evidencia para que tu asesor conozca la firmeza de la tarifa antes de reservar.',
    aEn: 'An indicative price is an evidence-backed estimate researched from real sources and current route conditions prior to final booking checkout. It is not an inventory hold or issued ticket, but a transparent benchmark with verifiable proof. Every figure in PIKA displays its evidence level so your advisor knows the fare\'s reliability before booking.',
  },
  {
    qEs: '¿Qué pasa si el precio cambia después de mi cotización?',
    qEn: 'What happens if the price changes after my quotation?',
    aEs: 'Las aerolíneas y alojamientos modifican sus tarifas dinámicamente según la demanda y disponibilidad. Toda cotización incluye fecha y hora exacta de captura, junto con una ventana sugerida de emisión (habitualmente 24 a 48 horas). En planes con monitoreo activo, el motor vigila los cambios y avisa a tu asesor si la tarifa se mueve antes de cerrar la venta.',
    aEn: 'Airlines and accommodations update their rates dynamically based on demand and seat availability. Every quotation includes the exact capture timestamp and a suggested ticketing window (typically 24 to 48 hours). In plans with active monitoring, the engine tracks price movements and notifies your advisor if fares shift before closing the sale.',
  },
  {
    qEs: '¿Cómo manejan mis datos?',
    qEn: 'How do you handle my data?',
    aEs: 'Operamos en estricto apego a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP). Los datos de tus clientes e itinerarios se procesan exclusivamente para generar las cotizaciones y trazas de decisión solicitadas, sin compartirlos con terceros ni utilizarlos para entrenar modelos públicos. Toda la información viaja cifrada y tu agencia conserva en todo momento la titularidad y control de sus datos.',
    aEn: 'We operate in strict compliance with Mexico\'s Federal Law on Protection of Personal Data Held by Private Parties (LFPDPPP). Your client and itinerary details are processed solely to generate the requested quotes and decision traces, never shared with third parties or used to train public models. All data is encrypted in transit and at rest, and your agency retains full ownership and control of its data at all times.',
  },
  {
    qEs: '¿Cómo onboardo a mi agencia?',
    qEn: 'How do I onboard my agency?',
    aEs: 'El proceso de alta es ágil y no requiere instalaciones complejas ni cambios en tu infraestructura actual. Configuramos el logotipo y colores de tu agencia para los dossiers de cliente, enlazamos tus canales de recepción (WhatsApp o correo) y definimos tus corredores habituales. Tu equipo recibe una sesión de inducción práctica para comenzar a emitir cotizaciones desde el primer día.',
    aEn: 'Onboarding is fast and requires no complex software installation or changes to your current infrastructure. We configure your agency\'s branding and color scheme for client dossiers, connect your incoming channels (WhatsApp or email), and set up your frequent corridors. Your team receives a hands-on walkthrough session to start generating quotes from day one.',
  },
  {
    qEs: '¿Puedo pagar en MXN? (SPEI / OXXO / transferencia)',
    qEn: 'Can I pay in MXN? (SPEI / OXXO / transfer)',
    aEs: 'Sí, emitimos factura fiscal mexicana (CFDI con IVA desglosado) y aceptamos pagos en pesos mexicanos (MXN). Puedes pagar mediante transferencia interbancaria SPEI, depósito en efectivo en tiendas OXXO o tarjeta bancaria de crédito y débito. El tipo de cambio oficial aplicable se fija con total transparencia al momento de emitir tu factura mensual.',
    aEn: 'Yes, we issue Mexican tax invoices (CFDI with itemized IVA) and accept payments in Mexican Pesos (MXN). You can pay via SPEI bank transfer, cash deposits at OXXO convenience stores, or credit and debit cards. The official exchange rate is set transparently upon generating your monthly invoice.',
  },
  {
    qEs: '¿Qué incluye el fee mensual vs el uso?',
    qEn: 'What does the monthly fee include vs usage?',
    aEs: 'El fee mensual cubre la infraestructura de plataforma, soporte con SLA garantizado, dossiers con tu marca propia y una bolsa base de cotizaciones al mes. Si tu volumen supera la cuota incluida, el excedente se cobra por consumo real con un markup transparente de ×4 sobre costo medido ($2.60 USD por cotización). Nunca te cobraremos por investigaciones o búsquedas que no se hayan ejecutado.',
    aEn: 'The monthly fee covers platform infrastructure, SLA-backed support, white-label branded dossiers, and a base monthly quotation allowance. If your volume exceeds the included quota, additional volume is billed by actual usage at a transparent ×4 markup on measured cost ($2.60 USD per quote). You are never charged for research or queries that were not executed.',
  },
];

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
            <span className="es">PIKA es la infraestructura de cotización para agencias de viajes mexicanas:
            seis agentes investigan, verifican y arman el dossier de tu cliente en minutos.
            Tú vendes y cierras. Precio transparente; tu margen de venta, 100% tuyo.</span><span className="en">PIKA is the quoting infrastructure for Mexican travel agencies:
            six agents research, verify and build your client&apos;s dossier in minutes.
            You sell and close. Transparent price; your sale margin is 100% yours.</span>
          </p>
        </div>
      </section>

      <section className="block wrap">
        <PricingTable cogs={{ llmPerQuoteUsd: 0.55, infraPerMonthUsd: 60, targetMarginX: 4 }} />
      </section>

      {/* unit economics — transparency block */}
      <section className="block-tight wrap-tight">
        <div className="card reveal" style={{ background: "var(--sand)" }}>
          <div className="kicker">
            <span className="es">Cómo fijamos el precio</span>
            <span className="en">How we price</span>
          </div>
          <h2 className="serif" style={{ fontSize: "var(--fs-240)", margin: "8px 0 10px", letterSpacing: "-0.02em" }}>
            <span className="es">Markup ×4 sobre costo real medido. Sin letra chica.</span>
            <span className="en">4× markup over measured real cost. No fine print.</span>
          </h2>
          <table className="money">
            <thead>
              <tr>
                <th><span className="es">Componente</span><span className="en">Component</span></th>
                <th className="num"><span className="es">Costo nuestro (COGS)</span><span className="en">Our cost (COGS)</span></th>
                <th className="num"><span className="es">Te cobramos</span><span className="en">You pay</span></th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><span className="es">Investigación + egreso por cotización (6 agentes del motor en paralelo)</span><span className="en">Research + egress per quote (6 parallel engine agents)</span></td>
                <td className="num mono">≈ $0.65</td>
                <td className="num mono">$2.60</td>
              </tr>
              <tr>
                <td><span className="es">Infraestructura de plataforma (mensual)</span><span className="en">Platform infrastructure (monthly)</span></td>
                <td className="num mono">≈ $60/mes</td>
                <td className="num mono"><span className="es">incluido en el fee</span><span className="en">included in the fee</span></td>
              </tr>
              <tr>
                <td><span className="es">Monitoreo de precio (cron, 1 opción activa)</span><span className="en">Price monitoring (cron, 1 active option)</span></td>
                <td className="num mono">≈ $0.02/día</td>
                <td className="num mono"><span className="es">incluido en Corredor+</span><span className="en">included in Corredor+</span></td>
              </tr>
            </tbody>
          </table>
          <p style={{ fontSize: "var(--fs-125)", color: "var(--muted)", marginBottom: 0 }}>
            <span className="es">El fee mensual cubre plataforma, soporte, SLA y mejora continua del modelo.
            Los excedentes de volumen se cobran solo por uso real, al mismo markup ×4 ($2.60 sobre ~$0.65 de costo medido) —
            nunca te cobramos investigación que no se ejecutó.</span>
            <span className="en">
              The monthly fee covers platform, support, SLA, and continuous model improvement.
              Volume overages are billed only on actual usage at the same 4× markup ($2.60 on ~$0.65 measured cost) —
              we never charge for research that did not run.
            </span>
          </p>
        </div>
      </section>

      {/* FAQ section with native details/summary accordions */}
      <section className="block-tight wrap-tight">
        <div className="section-head reveal" style={{ textAlign: "center", margin: "0 auto 32px" }}>
          <div className="kicker">
            <span className="es">Preguntas frecuentes</span>
            <span className="en">Frequently Asked Questions</span>
          </div>
          <h2 className="h2 serif" style={{ margin: "10px 0 8px" }}>
            <span className="es">Todo claro antes de empezar.</span>
            <span className="en">Everything clear before you start.</span>
          </h2>
          <p className="lead" style={{ margin: "0 auto" }}>
            <span className="es">Respuestas directas sobre el motor, precios, datos y operación diaria de tu agencia.</span>
            <span className="en">Straightforward answers about the engine, pricing, data privacy, and daily operations.</span>
          </p>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {faqs.map((faq, i) => (
            <details
              key={i}
              className="card reveal"
              data-d={String((i + 1) * 40)}
              style={{
                background: "var(--card)",
                padding: "18px 22px",
              }}
            >
              <summary
                style={{
                  cursor: "pointer",
                  fontWeight: 600,
                  fontSize: "var(--fs-140)",
                  listStyle: "none",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 16,
                  userSelect: "none",
                }}
              >
                <span style={{ fontSize: "var(--fs-140)", fontWeight: 600, letterSpacing: "-0.01em" }}>
                  <span className="es">{faq.qEs}</span>
                  <span className="en">{faq.qEn}</span>
                </span>
                <span
                  className="faq-arrow"
                  aria-hidden="true"
                  style={{
                    fontSize: "var(--fs-130)",
                    color: "var(--muted)",
                    flexShrink: 0,
                    fontWeight: 600,
                    transition: "transform 0.2s ease",
                  }}
                >
                  ▾
                </span>
              </summary>
              <div
                style={{
                  margin: "12px 0 0",
                  fontSize: "var(--fs-130)",
                  color: "var(--muted)",
                  lineHeight: 1.6,
                  borderTop: "1px solid var(--line)",
                  paddingTop: 12,
                }}
              >
                <p style={{ margin: 0 }}>
                  <span className="es">{faq.aEs}</span>
                  <span className="en">{faq.aEn}</span>
                </p>
              </div>
            </details>
          ))}
        </div>

        <style>{`
          details summary::-webkit-details-marker { display: none; }
          details summary::marker { display: none; }
          details[open] summary .faq-arrow { transform: rotate(180deg); color: var(--orange); }
          details[open] { border-color: var(--line-strong); }
        `}</style>
      </section>

      {/* end of page CTA */}
      <section className="block-tight wrap-tight" style={{ paddingBottom: 70, textAlign: "center" }}>
        <h2 className="h2 serif reveal">
          <span className="es">Pruébalo antes de pagarlo.</span>
          <span className="en">Try it before you pay.</span>
        </h2>
        <p className="lead reveal" data-d="60" style={{ margin: "10px auto 22px" }}>
          <span className="es">Corre una cotización real ahora. Si convence a tu equipo, hablamos.</span>
          <span className="en">Run a real quotation now. If it convinces your team, let&apos;s talk.</span>
        </p>
        <div style={{ display: "flex", gap: 12, justifyContent: "center", alignItems: "center", flexWrap: "wrap" }}>
          <Link href="/#consola" className="btn lime reveal" data-d="100">
            <span className="es">Cotiza tu viaje gratis</span>
            <span className="en">Quote your trip for free</span>
          </Link>
          <a href="mailto:hola@trazar.mx" className="btn outline reveal" data-d="140">
            <span className="es">Hablar con el equipo</span>
            <span className="en">Talk to the team</span>
          </a>
        </div>
      </section>
    </main>
  );
}
