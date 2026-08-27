import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { AUTH_COOKIE_OPTIONS } from "./cookie-options";

function url() {
  return (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL)!;
}
function anon() {
  return process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
}

function mergeCookieOptions(options?: Record<string, unknown>) {
  return {
    ...options,
    ...AUTH_COOKIE_OPTIONS,
    httpOnly: true as const,
    sameSite: "lax" as const,
  };
}

/** Writable cookie client for Route Handlers and Server Actions. Failures propagate. */
export async function createWritableClient() {
  const cookieStore = await cookies();
  return createServerClient(url(), anon(), {
    cookieOptions: AUTH_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          cookieStore.set(name, value, mergeCookieOptions(options));
        });
      },
    },
  });
}

/** Read-only client for Server Components. Session refresh is owned by src/proxy.ts. */
export async function createReadClient() {
  const cookieStore = await cookies();
  return createServerClient(url(), anon(), {
    cookieOptions: AUTH_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll() {
        throw new Error("Cookie writes are not allowed from Server Components; session refresh happens in proxy.ts");
      },
    },
  });
}

export async function getSessionUser() {
  const supabase = await createReadClient();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}
