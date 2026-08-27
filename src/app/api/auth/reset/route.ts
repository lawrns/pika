import { forbidUnlessSameOrigin } from "@/lib/viajaos/origin";
import { createWritableClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = forbidUnlessSameOrigin(req);
  if (denied) return denied;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const password = String(body.password ?? "");
  if (password.length < 8) return Response.json({ error: "weak_password" }, { status: 400 });
  const supabase = await createWritableClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return Response.json({ error: error.message }, { status: 400 });
  return Response.json({ ok: true });
}
