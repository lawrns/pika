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
              background: "var(--orange)", color: "var(--white)",
              display: "grid", placeItems: "center",
              transform: "rotate(-8deg)", fontSize: "var(--fs-140)", fontWeight: 800,
            }}
          >
            ↗
          </span>
          <span style={{ fontWeight: 900, letterSpacing: "-0.04em", fontSize: "var(--fs-180)" }}>TRAZA</span>
        </Link>
        <nav className="nav-links">
          <Link href="/agencias">Agencias</Link>
          <Link href="/producto">Producto</Link>
          <Link href="/motor">El motor</Link>
          <Link href="/precios">Precios</Link>
          <Link href="/demo-paris">Demo</Link>
          <Link href="/ops" className="mono" style={{ fontSize: "var(--fs-115)" }}>Consola ↗</Link>
        </nav>
        <LangToggle />
      </div>
    </header>
  );
}
