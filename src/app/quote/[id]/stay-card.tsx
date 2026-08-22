import type { Stay } from "./page-types";

const TYPE_LABEL: Record<string, [string, string]> = {
  furnished_studio: ["Estudio amueblado", "Furnished studio"],
  aparthotel: ["Aparthotel larga estancia", "Long-stay aparthotel"],
  hotel_4star: ["Hotel 4★", "4★ hotel"],
};

export default function StayCard({ stay }: { stay: Stay }) {
  const t = TYPE_LABEL[stay.type] ?? [stay.type, stay.type];
  return (
    <div style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "12px 14px", background: "var(--paper)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <div>
          <div style={{ fontWeight: 600, fontSize: "var(--fs-140)" }}><span className="es">{t[0]}</span><span className="en">{t[1]}</span></div>
          <div className="mono" style={{ fontSize: "var(--fs-115)", color: "var(--muted)", marginTop: 3 }}>{stay.provider}</div>
        </div>
        <span className="pill mono" style={{ fontSize: "var(--fs-100)", flexShrink: 0 }}>{stay.total_nights} <span className="es">noches</span><span className="en">nights</span></span>
      </div>
      <div className="mono" style={{ fontSize: "var(--fs-115)", color: "var(--muted)", marginTop: 8, borderTop: "1px solid var(--line)", paddingTop: 8 }}>
        {[
          stay.monthly_eur && <>€{stay.monthly_eur[0]}–{stay.monthly_eur[1]}<span className="es"> / mes</span><span className="en"> / month</span></>,
          stay.nightly_eur && !stay.monthly_eur && <>€{stay.nightly_eur[0]}–{stay.nightly_eur[1]}<span className="es"> / noche</span><span className="en"> / night</span></>,
          (stay.districts ?? stay.locations)?.length ? <>{(stay.districts ?? stay.locations)?.join(" · ")}</> : null,
        ].filter(Boolean).reduce((acc, x, i) => (i === 0 ? [x] : [...acc, <span key={`sep-${i}`}> · </span>, x]), [] as React.ReactNode[])}
      </div>
    </div>
  );
}
