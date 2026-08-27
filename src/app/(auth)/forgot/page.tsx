import { AuthForm } from "@/components/auth-form";

export const dynamic = "force-dynamic";

export default function ForgotPage() {
  return (
    <main className="wrap-tight" style={{ padding: "24px 0 80px" }}>
      <div className="kicker">Recuperación</div>
      <h1 className="serif">Restablecer contraseña</h1>
      <p className="lead">Te enviamos un enlace si el correo existe. No confirmamos si la cuenta está registrada.</p>
      <AuthForm mode="forgot" />
    </main>
  );
}
