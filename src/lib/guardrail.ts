import { createClient } from "@supabase/supabase-js";

/** PIKA free-trier guardrail — the single choke point for engine access.
 *
 *  Rules (docs/spec/pika-rebrand-guardrail.md §4):
 *  R1  one free engine run per IP, lifetime
 *  R2  beyond that, a valid access code (real SaaS consumers) unlocks runs
 *  R4  codes fail closed; brute-force guard on code attempts
 *  R5  fail-open ONLY after a run started: callers invoke this BEFORE any LLM
 *      work, so a denial here never destroys completed customer work.
 */

export type GuardrailResult =
  | { ok: true; free: boolean }
  | { ok: false; reason: "free_used" | "invalid_code" | "code_exhausted" | "rate_limited"; freeUsedAt?: string };

const CODE_ATTEMPT_LIMIT = 10;
const CODE_ATTEMPT_WINDOW_MS = 60 * 60 * 1000;

// per-instance brute-force guard (v1: single Netlify instance is fine)
const codeAttempts = new Map<string, number[]>(); // ip -> timestamps

export function extractIp(req: Request): string {
  // Netlify sets x-nf-client-connection-ip at the edge — client cannot spoof it.
  // A client CAN inject its own X-Forwarded-For; the edge APPENDS the real IP,
  // so only the LAST XFF entry is trustworthy. Never trust the first.
  const nf = req.headers.get("x-nf-client-connection-ip");
  if (nf) return nf.trim();
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length) return parts[parts.length - 1];
  }
  return "unknown";
}

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const arr = (codeAttempts.get(ip) ?? []).filter((t) => now - t < CODE_ATTEMPT_WINDOW_MS);
  if (arr.length >= CODE_ATTEMPT_LIMIT) {
    codeAttempts.set(ip, arr);
    return true;
  }
  arr.push(now);
  codeAttempts.set(ip, arr);
  return false;
}

export async function checkAndRecordRun(
  req: Request,
  rawCode?: string
): Promise<GuardrailResult & { lastQuoteId?: string }> {
  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE!,
    { auth: { persistSession: false } }
  );
  const ip = extractIp(req);
  const ua = (req.headers.get("user-agent") || "").slice(0, 200);
  const code = (rawCode || "").trim().toUpperCase();

  // ---- code path ----
  if (code) {
    if (rateLimited(ip)) return { ok: false, reason: "rate_limited" };
    const { data: row, error } = await db
      .from("access_codes")
      .select("id, max_ips, used_ips")
      .eq("code", code)
      .eq("active", true)
      .maybeSingle();
    if (error || !row) return { ok: false, reason: "invalid_code" };
    const used: string[] = Array.isArray(row.used_ips) ? row.used_ips : [];
    if (!used.includes(ip)) {
      if (used.length >= row.max_ips) return { ok: false, reason: "code_exhausted" };
      used.push(ip);
    }
    const { error: upErr } = await db
      .from("access_codes")
      .update({ used_ips: used, last_used_at: new Date().toISOString() })
      .eq("id", row.id);
    if (upErr) return { ok: false, reason: "invalid_code" };
    return { ok: true, free: false };
  }

  // ---- free path ----
  const { data: existing } = await db
    .from("trip_grants")
    .select("free_used_at, last_quote_id")
    .eq("ip", ip)
    .maybeSingle();
  if (existing?.free_used_at) {
    const lastQuoteId = existing.last_quote_id ?? null;
    return { ok: false, reason: "free_used", freeUsedAt: existing.free_used_at, lastQuoteId };
  }
  const { error } = await db.from("trip_grants").insert({
    ip,
    last_run_at: new Date().toISOString(),
    user_agent: ua,
  });
  if (error) {
    // PK conflict = concurrent first-runs race lost => the free trip is spent
    return { ok: false, reason: "free_used" };
  }
  return { ok: true, free: true };
}

export function guardrailResponse(reason: string, freeUsedAt?: string): Response {
  const body =
    reason === "free_used"
      ? { error: "payment_required", reason, freeUsedAt }
      : { error: "payment_required", reason };
  return new Response(JSON.stringify(body), {
    status: 402,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
