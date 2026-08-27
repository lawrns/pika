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
          <span style={{ fontWeight: 800, letterSpacing: "-0.04em", fontSize: "var(--fs-180)" }}>PIKA</span>
        </Link>
        <nav className="nav-links">
          <Link href="/agencias">Agencias</Link>
          <Link href="/producto">Producto</Link>
          <Link href="/motor">El motor</Link>
          <Link href="/precios">Precios</Link>
          <Link href="/demo-paris">Demo</Link>
          <Link href="/login">Entrar</Link>
          <Link href="/signup">Crear cuenta</Link>
        </nav>
        <div className="nav-actions">
          <details className="mobile-nav-menu">
            <summary>Menú</summary>
            <nav className="mobile-nav-panel" aria-label="Navegación móvil">
              <Link href="/agencias">Agencias</Link>
              <Link href="/producto">Producto</Link>
              <Link href="/motor">El motor</Link>
              <Link href="/precios">Precios</Link>
              <Link href="/demo-paris">Demo</Link>
              <Link href="/login">Entrar</Link>
              <Link href="/signup" className="btn lime">Crear cuenta</Link>
            </nav>
          </details>
          <Link href="/#consola" className="btn lime sm nav-cta">
            Cotiza gratis
          </Link>
          <LangToggle />
        </div>
      </div>
    </header>
  );
}
