import { forbidUnlessSameOrigin } from "@/lib/viajaos/origin";
import { createWritableClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = forbidUnlessSameOrigin(req);
  if (denied) return denied;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const email = String(body.email ?? "").trim();
  if (!email) return Response.json({ error: "invalid_email" }, { status: 400 });
  const supabase = await createWritableClient();
  const origin = req.headers.get("origin") ?? "https://pika.mx";
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/reset` });
  if (error) return Response.json({ error: error.message }, { status: 400 });
  return Response.json({ ok: true });
}
