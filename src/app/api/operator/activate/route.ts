import { forbidUnlessSameOrigin } from "@/lib/viajaos/origin";
import { canActivateSubscription } from "@/lib/viajaos/activation";
import { requireOperator } from "@/lib/viajaos/tenant";
import { createWritableClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = forbidUnlessSameOrigin(req);
  if (denied) return denied;
  const op = await requireOperator();
  if (!op.ok) return Response.json({ error: op.error }, { status: op.status === 401 ? 401 : 403 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const subscriptionId = String(body.subscriptionId ?? "");
  const idempotencyKey = String(body.idempotencyKey ?? req.headers.get("idempotency-key") ?? "");
  if (!subscriptionId || idempotencyKey.length < 8) {
    return Response.json({ error: "invalid_request" }, { status: 400 });
  }

  const admin = supabaseAdmin();
  const { data: sub } = await admin
    .from("subscriptions")
    .select("id, agency_id")
    .eq("id", subscriptionId)
    .maybeSingle();
  if (!sub) return Response.json({ error: "not_found" }, { status: 404 });
  const { data: owner } = await admin
    .from("agency_members")
    .select("user_id")
    .eq("agency_id", sub.agency_id)
    .eq("role", "owner")
    .maybeSingle();
  const gate = canActivateSubscription({
    callerId: op.userId,
    isPlatformOperator: true,
    agencyOwnerId: String(owner?.user_id ?? ""),
  });
  if (!gate.ok) return Response.json({ error: gate.reason }, { status: 403 });

  const client = await createWritableClient();
  const { data, error } = await client.rpc("operator_activate_subscription", {
    p_subscription_id: subscriptionId,
    p_idempotency_key: idempotencyKey,
  });
  if (error) return Response.json({ error: error.message }, { status: 403 });
  return Response.json(data);
}
