import Link from "next/link";
import LangToggle from "@/components/lang-toggle";

export default function SiteNav() {
  return (
    <header className="nav">
      <div className="wrap nav-in">
        <Link href="/" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none" }}>
          <span
            aria-hidden
            style={{
              width: 30, height: 30, borderRadius: "50% 50% 50% 6px",
              background: "var(--orange)", color: "#fff",
              display: "grid", placeItems: "center",
              transform: "rotate(-8deg)", fontSize: 14, fontWeight: 800,
            }}
          >
            ↗
          </span>
          <span style={{ fontWeight: 900, letterSpacing: "-0.04em", fontSize: 18 }}>TRAZA</span>
        </Link>
        <nav className="nav-links">
          <Link href="/agencias">Agencias</Link>
          <Link href="/producto">Producto</Link>
          <Link href="/motor">El motor</Link>
          <Link href="/precios">Precios</Link>
          <Link href="/demo-paris">Demo</Link>
          <Link href="/ops" className="mono" style={{ fontSize: 11.5 }}>Consola ↗</Link>
        </nav>
        <LangToggle />
      </div>
    </header>
  );
}
