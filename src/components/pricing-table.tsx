"use client";
import { useState } from "react";
import Link from "next/link";
import { track } from "@/components/posthog-provider";

/* Pricing: per-active-asesor seat + per-quote overage (ADR-0004).
 * COGS per quote is measured (ADR-0008 honesty): ≈ $0.55 LLM + $0.10 egress/infra
 * amortized = $0.65. The quote-usage overage is priced at exactly ×4 → $2.60.
 * The monthly fee covers platform infrastructure (≈$60/mo), support with SLA,
 * white-label dossiers, and model improvement — a value price, not cost-plus. */
export default function PricingTable({ cogs }: { cogs: { llmPerQuoteUsd: number; infraPerMonthUsd: number; targetMarginX: number } }) {
  const [annual, setAnnual] = useState(true);

  const cogsPerQuote = cogs.llmPerQuoteUsd + 0.1; // ≈ $0.65
  const overageQuote = Math.round(cogsPerQuote * cogs.targetMarginX * 100) / 100; // $2.60 (exact ×4)
  const infraMonth = cogs.infraPerMonthUsd; // $60/mo

  const tiers = [
    {
      name: "Despegue",
      who: "Agencias boutique · 1–3 asesores",
      m: 149,
      featured: false,
      features: [
        "3 asesores activos incluidos",
        "45 cotizaciones/mes incluidas",
        "Motor completo (6 agentes)",
        "Dossier de cliente con tu marca",
        "Grafo de decisiones · corredor base",
        "Soporte <4 h",
      ],
    },
    {
      name: "Corredor",
      who: "Agencias medianas · 4–15 asesores",
      m: 449,
      featured: true,
      features: [
        "15 asesores activos incluidos",
        "600 cotizaciones/mes (uso justo)",
        "Todo lo de Despegue +",
        "Monitoreo de precio automático",
        "Alertas WhatsApp al cliente final",
        "API + webhooks (CRM)",
        "Multi-corredor: CUU·MTY·GDL·MEX",
        "Soporte <1 h · SLA 99.5%",
      ],
    },
    {
      name: "Flota",
      who: "Grupos y mayoristas · 16+ asesores",
      m: 1199,
      featured: false,
      features: [
        "Asesores ilimitados",
        "Volumen alto con rate-limit dedicado",
        "Modelo fine-tuned por corredor",
        "SSO + auditoría + retención configurable",
        "Advisor OS white-label",
        "Onboarding en sitio",
        "SLA contractual 99.9%",
      ],
    },
  ];

  const seatOverage = 30;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "center", marginBottom: 26 }}>
        <div className="toggle" role="group" aria-label="Billing period">
          <button aria-pressed={!annual} onClick={() => setAnnual(false)}>Mensual</button>
          <button aria-pressed={annual} onClick={() => setAnnual(true)}>Anual · −17%</button>
        </div>
      </div>
      <div className="grid grid-3" style={{ alignItems: "stretch" }}>
        {tiers.map((t) => (
          <div key={t.name} className={`card tier card-hover ${t.featured ? "featured" : ""}`}>
            {t.featured && <span className="tier-flag">Más popular</span>}
            <div style={{ fontSize: "var(--fs-130)", color: "var(--muted)" }}>{t.who}</div>
            <h3 className="serif" style={{ fontSize: "var(--fs-240)", margin: "6px 0", letterSpacing: "-0.02em" }}>{t.name}</h3>
            <div>
              <span className="price">${annual ? Math.round(t.m * 10 / 12) : t.m}</span>
              <span style={{ color: "var(--muted)", fontSize: "var(--fs-130)" }}> USD/mes</span>
              {annual && <span style={{ color: "var(--good)", fontSize: "var(--fs-115)", marginLeft: 8 }}>${Math.round(t.m * 10 / 12 * 12)}/año — 2 meses gratis</span>}
            </div>
            <ul>
              {t.features.map((f) => (<li key={f}>{f}</li>))}
            </ul>
            <div style={{ marginTop: "auto" }}>
              <Link
                href="/#consola"
                className={`btn ${t.featured ? "" : "ghost"}`}
                style={{ width: "100%" }}
                onClick={() => track("tier_selected", { tier: t.name })}
              >
                Empezar con {t.name}
              </Link>
            </div>
          </div>
        ))}
      </div>
      <p style={{ fontSize: "var(--fs-115)", color: "var(--muted)", marginTop: 18, lineHeight: 1.6 }}>
        * Uso justo en Corredor: 600 cotizaciones/mes. Excedentes a ${overageQuote.toFixed(2)}/cotización
        (×{cogs.targetMarginX} sobre costo medido de ~{cogsPerQuote.toFixed(2)} — LLM + egress).{" "}
        Asiento de asesor adicional: ${seatOverage}/mes. El fee mensual cubre infraestructura de plataforma
        (~${infraMonth}/mes), soporte con SLA y dossiers de marca propia. Tu margen de venta es 100% tuyo — PIKA nunca lo toca.
        {" "}** Fine-tuning disponible tras 500+ trazas del corredor. Precios en USD; facturación MXN disponible. IVA no incluido.
      </p>
    </div>);
}
