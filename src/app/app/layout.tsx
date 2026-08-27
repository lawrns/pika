import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createWritableClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Agencia",
};

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createWritableClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return (
    <div>
      <header className="nav">
        <div className="wrap nav-in">
          <Link href="/app" style={{ fontWeight: 800, textDecoration: "none" }}>PIKA</Link>
          <nav className="nav-links">
            <Link href="/app">Cobrar</Link>
            <Link href="/app/viajes">Viajes</Link>
            <Link href="/app/billing">Plan</Link>
            <Link href="/app/payouts">SPEI</Link>
          </nav>
          <div className="nav-actions">
            <details className="mobile-nav-menu">
              <summary>Menú</summary>
              <nav className="mobile-nav-panel" aria-label="Navegación de agencia">
                <Link href="/app">Cobrar</Link>
                <Link href="/app/viajes">Viajes</Link>
                <Link href="/app/billing">Plan</Link>
                <Link href="/app/payouts">SPEI</Link>
              </nav>
            </details>
            <form action="/api/auth/logout" method="post">
              <button className="btn ghost sm" type="submit">Salir</button>
            </form>
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}
