"use client";

import { useState } from "react";

export function PayoutForm({ disabled }: { disabled: boolean }) {
  const [msg, setMsg] = useState<string | null>(null);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/payout-profile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        beneficiary: fd.get("beneficiary"),
        bank: fd.get("bank"),
        clabe: fd.get("clabe"),
      }),
    });
    const json = await res.json().catch(() => ({}));
    setMsg(res.ok ? `Guardado ****${json.last4}` : String(json.error ?? "error"));
  }
  return (
    <form onSubmit={onSubmit} className="card" style={{ display: "grid", gap: 10 }}>
      <fieldset disabled={disabled} style={{ border: 0, padding: 0, display: "grid", gap: 10 }}>
        <label>Beneficiario <input name="beneficiary" required style={inp} /></label>
        <label>Banco <input name="bank" required style={inp} /></label>
        <label>CLABE (18 dígitos) <input name="clabe" required inputMode="numeric" minLength={18} maxLength={18} style={inp} /></label>
        <button className="btn lime" type="submit">Guardar</button>
      </fieldset>
      {msg && <p role="status">{msg}</p>}
    </form>
  );
}

const inp: React.CSSProperties = { display: "block", width: "100%", minHeight: 44, marginTop: 4 };
