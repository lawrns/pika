import { createClient } from "@supabase/supabase-js";

function timedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const ctrl = new AbortController();
  const ms = 8000;
  const t = setTimeout(() => ctrl.abort(), ms);
  const parent = init?.signal;
  if (parent) {
    if (parent.aborted) ctrl.abort();
    else parent.addEventListener("abort", () => ctrl.abort(), { once: true });
  }
  return fetch(input, { ...init, signal: ctrl.signal }).finally(() => clearTimeout(t));
}

export function supabaseAdmin() {
  const url = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL)!;
  const service = process.env.SUPABASE_SERVICE_ROLE!;
  return createClient(url, service, {
    auth: { persistSession: false },
    global: { fetch: timedFetch },
  });
}
