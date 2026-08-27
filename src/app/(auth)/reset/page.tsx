"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ResetPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password") ?? "");
    const res = await fetch("/api/auth/reset", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) setError(String(json.error ?? "No se pudo guardar"));
    else router.push("/app");
  }

  return (
    <main className="wrap-tight" style={{ padding: "24px 0 80px" }}>
      <h1 className="serif">Nueva contraseña</h1>
      <form onSubmit={onSubmit} className="card" style={{ display: "grid", gap: 12, maxWidth: 420 }}>
        <input name="password" type="password" minLength={8} autoComplete="new-password" required style={{ minHeight: 44, padding: 12, borderRadius: 10, border: "1px solid var(--line)" }} />
        {error && <p role="alert">{error}</p>}
        <button className="btn lime" type="submit">Guardar</button>
      </form>
    </main>
  );
}
