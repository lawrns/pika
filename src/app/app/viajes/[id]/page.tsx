import { notFound, redirect } from "next/navigation";
import { requireMembership } from "@/lib/viajaos/tenant";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { ConfirmMilestone, TripActions } from "@/components/trip-actions";
import { reminderAutomationAvailable } from "@/lib/viajaos/flags";
import { waMeUrl } from "@/lib/viajaos/reminders";
import { SplitForm } from "@/components/split-form";

export const dynamic = "force-dynamic";

export default async function TripDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireMembership();
  if (!auth.ok) redirect("/login");
  const admin = supabaseAdmin();
  const { data: trip } = await admin.from("trips").select("id, title, status, destination, origin, traveler_display_name, selected_option").eq("id", id).eq("agency_id", auth.membership.agencyId).maybeSingle();
  if (!trip) notFound();
  const { data: profile } = await admin.from("agency_profiles").select("whatsapp, display_name").eq("agency_id", auth.membership.agencyId).maybeSingle();
  const { data: schedule } = await admin.from("payment_schedules").select("id, total_minor, currency").eq("trip_id", id).maybeSingle();
  const { data: milestones } = schedule
    ? await admin.from("payment_milestones").select("id, amount_minor, currency, due_at, status, reference").eq("schedule_id", schedule.id)
    : { data: [] };

  const autoOn = reminderAutomationAvailable(process.env);
  const wa = profile?.whatsapp && milestones?.[0]
    ? waMeUrl({
      whatsapp: profile.whatsapp,
      agencyName: profile.display_name ?? auth.membership.agencyName,
      amountLabel: `${milestones[0].amount_minor} ${milestones[0].currency}`,
      due: String(milestones[0].due_at).slice(0, 10),
      hubUrl: "https://pika.mx/t/hub",
    })
    : null;

  return (
    <main className="wrap" style={{ padding: "28px 0 80px" }}>
      <div className="kicker">{trip.status}</div>
      <h1 className="serif">{trip.title}</h1>
      <p>{trip.origin} → {trip.destination} · {trip.traveler_display_name ?? "viajero"}</p>
      <TripActions tripId={trip.id} status={trip.status} />
      <section className="card" style={{ marginTop: 20 }}>
        <h2 className="serif">Cobranza</h2>
        {(milestones ?? []).map((m) => (
          <div key={m.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "10px 0", borderBottom: "1px solid var(--line)", flexWrap: "wrap" }}>
            <span>{m.reference} · {m.status}</span>
            <ConfirmMilestone milestoneId={m.id} />
          </div>
        ))}
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <h2 className="serif">Grupo</h2>
        <SplitForm tripId={trip.id} />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <h2 className="serif">Recordatorio</h2>
        {wa ? <a className="btn" href={wa} target="_blank" rel="noreferrer">Enviar por WhatsApp (manual)</a> : <p>Agrega el WhatsApp de la agencia para armar el wa.me.</p>}
        <p style={{ color: "var(--muted)", marginBottom: 0 }}>
          Automatización: {autoOn ? "proveedor configurado" : "no disponible — no hay proveedor de WhatsApp configurado"}.
        </p>
      </section>
    </main>
  );
}
