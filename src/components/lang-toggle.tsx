"use client";
import { useEffect, useState } from "react";

export default function LangToggle({ dark = false }: { dark?: boolean }) {
  const [lang, setLang] = useState<"es" | "en">("es");
  useEffect(() => {
    const saved = window.localStorage.getItem("traza-lang");
    if (saved === "es" || saved === "en") {
      document.documentElement.setAttribute("lang", saved);
      const id = requestAnimationFrame(() => setLang(saved));
      return () => cancelAnimationFrame(id);
    }
  }, []);
  const set = (l: "es" | "en") => {
    setLang(l);
    document.documentElement.setAttribute("lang", l);
    window.localStorage.setItem("traza-lang", l);
  };
  return (
    <div className="lang-toggle" style={{ display: "flex", gap: 6, flexShrink: 0 }}>
      {(["es", "en"] as const).map((l) => (
        <button
          key={l}
          onClick={() => set(l)}
          aria-pressed={lang === l}
          style={{
            font: "inherit", fontSize: "var(--fs-110)", letterSpacing: "0.1em", textTransform: "uppercase",
            padding: "6px 12px", borderRadius: 999, cursor: "pointer",
            background: lang === l ? "var(--ink)" : "transparent",
            color: lang === l ? "var(--paper)" : dark ? "var(--cream-muted)" : "var(--muted)",
            border: `1px solid ${dark ? "var(--cream-line-strong)" : "var(--line)"}`,
          }}
        >{l}</button>
      ))}
    </div>
  );
}
