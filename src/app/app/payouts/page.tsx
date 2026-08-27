import { redirect } from "next/navigation";
import { requireMembership } from "@/lib/viajaos/tenant";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { clabeKeyConfigured } from "@/lib/viajaos/flags";
import { PayoutForm } from "@/components/payout-form";

export const dynamic = "force-dynamic";

export default async function PayoutsPage() {
  const auth = await requireMembership();
  if (!auth.ok) redirect("/login");
  const configured = clabeKeyConfigured();
  const admin = supabaseAdmin();
  const { data: profile } = await admin.from("agency_payout_profiles").select("beneficiary_name, bank_name, clabe_last4, key_version").eq("agency_id", auth.membership.agencyId).maybeSingle();
  return (
    <main className="wrap-tight" style={{ padding: "28px 0 80px" }}>
      <h1 className="serif">Instrucciones SPEI</h1>
      <p>El dinero llega a la cuenta de tu agencia. PIKA no custodia saldos. No hay QR ni deep-link bancario en este lanzamiento.</p>
      {!configured && <p role="status">Cifrado CLABE no configurado. No se pueden guardar instrucciones.</p>}
      {profile && <p>Beneficiario {profile.beneficiary_name} · {profile.bank_name} · ****{profile.clabe_last4}</p>}
      <PayoutForm disabled={!configured} />
    </main>
  );
}
