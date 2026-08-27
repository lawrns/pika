import { notFound } from "next/navigation";
import { createWritableClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function Ops() {
  const supabase = await createWritableClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) notFound();

  const admin = supabaseAdmin();
  const { data: op } = await admin.from("platform_operators").select("user_id").eq("user_id", data.user.id).maybeSingle();
  if (!op) notFound();

  const { data: pending } = await admin
    .from("subscriptions")
    .select("id, plan, period, status, amount_minor, currency, agency_id, created_at")
    .in("status", ["pending", "pilot"])
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <main className="wrap" style={{ padding: "40px 0 80px" }}>
      <div className="kicker">PIKA · Operación interna</div>
      <h1 className="serif" style={{ fontSize: "clamp(26px,4vw,40px)" }}>Activaciones pendientes</h1>
      <p style={{ color: "var(--muted)" }}>
        Los códigos de acceso no se muestran. Tras la exposición pública se rotaron y quedaron inactivos.
        Activa solo agencias que no sean tuyas.
      </p>
      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <table className="money">
          <thead>
            <tr>
              <th>Plan</th>
              <th>Estado</th>
              <th>Importe</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {(pending ?? []).map((s) => (
              <tr key={s.id}>
                <td>{s.plan} / {s.period}</td>
                <td>{s.status}</td>
                <td className="num">{s.amount_minor} {s.currency}</td>
                <td>
                  <form action={`/ops/activar`} method="get">
                    <input type="hidden" name="subscription" value={s.id} />
                    <button className="btn sm" type="submit">Revisar</button>
                  </form>
                </td>
              </tr>
            ))}
            {!pending?.length && (
              <tr><td colSpan={4} style={{ color: "var(--muted)" }}>Sin pendientes.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p style={{ marginTop: 24 }}><Link href="/app">Ir a mi agencia</Link></p>
    </main>
  );
}
