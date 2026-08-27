import Link from "next/link";

export const dynamic = "force-dynamic";

export default function BillingFailed() {
  return (
    <main className="wrap-tight" style={{ padding: "40px 0" }}>
      <h1 className="serif">No se completó el pago</h1>
      <p>Puedes reintentar. Tu piloto sigue activo si no ha vencido.</p>
      <Link href="/app/billing" className="btn lime">Volver al plan</Link>
    </main>
  );
}
