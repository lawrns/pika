import { supabaseAdmin } from "@/lib/supabase/admin";
import { createWritableClient } from "@/lib/supabase/server";

export type Membership = {
  userId: string;
  agencyId: string;
  membershipId: string;
  role: "owner" | "ops" | "advisor";
  agencyName: string;
};

export async function requireMembership(): Promise<
  | { ok: true; membership: Membership }
  | { ok: false; status: number; error: string }
> {
  const supabase = await createWritableClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { ok: false, status: 401, error: "unauthenticated" };
  const admin = supabaseAdmin();
  const { data: member } = await admin
    .from("agency_members")
    .select("id, role, agency_id, agencies(name)")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (!member) return { ok: false, status: 403, error: "no_agency" };
  const agencies = member.agencies as unknown as { name?: string } | { name?: string }[] | null;
  const agencyName = Array.isArray(agencies) ? agencies[0]?.name : agencies?.name;
  return {
    ok: true,
    membership: {
      userId: data.user.id,
      agencyId: member.agency_id as string,
      membershipId: member.id as string,
      role: member.role as Membership["role"],
      agencyName: agencyName ?? "Agencia",
    },
  };
}

export async function requireOperator(): Promise<
  | { ok: true; userId: string }
  | { ok: false; status: number; error: string }
> {
  const supabase = await createWritableClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { ok: false, status: 401, error: "unauthenticated" };
  const admin = supabaseAdmin();
  const { data: row } = await admin
    .from("platform_operators")
    .select("user_id")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (!row) return { ok: false, status: 404, error: "not_found" };
  return { ok: true, userId: data.user.id };
}
