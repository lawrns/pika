import Link from "next/link";
import { redirect } from "next/navigation";
import { requireMembership } from "@/lib/viajaos/tenant";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function ViajesPage() {
  const auth = await requireMembership();
  if (!auth.ok) redirect("/login");
  const admin = supabaseAdmin();
  const { data: trips } = await admin
    .from("trips")
    .select("id, title, status, destination, created_at")
    .eq("agency_id", auth.membership.agencyId)
    .order("created_at", { ascending: false })
    .limit(50);
  return (
    <main className="wrap" style={{ padding: "28px 0 80px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <h1 className="serif">Viajes</h1>
        <Link href="/app/viajes/nuevo" className="btn lime">Nuevo hub</Link>
      </div>
      <div className="card" style={{ padding: 0, marginTop: 16 }}>
        <table className="money">
          <thead><tr><th>Hub</th><th>Estado</th><th /></tr></thead>
          <tbody>
            {(trips ?? []).map((t) => (
              <tr key={t.id}>
                <td>{t.title}</td>
                <td>{t.status}</td>
                <td><Link href={`/app/viajes/${t.id}`}>Abrir</Link></td>
              </tr>
            ))}
            {!trips?.length && <tr><td colSpan={3}>Aún no hay hubs.</td></tr>}
          </tbody>
        </table>
      </div>
    </main>
  );
}
