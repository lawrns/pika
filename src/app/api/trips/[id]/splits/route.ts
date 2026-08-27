import { forbidUnlessSameOrigin } from "@/lib/viajaos/origin";
import { requireMembership } from "@/lib/viajaos/tenant";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { customSplit, equalSplit } from "@/lib/viajaos/splits";
import { issueToken } from "@/lib/viajaos/tokens";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = forbidUnlessSameOrigin(req);
  if (denied) return denied;
  const auth = await requireMembership();
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const admin = supabaseAdmin();
  const { data: trip } = await admin.from("trips").select("id, agency_id").eq("id", id).maybeSingle();
  if (!trip || trip.agency_id !== auth.membership.agencyId) return Response.json({ error: "not_found" }, { status: 404 });
  const { data: schedule } = await admin.from("payment_schedules").select("id, total_minor, currency").eq("trip_id", id).maybeSingle();
  if (!schedule) return Response.json({ error: "no_schedule" }, { status: 400 });

  const n = Number(body.count ?? 0);
  const remainderOwner = Number(body.remainderOwner ?? 0);
  const mode = String(body.mode ?? "equal");
  const total = BigInt(schedule.total_minor);
  const shares = mode === "custom"
    ? customSplit(total, (body.shares as number[]).map((s) => BigInt(s)))
    : equalSplit(total, n, remainderOwner);

  const labels = (body.labels as string[] | undefined) ?? shares.map((_, i) => `Viajero ${i + 1}`);
  const issued: { label: string; token: string; amount_minor: string }[] = [];
  for (let i = 0; i < shares.length; i++) {
    const tok = issueToken();
    const { data: row } = await admin.from("trip_access_tokens").insert({
      trip_id: id,
      token_hash: tok.hash,
      kind: "traveler",
      obligation_minor: Number(shares[i]),
      currency: schedule.currency,
      traveler_label: labels[i],
    }).select("id").single();
    if (row) {
      await admin.from("group_obligations").insert({
        trip_id: id,
        token_id: row.id,
        amount_minor: Number(shares[i]),
        currency: schedule.currency,
        remainder_owner: i === remainderOwner,
      });
    }
    issued.push({ label: labels[i], token: tok.token, amount_minor: shares[i].toString() });
  }
  return Response.json({ shares: issued.map((s) => ({ ...s, token: s.token })) });
}
