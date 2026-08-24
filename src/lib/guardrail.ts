import { createClient } from "@supabase/supabase-js";

/** PIKA free-trier guardrail — the single choke point for engine access.
 *
 *  Money/policy model (docs/spec/pika-rebrand-guardrail.md, ADR-0005):
 *  R1  one free engine run per IP, lifetime
 *  R2  beyond that, a valid access code (real agency customers) unlocks runs
 *  R4  codes fail closed; brute-force guard on code attempts
 *  R5  fail-open ONLY after a run started
 *  R6  a free trip is consumed ONLY on a successful quote — a run that ends in
 *      error/timeout/no-match never burns the allowance (commit-on-success).
 *      Trade-off: two concurrent first-runs from one IP can both pass the
 *      read-only gate and both run; the first success wins the grant, the
 *      second increments runs_total. Acceptable — COGS per quote is ~$0.65.
 */

export type GuardrailResult =
  | { ok: true; free: boolean }
  | { ok: false; reason: "free_used" | "invalid_code" | "code_exhausted" | "rate_limited"; freeUsedAt?: string }
  | { ok: true; free: boolean; code?: string };

type CheckResult =
  | { ok: true; free: boolean; code?: string; lastQuoteId?: string }
  | { ok: false; reason: "free_used" | "invalid_code" | "code_exhausted" | "rate_limited"; freeUsedAt?: string; lastQuoteId?: string };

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

function db() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE!,
    { auth: { persistSession: false } }
  );
}

/** READ-ONLY gate. Does not mutate anything — a failed engine run must never
 *  consume the free trip or a code seat, so we only check permission here and
 *  record consumption in commitRun() once the quote is actually produced. */
export async function checkRun(req: Request, rawCode?: string): Promise<CheckResult> {
  const ip = extractIp(req);
  const code = (rawCode || "").trim().toUpperCase();

  // ---- code path (validate pre-run, seat ceiling checked read-only) ----
  if (code) {
    if (rateLimited(ip)) return { ok: false, reason: "rate_limited" };
    const { data: row, error } = await db()
      .from("access_codes")
      .select("id, max_ips, used_ips")
      .eq("code", code)
      .eq("active", true)
      .maybeSingle();
    if (error || !row) return { ok: false, reason: "invalid_code" };
    const used: string[] = Array.isArray(row.used_ips) ? row.used_ips : [];
    if (!used.includes(ip) && used.length >= row.max_ips) {
      return { ok: false, reason: "code_exhausted" };
    }
    return { ok: true, free: false, code };
  }

  // ---- free path ----
  const { data: existing } = await db()
    .from("trip_grants")
    .select("free_used_at, last_quote_id")
    .eq("ip", ip)
    .maybeSingle();
  if (existing?.free_used_at) {
    return { ok: false, reason: "free_used", freeUsedAt: existing.free_used_at, lastQuoteId: existing.last_quote_id ?? undefined };
  }
  return { ok: true, free: true };
}

/** COMMIT-on-success. Call exactly once after a quote is produced. Best-effort:
 *  failure here must not fail the run (the customer's work is done). */
export async function commitRun(req: Request, opts: { free: boolean; code?: string; quoteId?: string }): Promise<void> {
  const ip = extractIp(req);
  try {
    if (!opts.free && opts.code) {
      // Code path: record the IP as a used seat (= agency staff member), only
      // if the seat ceiling hasn't been crossed by a racing write.
      await db().rpc("pika_code_commit", { p_code: opts.code, p_ip: ip, p_quote: opts.quoteId ?? null });
    } else {
      // Free path: insert the grant; a racing duplicate increments runs_total.
      await db().from("trip_grants").upsert(
        { ip, last_quote_id: opts.quoteId ?? null, last_run_at: new Date().toISOString() },
        { onConflict: "ip" }
      );
    }
  } catch {
    // best-effort — never let bookkeeping error abort a completed quote
  }
}

export function guardrailResponse(reason: string, lastQuoteId?: string): Response {
  const body: Record<string, string | undefined> = { error: "payment_required", reason };
  if (reason === "free_used" && lastQuoteId) body.quoteId = lastQuoteId;
  return new Response(JSON.stringify(body), {
    status: 402,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
