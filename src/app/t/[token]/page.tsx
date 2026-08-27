import { notFound } from "next/navigation";
import { hashToken } from "@/lib/viajaos/tokens";
import { projectPublicTrip } from "@/lib/viajaos/projection";
import { decryptClabe } from "@/lib/viajaos/clabe";
import { clabeKeyConfigured } from "@/lib/viajaos/flags";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { ReceiptUpload } from "@/components/receipt-upload";
import { CopyField } from "@/components/copy-field";
import { formatMinor, money } from "@/lib/viajaos/money";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return {
    robots: { index: false, follow: false },
    title: "Hub de viaje · PIKA",
    openGraph: { title: "Hub de viaje PIKA", description: "Itinerario y siguiente pago. Sin datos personales." },
  };
}

export default async function PublicTrip({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const admin = supabaseAdmin();
  const tokenHash = hashToken(token);
  const { data } = await admin.rpc("get_public_trip_hub", { p_token_hash: tokenHash });
  if (!data) notFound();
  const raw = data as Record<string, unknown>;
  const view = projectPublicTrip({
    title: raw.title,
    destination: raw.destination,
    origin: raw.origin,
    depart_date: raw.depart_date,
    return_date: raw.return_date,
    status: raw.status,
    traveler_display_name: raw.traveler_display_name,
    selected_option: raw.selected_option,
    agency: raw.agency,
  });

  const { data: tok } = await admin.from("trip_access_tokens").select("id, trip_id, kind, obligation_minor").eq("token_hash", tokenHash).maybeSingle();
  let payoutProfile: { beneficiary_name: string; bank_name: string; clabe_ciphertext: string; key_version: string; clabe_last4: string } | null = null;
  if (tok) {
    const { data: trip } = await admin.from("trips").select("agency_id, first_public_200_at").eq("id", tok.trip_id).maybeSingle();
    if (trip) {
      if (!trip.first_public_200_at) {
        await admin.from("trips").update({ first_public_200_at: new Date().toISOString() }).eq("id", tok.trip_id);
      }
      const { data: pp } = await admin
        .from("agency_payout_profiles")
        .select("beneficiary_name, bank_name, clabe_ciphertext, key_version, clabe_last4")
        .eq("agency_id", trip.agency_id)
        .maybeSingle();
      payoutProfile = pp;
    }
  }

  const { data: schedule } = tok
    ? await admin.from("payment_schedules").select("id").eq("trip_id", tok.trip_id).maybeSingle()
    : { data: null };
  const { data: milestone } = schedule
    ? await admin.from("payment_milestones").select("id, amount_minor, currency, due_at, reference, status").eq("schedule_id", schedule.id).order("due_at", { ascending: true }).limit(1).maybeSingle()
    : { data: null };

  let clabeDisplay: string | null = null;
  let speiClosed = false;
  if (payoutProfile?.clabe_ciphertext) {
    if (!clabeKeyConfigured()) speiClosed = true;
    else {
      try {
        clabeDisplay = decryptClabe({
          ciphertext: payoutProfile.clabe_ciphertext,
          keyVersion: payoutProfile.key_version ?? "v1",
          last4: payoutProfile.clabe_last4 ?? "0000",
        });
      } catch {
        speiClosed = true;
      }
    }
  }

  const amountMinor = tok?.kind === "traveler" && tok.obligation_minor != null
    ? tok.obligation_minor
    : milestone?.amount_minor;
  const amount = milestone && amountMinor != null
    ? formatMinor(money(BigInt(amountMinor), milestone.currency))
    : null;
  const shareText = `Hub de viaje ${view.title}`;

  return (
    <main>
      <section style={{ background: "var(--night)", color: "var(--white)", padding: "28px 0 40px" }}>
        <div className="wrap">
          <div className="kicker on-dark">{String(view.agencyName ?? "Agencia")}</div>
          <h1 className="serif" style={{ fontSize: "clamp(28px,5vw,44px)" }}>{String(view.title)}</h1>
          <p>{String(view.origin)} → {String(view.destination)} · {String(view.depart_date)} → {String(view.return_date)}</p>
        </div>
      </section>
      {milestone && (
        <aside className="wrap" style={{ position: "sticky", top: 0, zIndex: 5, background: "var(--paper)", borderBottom: "1px solid var(--line)", padding: "12px 0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
            <div>
              <div className="kicker">Siguiente acción</div>
              <div style={{ fontWeight: 700 }}>{amount} · vence {String(milestone.due_at).slice(0, 10)}</div>
              <div className="mono" style={{ fontSize: 12 }}>Ref {milestone.reference} · {milestone.status}</div>
            </div>
            <a className="btn lime" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}>Compartir por WhatsApp</a>
          </div>
        </aside>
      )}
      <section className="wrap" style={{ padding: "24px 0 80px", display: "grid", gap: 16 }}>
        <div className="card">
          <h2 className="serif">Itinerario</h2>
          <p>{String(view.option?.headline ?? "Opción seleccionada")}</p>
        </div>
        <div className="card">
          <h2 className="serif">Pago SPEI a la agencia</h2>
          {speiClosed && <p>Instrucciones no disponibles (cifrado no configurado).</p>}
          {!speiClosed && payoutProfile && (
            <div>
              <CopyField label="Beneficiario" value={payoutProfile.beneficiary_name ?? ""} />
              <CopyField label="Banco" value={payoutProfile.bank_name ?? ""} />
              <CopyField label="CLABE" value={clabeDisplay ?? `****${payoutProfile.clabe_last4}`} />
              {milestone && <CopyField label="Referencia" value={milestone.reference} />}
              {amount && <CopyField label="Importe" value={amount} />}
            </div>
          )}
          <p style={{ fontSize: 13, color: "var(--muted)" }}>Transfiere solo a esta cuenta. PIKA no recibe tu dinero. Un asesor confirma el comprobante; tú no puedes marcar el pago como cobrado.</p>
          {milestone && <ReceiptUpload milestoneId={milestone.id} token={token} />}
        </div>
      </section>
    </main>
  );
}
