import Link from "next/link";

export const dynamic = "force-dynamic";

export default function BillingPending() {
  return (
    <main className="wrap-tight" style={{ padding: "40px 0" }}>
      <h1 className="serif">Activación pendiente</h1>
      <p>Recibimos tu solicitud. Si pagaste por SPEI, un operador confirmará. No hay cargo automático inventado.</p>
      <Link href="/app" className="btn lime">Ir a cobrar</Link>
    </main>
  );
}
