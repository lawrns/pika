import { redirect } from "next/navigation";
import { requireMembership } from "@/lib/viajaos/tenant";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { CheckoutForm } from "@/components/checkout-form";
import { formatMinor, money } from "@/lib/viajaos/money";

export const dynamic = "force-dynamic";

export default async function BillingPage() {
  const auth = await requireMembership();
  if (!auth.ok) redirect("/login");
  const admin = supabaseAdmin();
  const { data: sub } = await admin.from("subscriptions").select("plan, period, status, amount_minor, currency, pilot_ends_at").eq("agency_id", auth.membership.agencyId).maybeSingle();
  const { data: intents } = await admin.from("checkout_intents").select("id, status, provider, created_at").eq("agency_id", auth.membership.agencyId).order("created_at", { ascending: false }).limit(5);
  return (
    <main className="wrap-tight" style={{ padding: "28px 0 80px" }}>
      <h1 className="serif">Plan y activación</h1>
      <p>Estado actual: <b>{sub?.status ?? "—"}</b> · {sub?.plan} / {sub?.period}. El piloto dura 14 días y 3 hubs. Esta pantalla no activa el plan.</p>
      {sub?.amount_minor != null && <p>Importe registrado: {formatMinor(money(BigInt(sub.amount_minor), sub.currency ?? "USD"))}</p>}
      <CheckoutForm defaultPlan={sub?.plan ?? "despegue"} defaultPeriod={sub?.period ?? "month"} />
      <h2 className="serif">Intenciones</h2>
      <ul>
        {(intents ?? []).map((i) => <li key={i.id}>{i.provider} · {i.status} · {i.id.slice(0, 8)}</li>)}
      </ul>
      <p style={{ color: "var(--muted)" }}>La factura CFDI de PIKA se solicita con RFC; no hay timbrado automático PAC.</p>
    </main>
  );
}
