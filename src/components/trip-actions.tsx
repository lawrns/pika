"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function TripActions({ tripId, status }: { tripId: string; status: string }) {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function act(action: string) {
    const res = await fetch(`/api/trips/${tripId}/tokens`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const json = await res.json().catch(() => ({}));
    if (json.token) setToken(json.token);
    setMsg(json.status ?? json.error ?? (res.ok ? "listo" : "error"));
    router.refresh();
  }

  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
      {status !== "published" && <button className="btn lime" type="button" onClick={() => act("publish")}>Publicar hub</button>}
      <button className="btn" type="button" onClick={() => act("rotate")}>Rotar enlace</button>
      <button className="btn ghost" type="button" onClick={() => act("revoke")}>Revocar</button>
      {token && (
        <p role="status" style={{ width: "100%" }}>
          Enlace público (cópialo ahora, no se vuelve a mostrar): <code>/t/{token}</code>
        </p>
      )}
      {msg && !token && <p role="status">{msg}</p>}
    </div>
  );
}

export function ConfirmMilestone({ milestoneId }: { milestoneId: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  async function confirm() {
    const res = await fetch("/api/payments/confirm", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ milestoneId, eventId: `manual-${milestoneId}`, actorKind: "agency" }),
    });
    const json = await res.json().catch(() => ({}));
    setMsg(res.ok ? `confirmado${json.duplicate ? " (replay)" : ""}` : String(json.error ?? "error"));
  }
  return (
    <span>
      <button className="btn sm" type="button" onClick={confirm}>Confirmar cobro</button>
      {msg && <span style={{ marginLeft: 8 }}>{msg}</span>}
    </span>
  );
}
