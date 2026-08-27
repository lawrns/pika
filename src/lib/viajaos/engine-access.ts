import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireMembership } from "@/lib/viajaos/tenant";
import { engineSubscriptionAllowed } from "@/lib/viajaos/request-limits";

export type EngineAccessDecision =
  | { kind: "allowed"; agencyId: string; userId: string }
  | { kind: "public" }
  | { kind: "entitlement_required" };

/** Distinguish an anonymous public run from a signed-in workspace whose
 * subscription is not allowed. The latter must fail closed instead of falling
 * through to the per-IP free tier. */
export async function engineAccessDecision(): Promise<EngineAccessDecision> {
  const auth = await requireMembership();
  if (!auth.ok) return auth.status === 401 ? { kind: "public" } : { kind: "entitlement_required" };
  const { data } = await supabaseAdmin()
    .from("subscriptions")
    .select("status, pilot_ends_at")
    .eq("agency_id", auth.membership.agencyId)
    .maybeSingle();
  if (!engineSubscriptionAllowed(data?.status, data?.pilot_ends_at)) return { kind: "entitlement_required" };
  return { kind: "allowed", agencyId: auth.membership.agencyId, userId: auth.membership.userId };
}

export async function attachQuoteToAgency(quoteId: string, agencyId: string): Promise<void> {
  const { error } = await supabaseAdmin().from("quotes").update({ agency_id: agencyId }).eq("id", quoteId);
  if (error) throw new Error("quote_agency_attach_failed");
}
