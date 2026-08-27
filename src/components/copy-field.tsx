"use client";

export function CopyField({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "8px 0", borderBottom: "1px solid var(--line)", flexWrap: "wrap" }}>
      <span>{label}</span>
      <span style={{ fontFamily: "var(--font-mono)", display: "flex", gap: 8, alignItems: "center" }}>
        {value}
        <button
          type="button"
          className="btn sm"
          onClick={() => navigator.clipboard.writeText(value)}
        >
          Copiar
        </button>
      </span>
    </div>
  );
}
