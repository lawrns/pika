import { NextResponse } from "next/server";
import { forbidUnlessSameOrigin } from "@/lib/viajaos/origin";
import { createWritableClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = forbidUnlessSameOrigin(req);
  if (denied) return denied;
  const supabase = await createWritableClient();
  await supabase.auth.signOut();
  const accept = req.headers.get("accept") ?? "";
  if (accept.includes("text/html")) {
    return NextResponse.redirect(new URL("/", req.url), { status: 303 });
  }
  return Response.json({ ok: true });
}
