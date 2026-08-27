import Link from "next/link";
import LangToggle from "@/components/lang-toggle";
import MobileNavMenu from "@/components/mobile-nav-menu";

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
          <MobileNavMenu links={[
            { href: "/agencias", label: "Agencias" },
            { href: "/producto", label: "Producto" },
            { href: "/motor", label: "El motor" },
            { href: "/precios", label: "Precios" },
            { href: "/demo-paris", label: "Demo" },
            { href: "/login", label: "Entrar" },
            { href: "/signup", label: "Crear cuenta" },
          ]} />
          <Link href="/#consola" className="btn lime sm nav-cta">
            Cotiza gratis
          </Link>
          <LangToggle />
        </div>
      </div>
    </header>
  );
}
