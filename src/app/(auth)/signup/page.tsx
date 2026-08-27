import { AuthForm } from "@/components/auth-form";
import { parsePlanPeriod } from "@/lib/viajaos/pricing";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ plan?: string; period?: string }> }) {
  const q = await searchParams;
  let plan = "despegue";
  let period = "month";
  try {
    const p = parsePlanPeriod(q.plan, q.period);
    plan = p.plan;
    period = p.period;
  } catch { /* default */ }
  return (
    <main className="wrap-tight" style={{ padding: "24px 0 80px" }}>
      <div className="kicker">14 días · 3 hubs</div>
      <h1 className="serif" style={{ fontSize: "clamp(28px,4vw,42px)" }}>Crea tu agencia en PIKA</h1>
      <p className="lead">Correo, contraseña y el nombre de tu agencia. El plan {plan} ({period === "year" ? "anual" : "mensual"}) queda guardado. Sin tarjeta para el piloto.</p>
      <AuthForm mode="signup" plan={plan} period={period} />
      <p style={{ textAlign: "center", marginTop: 18 }}>
        ¿Ya tienes cuenta? <Link href="/login">Entrar</Link>
      </p>
    </main>
  );
}
