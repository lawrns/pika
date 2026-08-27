import { forbidUnlessSameOrigin } from "@/lib/viajaos/origin";
import { requireMembership } from "@/lib/viajaos/tenant";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { issueToken } from "@/lib/viajaos/tokens";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = forbidUnlessSameOrigin(req);
  if (denied) return denied;
  const auth = await requireMembership();
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action ?? "rotate");
  const admin = supabaseAdmin();
  const { data: trip } = await admin.from("trips").select("id, agency_id, status").eq("id", id).maybeSingle();
  if (!trip || trip.agency_id !== auth.membership.agencyId) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }

  if (action === "revoke") {
    await admin.from("trip_access_tokens").update({ revoked_at: new Date().toISOString() }).eq("trip_id", id).is("revoked_at", null);
    await admin.from("trips").update({ status: "revoked" }).eq("id", id);
    return Response.json({ ok: true, status: "revoked" });
  }

  if (action === "publish") {
    await admin.from("trips").update({ status: "published" }).eq("id", id);
    await admin.from("payment_schedules").update({ published_at: new Date().toISOString() }).eq("trip_id", id).is("published_at", null);
    return Response.json({ ok: true, status: "published" });
  }

  const { data: current } = await admin
    .from("trip_access_tokens")
    .select("id")
    .eq("trip_id", id)
    .eq("kind", "hub")
    .is("revoked_at", null)
    .maybeSingle();
  const next = issueToken();
  if (current) {
    await admin.from("trip_access_tokens").update({ revoked_at: new Date().toISOString() }).eq("id", current.id);
  }
  await admin.from("trip_access_tokens").insert({
    trip_id: id,
    token_hash: next.hash,
    kind: "hub",
    rotated_from: current?.id ?? null,
  });
  return Response.json({ token: next.token, rotated: true });
}
