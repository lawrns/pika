"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

function ActivateInner() {
  const params = useSearchParams();
  const subscriptionId = params.get("subscription") ?? "";
  const [msg, setMsg] = useState<string | null>(null);

  async function activate() {
    const res = await fetch("/api/operator/activate", {
      method: "POST",
      headers: { "content-type": "application/json", "idempotency-key": `op-${subscriptionId}` },
      body: JSON.stringify({ subscriptionId, idempotencyKey: `op-${subscriptionId}` }),
    });
    const json = await res.json().catch(() => ({}));
    setMsg(res.ok ? `Estado: ${json.status ?? "ok"}` : String(json.error ?? "error"));
  }

  return (
    <main className="wrap-tight" style={{ padding: "40px 0" }}>
      <h1 className="serif">Activar suscripción</h1>
      <p>Esta acción queda auditada. No puedes activar tu propia agencia.</p>
      <button className="btn lime" type="button" onClick={activate} disabled={!subscriptionId}>Confirmar activación</button>
      {msg && <p role="status">{msg}</p>}
    </main>
  );
}

export default function ActivatePage() {
  return (
    <Suspense>
      <ActivateInner />
    </Suspense>
  );
}
