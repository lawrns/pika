export default function EvidenceChips({ confidence, count }: { confidence: string; count: number }) {
  const map: Record<string, { label: string; color: string }> = {
    checkout: { label: "checkout", color: "var(--good)" },
    live_screen: { label: "live screen", color: "var(--gold)" },
    cached: { label: "cached", color: "var(--muted)" },
    indicative: { label: "indicative", color: "var(--accent)" },
  };
  const m = map[confidence] ?? map.indicative;
  return (
    <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
      <span className="pill mono" style={{ fontSize: "var(--fs-100)" }}>
        <span className="dot" style={{ background: m.color }} />{m.label}
      </span>
      <span className="pill mono" style={{ fontSize: "var(--fs-100)" }}>{count} src</span>
    </span>
  );
}
