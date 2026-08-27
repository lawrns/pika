import { NextResponse } from "next/server";
import { createWritableClient } from "@/lib/supabase/server";
import { getPublicOrigin } from "@/lib/viajaos/origin";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  if (code) {
    const supabase = await createWritableClient();
    await supabase.auth.exchangeCodeForSession(code);
  }
  return NextResponse.redirect(new URL("/app", getPublicOrigin()));
}
