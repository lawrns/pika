import type { Metadata } from "next";
import { Fraunces, Inter, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import SiteNav from "@/components/site-nav";
import SiteFooter from "@/components/site-footer";
import Reveal from "@/components/reveal";

const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const plex = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono" });

export const metadata: Metadata = {
  metadataBase: new URL("https://trazar.mx"),
  title: {
    default: "TRAZA · De un mensaje a un viaje comprobado",
    template: "%s · TRAZA",
  },
  description:
    "Travel Intelligence Network. Agentes de IA que investigan, verifican y convierten viajes complejos en cotizaciones auditables en minutos.",
  openGraph: {
    type: "website",
    locale: "es_MX",
    siteName: "TRAZA",
    title: "TRAZA · De un mensaje a un viaje comprobado",
    description: "Seis agentes investigan, verifican y convierten tu viaje en una cotización auditable en minutos.",
    images: [{ url: "/img/paris-hero.webp", width: 1536, height: 1024, alt: "TRAZA — París al atardecer" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "TRAZA · De un mensaje a un viaje comprobado",
    description: "Cotizaciones de viaje auditables en minutos. Travel Intelligence Network.",
    images: ["/img/paris-hero.webp"],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        {/* Pre-paint gate: mark JS as present BEFORE first paint so the reveal
            animation can run, but content is never hidden for no-JS/crawlers.
            Inline + sync so there is no flash of hidden content. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js');" }} />
      </head>
      <body className={`${fraunces.variable} ${inter.variable} ${plex.variable}`}>
        <SiteNav />
        {children}
        <SiteFooter />
        <Reveal />
      </body>
    </html>
  );
}
