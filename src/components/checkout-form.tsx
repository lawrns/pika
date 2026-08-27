"use client";

import { useState } from "react";
import { PLAN_CODES } from "@/lib/viajaos/pricing";

export function CheckoutForm({ defaultPlan, defaultPeriod }: { defaultPlan: string; defaultPeriod: string }) {
  const [msg, setMsg] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        plan: fd.get("plan"),
        period: fd.get("period"),
        rfc: fd.get("rfc"),
        razon_social: fd.get("razon_social"),
        regimen: fd.get("regimen"),
        codigo_postal: fd.get("codigo_postal"),
        uso_cfdi: fd.get("uso_cfdi"),
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (json.url) {
      window.location.href = json.url;
      return;
    }
    setMsg(res.ok ? `Pendiente (${json.provider}). ${json.next ?? ""}` : String(json.error ?? "error"));
  }

  return (
    <form onSubmit={onSubmit} className="card" style={{ display: "grid", gap: 10, margin: "18px 0" }}>
      <label>Plan
        <select name="plan" defaultValue={defaultPlan} style={{ minHeight: 44, display: "block", width: "100%" }}>
          {PLAN_CODES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </label>
      <label>Periodo
        <select name="period" defaultValue={defaultPeriod} style={{ minHeight: 44, display: "block", width: "100%" }}>
          <option value="month">Mensual</option>
          <option value="year">Anual</option>
        </select>
      </label>
      <label>RFC <input name="rfc" style={inp} /></label>
      <label>Razón social <input name="razon_social" style={inp} /></label>
      <label>Régimen fiscal <input name="regimen" style={inp} /></label>
      <label>Código postal <input name="codigo_postal" style={inp} /></label>
      <label>Uso CFDI <input name="uso_cfdi" defaultValue="G03" style={inp} /></label>
      <button className="btn lime" type="submit">Solicitar activación</button>
      {msg && <p role="status">{msg}</p>}
    </form>
  );
}

const inp: React.CSSProperties = { display: "block", width: "100%", minHeight: 44, marginTop: 4, padding: 8, borderRadius: 8, border: "1px solid var(--line)" };
