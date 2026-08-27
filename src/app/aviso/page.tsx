export const dynamic = "force-dynamic";

export const metadata = {
  title: "Aviso de privacidad",
  description: "Cómo PIKA trata datos personales (LFPDPPP).",
};

export default function Aviso() {
  return (
    <main className="wrap-tight" style={{ padding: "72px 0 96px" }}>
      <div className="kicker">PIKA · Legal</div>
      <h1 className="serif" style={{ fontSize: "clamp(28px,4vw,44px)", margin: "10px 0 18px", letterSpacing: "-0.02em" }}>
        Aviso de privacidad
      </h1>
      <p className="lead">
        PIKA (pika.mx) cotiza viajes. No vendemos boletos ni custodiamos dinero.
        Tratamos los datos que tú escribes para armar la cotización.
      </p>
      <h2 className="serif" style={{ fontSize: "var(--fs-220)", margin: "28px 0 8px" }}>Qué pedimos</h2>
      <p>
        Destino, fechas, número de viajeros y, si lo das, un WhatsApp o correo para
        que un asesor te contacte. La IP se usa solo para el límite de una cotización
        gratis. No pedimos INE, pasaporte ni datos de pago.
      </p>
      <h2 className="serif" style={{ fontSize: "var(--fs-220)", margin: "28px 0 8px" }}>Para qué</h2>
      <p>
        Generar el dossier, mejorar el motor con trazas seudonimizadas, y —si lo
        pediste— entregar el lead a una agencia. Base: LFPDPPP. Derechos ARCO:
        escríbenos a hola@pika.mx.
      </p>
      <h2 className="serif" style={{ fontSize: "var(--fs-220)", margin: "28px 0 8px" }}>Conservación</h2>
      <p>
        Cotizaciones y trazas se guardan para el grafo de decisiones. Puedes pedir
        borrado. No compartimos PII con anunciantes.
      </p>
      <p style={{ marginTop: 28, color: "var(--muted)", fontSize: "var(--fs-120)" }}>
        Última actualización: 27 ago 2026.
      </p>
    </main>
  );
}
