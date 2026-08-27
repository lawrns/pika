import { AuthForm } from "@/components/auth-form";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <main className="wrap-tight" style={{ padding: "24px 0 80px" }}>
      <div className="kicker">Agencias</div>
      <h1 className="serif" style={{ fontSize: "clamp(28px,4vw,42px)" }}>Entrar a PIKA</h1>
      <AuthForm mode="login" />
      <p style={{ textAlign: "center", marginTop: 18 }}>
        <Link href="/forgot">Olvidé mi contraseña</Link> · <Link href="/signup">Crear cuenta</Link>
      </p>
    </main>
  );
}
