"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function AuthForm({
  mode, plan, period,
}: {
  mode: "signup" | "login" | "forgot";
  plan?: string;
  period?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const fd = new FormData(e.currentTarget);
    const payload: Record<string, unknown> = {
      email: String(fd.get("email") ?? ""),
      password: String(fd.get("password") ?? ""),
      agencyName: String(fd.get("agencyName") ?? ""),
      accepted: fd.get("accepted") === "on",
      plan, period,
    };
    const path = mode === "signup" ? "/api/auth/signup" : mode === "login" ? "/api/auth/login" : "/api/auth/forgot";
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    setPending(false);
    if (!res.ok) {
      setError(String(json.error ?? "No se pudo completar"));
      return;
    }
    if (mode === "forgot") {
      setError(null);
      router.push("/login?sent=1");
      return;
    }
    if (mode === "signup" && json.requiresEmailConfirmation) {
      setError(null);
      router.push("/login?confirm=1");
      return;
    }
    router.push(mode === "signup" ? "/app?bienvenida=1" : "/app");
  }

  return (
    <form onSubmit={onSubmit} className="card" style={{ display: "grid", gap: 14, maxWidth: 420, margin: "0 auto" }}>
      {mode === "signup" && (
        <label style={{ display: "grid", gap: 6 }}>
          <span>Nombre de la agencia</span>
          <input name="agencyName" autoComplete="organization" required minLength={2} style={inputStyle} />
        </label>
      )}
      <label style={{ display: "grid", gap: 6 }}>
        <span>Correo</span>
        <input name="email" type="email" autoComplete="username" required style={inputStyle} />
      </label>
      {mode !== "forgot" && (
        <label style={{ display: "grid", gap: 6 }}>
          <span>Contraseña</span>
          <input name="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={mode === "signup" ? 8 : 1} style={inputStyle} />
        </label>
      )}
      {mode === "signup" && (
        <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 14 }}>
          <input name="accepted" type="checkbox" required style={{ marginTop: 4, width: 20, height: 20 }} />
          <span>Acepto el aviso de privacidad y que PIKA no custodia dinero de viajeros.</span>
        </label>
      )}
      {error && <p role="alert" style={{ color: "var(--orange)", margin: 0 }}>{error}</p>}
      <button className="btn lime" type="submit" disabled={pending}>
        {mode === "signup" ? "Crear cuenta" : mode === "login" ? "Entrar" : "Enviar enlace"}
      </button>
    </form>
  );
}

const inputStyle: React.CSSProperties = {
  minHeight: 44, borderRadius: 10, border: "1px solid var(--line)", padding: "10px 12px", font: "inherit",
};
