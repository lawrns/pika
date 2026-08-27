import { forbidUnlessSameOrigin } from "@/lib/viajaos/origin";
import { createWritableClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = forbidUnlessSameOrigin(req);
  if (denied) return denied;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const email = String(body.email ?? "").trim();
  const password = String(body.password ?? "");
  if (!email || !password) return Response.json({ error: "invalid_login" }, { status: 400 });
  const supabase = await createWritableClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return Response.json({ error: error.message }, { status: 401 });
  return Response.json({ ok: true });
}
