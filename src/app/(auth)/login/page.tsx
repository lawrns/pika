import { AuthForm } from "@/components/auth-form";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams?: Promise<{ sent?: string; confirm?: string }> }) {
  const params = await searchParams;
  return (
    <main className="wrap-tight" style={{ padding: "24px 0 80px" }}>
      <div className="kicker">Agencias</div>
      <h1 className="serif" style={{ fontSize: "clamp(28px,4vw,42px)" }}>Entrar a PIKA</h1>
      {params?.confirm === "1" && (
        <p style={{ background: "var(--cream-line)", padding: "10px 14px", borderRadius: 8, fontSize: 14, margin: "0 0 16px" }}>
          Cuenta creada. Revisa tu correo para confirmarla e iniciar sesión.
        </p>
      )}
      {params?.sent === "1" && (
        <p style={{ background: "var(--cream-line)", padding: "10px 14px", borderRadius: 8, fontSize: 14, margin: "0 0 16px" }}>
          Enlace de recuperación enviado. Revisa tu bandeja de entrada.
        </p>
      )}
      <AuthForm mode="login" />
      <p style={{ textAlign: "center", marginTop: 18 }}>
        <Link href="/forgot">Olvidé mi contraseña</Link> · <Link href="/signup">Crear cuenta</Link>
      </p>
    </main>
  );
}
