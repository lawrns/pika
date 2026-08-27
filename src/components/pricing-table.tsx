"use client";
import { useState } from "react";
import Link from "next/link";
import { track } from "@/components/posthog-provider";
import { PLAN_TABLE, annualTotalMinor, monthlyDisplayMinor, signupHref, type PlanCode, type Period } from "@/lib/viajaos/pricing";
import { formatMinor, money } from "@/lib/viajaos/money";

const FEATURES: Record<PlanCode, string[]> = {
  despegue: [
    "3 asesores activos incluidos",
    "45 cotizaciones/mes incluidas",
    "Motor completo (6 agentes)",
    "Dossier de cliente con tu marca",
    "Piloto 14 días / 3 hubs",
    "Hub de viajero y cobranza SPEI propia",
  ],
  corredor: [
    "15 asesores activos incluidos",
    "600 cotizaciones/mes (uso justo)",
    "Todo lo de Despegue",
    "Cola de cobranza",
    "Reparto de grupo",
    "Soporte prioritario por correo",
  ],
  flota: [
    "Asientos según contrato",
    "Volumen alto",
    "Onboarding dedicado",
    "Retención y auditoría configurables",
    "Cola operativa para varios asesores",
    "Factura CFDI bajo solicitud (sin timbrado automático)",
  ],
};

export default function PricingTable({ cogs }: { cogs: { llmPerQuoteUsd: number; infraPerMonthUsd: number; targetMarginX: number } }) {
  const [annual, setAnnual] = useState(true);
  const period: Period = annual ? "year" : "month";
  const cogsPerQuote = cogs.llmPerQuoteUsd + 0.1;
  const overageQuote = Math.round(cogsPerQuote * cogs.targetMarginX * 100) / 100;
  const infraMonth = cogs.infraPerMonthUsd;
  const seatOverage = 30;
  const order: PlanCode[] = ["despegue", "corredor", "flota"];

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "center", marginBottom: 26 }}>
        <div className="toggle" role="group" aria-label="Periodo de facturación">
          <button aria-pressed={!annual} onClick={() => setAnnual(false)}>Mensual</button>
          <button aria-pressed={annual} onClick={() => setAnnual(true)}>Anual · −17%</button>
        </div>
      </div>
      <div className="grid grid-3" style={{ alignItems: "stretch" }}>
        {order.map((code) => {
          const t = PLAN_TABLE[code];
          const featured = code === "corredor";
          const display = monthlyDisplayMinor(code, period);
          const yearTotal = annualTotalMinor(code);
          return (
            <div key={code} className={`card tier card-hover ${featured ? "featured" : ""}`}>
              {featured && <span className="tier-flag">Más popular</span>}
              <div style={{ fontSize: "var(--fs-130)", color: "var(--muted)" }}>{t.label}</div>
              <h3 className="serif" style={{ fontSize: "var(--fs-240)", margin: "6px 0", letterSpacing: "-0.02em" }}>{t.label}</h3>
              <div>
                <span className="price">{formatMinor(money(display, "USD")).replace("$", "$")}</span>
                <span style={{ color: "var(--muted)", fontSize: "var(--fs-130)" }}> USD/mes</span>
                {annual && (
                  <span style={{ color: "var(--good)", fontSize: "var(--fs-115)", marginLeft: 8 }}>
                    {formatMinor(money(yearTotal, "USD"))}/año — 2 meses incluidos
                  </span>
                )}
              </div>
              <ul>
                {FEATURES[code].map((f) => (<li key={f}>{f}</li>))}
              </ul>
              <div style={{ marginTop: "auto" }}>
                <Link
                  href={signupHref(code, period)}
                  className={`btn ${featured ? "" : "ghost"}`}
                  style={{ width: "100%" }}
                  onClick={() => track("plan_selected", { plan: code, period })}
                >
                  Empezar con {t.label}
                </Link>
              </div>
            </div>
          );
        })}
      </div>
      <p style={{ fontSize: "var(--fs-115)", color: "var(--muted)", marginTop: 18, lineHeight: 1.6 }}>
        * Uso justo en Corredor: 600 cotizaciones/mes. Excedentes a ${overageQuote.toFixed(2)}/cotización
        (×{cogs.targetMarginX} sobre costo medido de ~{cogsPerQuote.toFixed(2)} — LLM + egress).{" "}
        Asiento de asesor adicional: ${seatOverage}/mes. El fee mensual cubre infraestructura de plataforma
        (~${infraMonth}/mes) y dossiers de marca propia. Tu margen de venta es 100% tuyo — PIKA nunca lo toca.
        Precios en USD; facturación MXN disponible. IVA no incluido. CFDI se solicita; no hay timbrado PAC automático.
      </p>
    </div>
  );
}
