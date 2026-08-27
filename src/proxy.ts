import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE_OPTIONS } from "@/lib/supabase/cookie-options";
import { PRIVATE_HEADERS, SECURITY_HEADERS } from "@/lib/viajaos/headers";
import { mutationAllowed } from "@/lib/viajaos/origin";

const PRIVATE_PREFIXES = ["/app", "/ops", "/login", "/signup", "/forgot", "/reset", "/t/"];

export async function proxy(request: NextRequest) {
  if (!mutationAllowed(request).ok) {
    return NextResponse.json({ error: "forbidden_origin" }, { status: 403, headers: SECURITY_HEADERS });
  }

  let response = NextResponse.next({ request });
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (url && anon) {
    const supabase = createServerClient(url, anon, {
      cookieOptions: AUTH_COOKIE_OPTIONS,
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, {
              ...options,
              ...AUTH_COOKIE_OPTIONS,
              httpOnly: true,
              sameSite: "lax",
            });
          });
        },
      },
    });
    await supabase.auth.getUser();
  }

  const path = request.nextUrl.pathname;
  const privatePath = PRIVATE_PREFIXES.some((p) => path === p || path.startsWith(p));
  const headers = privatePath ? PRIVATE_HEADERS : SECURITY_HEADERS;
  for (const [k, v] of Object.entries(headers)) response.headers.set(k, v);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|img/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
