import { forbidUnlessSameOrigin } from "@/lib/viajaos/origin";
import { requireMembership } from "@/lib/viajaos/tenant";
import { encryptClabe, validateClabe } from "@/lib/viajaos/clabe";
import { clabeKeyConfigured } from "@/lib/viajaos/flags";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = forbidUnlessSameOrigin(req);
  if (denied) return denied;
  const auth = await requireMembership();
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  if (!["owner", "ops"].includes(auth.membership.role)) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  if (!clabeKeyConfigured()) {
    return Response.json({ error: "clabe_key_unconfigured" }, { status: 503 });
  }
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const clabe = validateClabe(String(body.clabe ?? ""));
  if (!clabe.ok) return Response.json({ error: clabe.reason }, { status: 400 });
  const enc = encryptClabe(clabe.clabe);
  const admin = supabaseAdmin();
  const { error } = await admin.from("agency_payout_profiles").upsert({
    agency_id: auth.membership.agencyId,
    beneficiary_name: String(body.beneficiary ?? "").trim().slice(0, 120),
    bank_name: String(body.bank ?? "").trim().slice(0, 80),
    clabe_ciphertext: enc.ciphertext,
    clabe_last4: enc.last4,
    key_version: enc.keyVersion,
  }, { onConflict: "agency_id" });
  if (error) return Response.json({ error: "save_failed" }, { status: 500 });
  return Response.json({ ok: true, last4: enc.last4 });
}
