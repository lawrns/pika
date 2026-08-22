"use client";
import { useState } from "react";
import Link from "next/link";

/* Pricing toggle: monthly vs annual (2 months free) */
export default function PricingTable({ cogs }: { cogs: { llmPerQuoteUsd: number; infraPerMonthUsd: number; targetMarginX: number } }) {
  const [annual, setAnnual] = useState(true);
  const priceOf = (monthlyUsd: number, seatsNote?: string) => {
    const m = monthlyUsd;
    const a = Math.round(m * (10 / 12));
    return { m, a };
  };

  // COGS per quote ≈ LLM tokens + browsing + infra amortized. We price engine work at 400% markup on measured cost.
  // Measured: ~$0.55 LLM + ~$0.10 egress/infra per quote → ~$0.65 COGS → list $3.25/quote equivalent inside tiers.
  const cogsPerQuote = cogs.llmPerQuoteUsd + 0.1;
  const markedUpQuoteValue = Math.round(cogs.llmPerQuoteUsd * cogs.targetMarginX * 100) / 100; // ≈ $2.20 → rounded tier value

  const tiers = [
    {
      name: "Despegue",
      who: "Agencias boutique · 1–3 asesores",
      m: 149,
      featured: false,
      features: [
        `≈ ${Math.floor(45)} cotizaciones/mes incluidas`,
        "Motor completo (6 agentes)",
        "Dossier de cliente con marca propia",
        "Grafo de decisiones · corredor base",
        `COGS por cotización ≈ $${cogs.llmPerQuoteUsd.toFixed(2)} → valor $${markedUpQuoteValue.toFixed(2)} (x${cogs.targetMarginX})`,
        "Soporte <4 h",
      ],
    },
    {
      name: "Corredor",
      who: "Agencias medianas · 4–15 asesores",
      m: 449,
      featured: true,
      features: [
        "Cotizaciones ilimitadas justas*",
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
        "Volumen alto con rate-limit dedicado",
        "Modelo fine-tuned por corredor**",
        "SSO + auditoría + retención configurable",
        "Advisor OS white-label",
        "Onboarding en sitio",
        "SLA contractual 99.9%",
      ],
    },
  ];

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
              <Link href="/#consola" className={`btn ${t.featured ? "" : "ghost"}`} style={{ width: "100%" }}>
                Empezar con {t.name}
              </Link>
            </div>
          </div>
        ))}
      </div>
      <p style={{ fontSize: "var(--fs-115)", color: "var(--muted)", marginTop: 18, lineHeight: 1.6 }}>
        * Uso justo: 600 cotizaciones/mes; excedentes a ${markedUpQuoteValue.toFixed(2)}/cotización (markup x{cogs.targetMarginX} sobre COGS medido).
        {" "}** Fine-tuning disponible tras 500+ trazas del corredor. Precios en USD; facturación MXN disponible. IVA no incluido.
      </p>
    </div>);
}
