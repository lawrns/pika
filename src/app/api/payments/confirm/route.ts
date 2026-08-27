import { forbidUnlessSameOrigin } from "@/lib/viajaos/origin";
import { applyConfirmation, collectionProviderConfigured } from "@/lib/viajaos/confirm";
import { requireMembership } from "@/lib/viajaos/tenant";
import { createWritableClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = forbidUnlessSameOrigin(req);
  if (denied) return denied;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const actorKind = String(body.actorKind ?? "agency");
  if (actorKind === "traveler") {
    const gate = applyConfirmation({
      actor: { kind: "traveler", id: String(body.token ?? "traveler") },
      providerConfigured: collectionProviderConfigured(),
      currentStatus: "under_review",
      eventId: String(body.eventId ?? "missing"),
      seenEventIds: [],
    });
    return Response.json({ error: gate.ok ? "forbidden" : gate.reason }, { status: 403 });
  }

  const auth = await requireMembership();
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  const gate = applyConfirmation({
    actor: { kind: "agency", id: auth.membership.userId, role: auth.membership.role },
    providerConfigured: collectionProviderConfigured(),
    currentStatus: "under_review",
    eventId: String(body.eventId ?? ""),
    seenEventIds: [],
  });
  if (!gate.ok) return Response.json({ error: gate.reason }, { status: 403 });

  const client = await createWritableClient();
  const { data, error } = await client.rpc("confirm_milestone", {
    p_milestone: String(body.milestoneId ?? ""),
    p_event_id: String(body.eventId ?? ""),
  });
  if (error) return Response.json({ error: error.message }, { status: 403 });
  return Response.json(data);
}
