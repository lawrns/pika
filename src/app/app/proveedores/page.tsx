import { redirect } from "next/navigation";
import { requireMembership } from "@/lib/viajaos/tenant";
import { payablesEnabled, payoutActionAllowed } from "@/lib/viajaos/flags";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function ProveedoresPage() {
  const auth = await requireMembership();
  if (!auth.ok) redirect("/login");
  const on = payablesEnabled(process.env);
  const payouts = payoutActionAllowed(process.env);
  const admin = supabaseAdmin();
  const { data: rows } = on
    ? await admin.from("supplier_payables").select("id, supplier_name, amount_minor, currency, status, due_at").eq("agency_id", auth.membership.agencyId).limit(50)
    : { data: [] as never[] };
  return (
    <main className="wrap" style={{ padding: "28px 0 80px" }}>
      <h1 className="serif">Cuentas por pagar</h1>
      {!on && <p>Módulo apagado (bandera por defecto). No hay STP, VCC ni PAC. Solo bitácora cuando se active.</p>}
      {on && (
        <table className="money">
          <thead><tr><th>Proveedor</th><th>Estado</th><th className="num">Importe</th></tr></thead>
          <tbody>
            {(rows ?? []).map((r) => (
              <tr key={r.id}><td>{r.supplier_name}</td><td>{r.status}</td><td className="num">{r.amount_minor} {r.currency}</td></tr>
            ))}
          </tbody>
        </table>
      )}
      <p>Dispersión / payout: {payouts ? "disponible" : "cerrado"}.</p>
    </main>
  );
}
