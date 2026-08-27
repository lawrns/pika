"use client";

export function CopyField({ label, value }: { label: string; value: string }) {
  return (
    <div className="copy-field">
      <span className="copy-field-label">{label}</span>
      <span className="copy-field-action">
        <span className="copy-field-value">{value || "No configurado"}</span>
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
