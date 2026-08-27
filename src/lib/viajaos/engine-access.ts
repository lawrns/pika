import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireMembership } from "@/lib/viajaos/tenant";
import { engineSubscriptionAllowed } from "@/lib/viajaos/request-limits";

export type EngineMembershipAccess = { agencyId: string; userId: string } | null;

/** Active workspace subscriptions replace the legacy per-IP/access-code gate. */
export async function engineMembershipAccess(): Promise<EngineMembershipAccess> {
  const auth = await requireMembership();
  if (!auth.ok) return null;
  const { data } = await supabaseAdmin()
    .from("subscriptions")
    .select("status, pilot_ends_at")
    .eq("agency_id", auth.membership.agencyId)
    .maybeSingle();
  if (!engineSubscriptionAllowed(data?.status, data?.pilot_ends_at)) return null;
  return { agencyId: auth.membership.agencyId, userId: auth.membership.userId };
}

export async function attachQuoteToAgency(quoteId: string, agencyId: string): Promise<void> {
  const { error } = await supabaseAdmin().from("quotes").update({ agency_id: agencyId }).eq("id", quoteId);
  if (error) throw new Error("quote_agency_attach_failed");
}
