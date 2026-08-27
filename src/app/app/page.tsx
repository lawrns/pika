import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireMembership } from "@/lib/viajaos/tenant";
import { redirect } from "next/navigation";
import { formatMinor, money } from "@/lib/viajaos/money";

export const dynamic = "force-dynamic";

export default async function AppHome() {
  const auth = await requireMembership();
  if (!auth.ok) redirect("/signup");
  const admin = supabaseAdmin();
  const now = new Date();
  const soon = new Date(now.getTime() + 48 * 3600 * 1000);

  const { data: miles } = await admin
    .from("payment_milestones")
    .select("id, amount_minor, currency, due_at, status, reference, payment_schedules!inner(trip_id, trips!inner(title, agency_id, traveler_display_name))")
    .eq("payment_schedules.trips.agency_id", auth.membership.agencyId)
    .in("status", ["due", "instructions_viewed", "evidence_submitted", "under_review", "overdue"])
    .order("due_at", { ascending: true })
    .limit(50);

  const rows = miles ?? [];
  const cobrarHoy = rows.filter((m) => new Date(m.due_at) <= now);
  const vence = rows.filter((m) => new Date(m.due_at) > now && new Date(m.due_at) <= soon);
  const resto = rows.filter((m) => new Date(m.due_at) > soon);

  return (
    <main className="wrap" style={{ padding: "28px 0 80px" }}>
      <div className="kicker">{auth.membership.agencyName}</div>
      <h1 className="serif" style={{ fontSize: "clamp(26px,4vw,40px)", margin: "6px 0 8px" }}>Cobrar hoy</h1>
      <p className="lead">Una acción: convierte una cotización en hub o confirma un comprobante.</p>
      <Link href="/app/viajes/nuevo" className="btn lime">Convertir cotización en hub</Link>

      <Queue title="Cobrar hoy" items={cobrarHoy} />
      <Queue title="Vence pronto" items={vence} />
      <Queue title="En espera" items={resto} />
    </main>
  );
}

function Queue({ title, items }: { title: string; items: Array<Record<string, unknown>> }) {
  return (
    <section style={{ marginTop: 28 }}>
      <h2 className="serif" style={{ fontSize: "var(--fs-220)" }}>{title}</h2>
      <div className="card" style={{ padding: 0 }}>
        <table className="money">
          <thead>
            <tr><th>Viaje</th><th>Estado</th><th>Vence</th><th className="num">Importe</th></tr>
          </thead>
          <tbody>
            {items.map((m) => {
              const sched = m.payment_schedules as { trips?: { title?: string; traveler_display_name?: string } };
              const trip = sched?.trips;
              return (
                <tr key={String(m.id)}>
                  <td data-label="Viaje">{trip?.title ?? "Viaje"} · {trip?.traveler_display_name ?? "viajero"}</td>
                  <td data-label="Estado">{String(m.status)}</td>
                  <td data-label="Vence" className="mono">{String(m.due_at).slice(0, 10)}</td>
                  <td data-label="Importe" className="num">
                    {formatMinor(money(BigInt(Number(m.amount_minor)), String(m.currency)))}
                  </td>
                </tr>
              );
            })}
            {!items.length && <tr><td colSpan={4} style={{ color: "var(--muted)" }}>Nada aquí. Crea el primer hub.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}
