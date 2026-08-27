import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Hub de viaje",
};

export const dynamic = "force-dynamic";

export default function TripPublicLayout({ children }: { children: React.ReactNode }) {
  return children;
}
