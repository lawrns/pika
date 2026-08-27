"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NuevoViaje() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/trips/from-quote", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ quoteId: String(fd.get("quoteId")), optionId: String(fd.get("optionId") || "") || undefined }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(String(json.error ?? "No se pudo crear"));
      return;
    }
    router.push(`/app/viajes/${json.tripId}`);
  }

  return (
    <main className="wrap-tight" style={{ padding: "28px 0 80px" }}>
      <div className="kicker">15 minutos al primer hub</div>
      <h1 className="serif">Convertir cotización en hub</h1>
      <p className="lead">Un clic. Se copia la cotización y la opción elegida. No reescribes el itinerario.</p>
      <form onSubmit={onSubmit} className="card" style={{ display: "grid", gap: 12 }}>
        <label>ID de cotización
          <input name="quoteId" required style={{ display: "block", width: "100%", minHeight: 44, marginTop: 6, padding: 10, borderRadius: 10, border: "1px solid var(--line)" }} />
        </label>
        <label>ID de opción (opcional)
          <input name="optionId" style={{ display: "block", width: "100%", minHeight: 44, marginTop: 6, padding: 10, borderRadius: 10, border: "1px solid var(--line)" }} />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="btn lime" type="submit">Crear hub</button>
      </form>
    </main>
  );
}
