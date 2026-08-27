import Link from "next/link";

export const dynamic = "force-dynamic";

export default function BillingSuccess() {
  return (
    <main className="wrap-tight" style={{ padding: "40px 0" }}>
      <h1 className="serif">Pago registrado</h1>
      <p>Esta página no activa tu plan. La activación ocurre con el evento firmado del proveedor o con un operador de PIKA.</p>
      <Link href="/app/billing" className="btn lime">Ver estado</Link>
    </main>
  );
}
