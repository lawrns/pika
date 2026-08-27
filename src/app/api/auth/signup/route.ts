import { forbidUnlessSameOrigin } from "@/lib/viajaos/origin";
import { createWritableClient } from "@/lib/supabase/server";
import { parsePlanPeriod } from "@/lib/viajaos/pricing";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = forbidUnlessSameOrigin(req);
  if (denied) return denied;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const email = String(body.email ?? "").trim();
  const password = String(body.password ?? "");
  const agencyName = String(body.agencyName ?? "").trim();
  const accepted = Boolean(body.accepted);
  if (!email || password.length < 8 || agencyName.length < 2 || !accepted) {
    return Response.json({ error: "invalid_signup" }, { status: 400 });
  }
  let plan = "despegue";
  let period = "month";
  try {
    const p = parsePlanPeriod(String(body.plan ?? "despegue"), String(body.period ?? "month"));
    plan = p.plan;
    period = p.period;
  } catch {
    return Response.json({ error: "invalid_plan" }, { status: 400 });
  }

  const supabase = await createWritableClient();
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) return Response.json({ error: error.message }, { status: 400 });
  if (!data.user) return Response.json({ error: "signup_failed" }, { status: 400 });

  if (!data.session) {
    return Response.json({
      ok: true,
      requiresEmailConfirmation: true,
      plan,
      period,
    });
  }

  const { data: boot, error: bootErr } = await supabase.rpc("bootstrap_agency", {
    p_name: agencyName,
    p_plan: plan,
    p_period: period,
  });
  if (bootErr) {
    return Response.json({ error: "bootstrap_failed" }, { status: 500 });
  }
  return Response.json({
    ok: true,
    requiresEmailConfirmation: false,
    created: boot?.created ?? true,
    agencyId: boot?.agency_id,
    plan,
    period,
  });
}
