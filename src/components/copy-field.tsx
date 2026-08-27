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
          disabled={!value}
          aria-label={value ? `Copiar ${label}` : `${label} no configurado`}
          onClick={() => navigator.clipboard.writeText(value)}
        >
          {value ? "Copiar" : "Sin dato"}
        </button>
      </span>
    </div>
  );
}
