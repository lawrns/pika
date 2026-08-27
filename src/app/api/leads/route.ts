import { supabaseAdmin } from "@/lib/supabase";
import { extractIp } from "@/lib/guardrail";
import { forbidUnlessSameOrigin } from "@/lib/viajaos/origin";
import { MAX_JSON_BODY_BYTES } from "@/lib/viajaos/request-limits";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Capture a B2C lead handoff (ADR-0005): a traveler who hit the free-tier cap
 *  reaches out for a human advisor. We store the minimum needed to route the
 *  lead to an agency (destination + voluntary contact), consent-based, no PII
 *  beyond what the traveler explicitly types. Rate-limited per IP to avoid spam. */
const LEAD_RATE = { windowMs: 60 * 60 * 1000, max: 5 };
const recent = new Map<string, number[]>(); // ip -> timestamps

export async function POST(req: Request) {
  const denied = forbidUnlessSameOrigin(req);
  if (denied) return denied;
  const len = Number(req.headers.get("content-length") ?? "0");
  if (len > MAX_JSON_BODY_BYTES) {
    return new Response(JSON.stringify({ ok: false, error: "too_large" }), { status: 413 });
  }
  const ip = extractIp(req);
  const now = Date.now();
  const arr = (recent.get(ip) ?? []).filter((t) => now - t < LEAD_RATE.windowMs);
  if (arr.length >= LEAD_RATE.max) {
    return new Response(JSON.stringify({ ok: false, error: "too_many" }), { status: 429 });
  }
  arr.push(now);
  recent.set(ip, arr);

  const body = await req.json().catch(() => ({} as Record<string, unknown>));
  const whatsapp = String(body.whatsapp ?? "").replace(/[^0-9+]/g, "").slice(0, 20);
  const destination = String(body.destination ?? "").trim().slice(0, 120);
  const message = String(body.message ?? "").trim().slice(0, 1200);
  const quoteId = String(body.quoteId ?? "") || null;
  if (!whatsapp && !message) {
    return new Response(JSON.stringify({ ok: false, error: "missing_contact" }), { status: 400 });
  }

  const db = supabaseAdmin();
  const { error } = await db.from("agency_leads").insert({
    whatsapp: whatsapp || null,
    destination: destination || null,
    message: message || null,
    quote_id: quoteId,
    status: "new",
  });
  if (error) {
    return new Response(JSON.stringify({ ok: false, error: "lead_failed" }), { status: 500 });
  }
  return Response.json({ ok: true });
}
