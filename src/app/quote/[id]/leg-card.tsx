import type { Leg } from "./page-types";

export default function LegCard({ leg }: { leg: Leg }) {
  return (
    <div style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "12px 14px", background: "var(--paper)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
        <div>
          <div className="serif" style={{ fontSize: "var(--fs-220)", fontWeight: 600 }}>{leg.dep}</div>
          <div className="mono" style={{ fontSize: "var(--fs-110)", color: "var(--muted)" }}>{leg.from}</div>
        </div>
        <div className="mono" style={{ fontSize: "var(--fs-105)", color: "var(--accent)", textAlign: "center" }}>
          {leg.duration}<br />{leg.stops?.length ? `${leg.stops.length} stop · ${leg.stops[0].airport}` : "nonstop"}
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="serif" style={{ fontSize: "var(--fs-220)", fontWeight: 600 }}>{leg.arr}</div>
          <div className="mono" style={{ fontSize: "var(--fs-110)", color: "var(--muted)" }}>{leg.to}</div>
        </div>
      </div>
      <div className="mono" style={{ fontSize: "var(--fs-110)", color: "var(--muted)", marginTop: 8, borderTop: "1px solid var(--line)", paddingTop: 8, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
        <span>{leg.carrier} · {leg.fare_brand}</span>
        <span>{leg.bags} · {leg.date}</span>
      </div>
    </div>
  );
}
