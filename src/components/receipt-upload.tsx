"use client";

import { useState } from "react";

export function ReceiptUpload({ milestoneId, token }: { milestoneId: string; token: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("milestoneId", milestoneId);
    fd.set("token", token);
    const res = await fetch("/api/payments/receipts", { method: "POST", body: fd });
    const json = await res.json().catch(() => ({}));
    setMsg(res.ok ? "Comprobante enviado. Un asesor lo revisa." : String(json.error ?? "error"));
  }
  return (
    <form onSubmit={onSubmit} style={{ marginTop: 16, display: "grid", gap: 8 }}>
      <label>Comprobante (PDF o imagen, máx 5 MB)
        <input name="file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required style={{ display: "block", marginTop: 6 }} />
      </label>
      <button className="btn" type="submit">Enviar evidencia</button>
      {msg && <p role="status">{msg}</p>}
    </form>
  );
}
