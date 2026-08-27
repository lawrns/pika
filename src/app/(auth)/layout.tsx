import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: "100dvh", background: "var(--sand)" }}>
      <header className="wrap" style={{ padding: "20px 0" }}>
        <Link href="/" style={{ fontWeight: 800, textDecoration: "none" }}>PIKA</Link>
      </header>
      {children}
    </div>
  );
}
