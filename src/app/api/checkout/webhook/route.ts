import { createHmac, timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { stripeConfigured } from "@/lib/viajaos/checkout";

export const dynamic = "force-dynamic";

const MAX_WEBHOOK_BODY_BYTES = 65536;

export function verifyStripeSignature(raw: string, header: string, secret: string): boolean {
  if (!header || !secret) return false;
  const items = header.split(",").map((p) => p.trim());
  let ts: string | null = null;
  const signatures: string[] = [];
  for (const item of items) {
    const eqIdx = item.indexOf("=");
    if (eqIdx === -1) continue;
    const k = item.slice(0, eqIdx);
    const v = item.slice(eqIdx + 1);
    if (k === "t") ts = v;
    if (k === "v1" && v) signatures.push(v);
  }
  if (!ts || signatures.length === 0) return false;
  const now = Math.floor(Date.now() / 1000);
  const eventTime = Number(ts);
  if (isNaN(eventTime) || Math.abs(now - eventTime) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${ts}.${raw}`).digest("hex");
  const expectedBuf = Buffer.from(expected, "utf8");
  for (const sig of signatures) {
    try {
      const sigBuf = Buffer.from(sig, "utf8");
      if (sigBuf.length === expectedBuf.length && timingSafeEqual(expectedBuf, sigBuf)) {
        return true;
      }
    } catch {
      // try next signature
    }
  }
  return false;
}

export async function POST(req: Request) {
  if (!stripeConfigured(process.env)) {
    return Response.json({ error: "provider_unconfigured" }, { status: 503 });
  }
  const raw = await req.text();
  if (raw.length > MAX_WEBHOOK_BODY_BYTES) {
    return Response.json({ error: "payload_too_large" }, { status: 413 });
  }
  const sig = req.headers.get("stripe-signature") ?? "";
  if (!verifyStripeSignature(raw, sig, process.env.STRIPE_WEBHOOK_SECRET!)) {
    return Response.json({ error: "invalid_signature" }, { status: 400 });
  }
  let event: { type?: string; data?: { object?: Record<string, unknown> } };
  try {
    event = JSON.parse(raw);
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }
  if (event.type !== "checkout.session.completed") return Response.json({ ok: true, ignored: true });
  const obj = event.data?.object ?? {};
  const isPaid = obj.payment_status === "paid" || obj.status === "complete";
  if (!isPaid) {
    return Response.json({ error: "payment_unconfirmed" }, { status: 400 });
  }
  const intentId = String((obj.metadata as Record<string, string> | undefined)?.checkout_intent_id ?? obj.client_reference_id ?? "");
  if (!intentId) return Response.json({ error: "missing_intent" }, { status: 400 });
  const admin = supabaseAdmin();
  const { data: intent } = await admin.from("checkout_intents").select("id, subscription_id, agency_id, status").eq("id", intentId).maybeSingle();
  if (!intent) return Response.json({ error: "not_found" }, { status: 404 });
  if (intent.status === "succeeded") return Response.json({ ok: true, duplicate: true });
  const providerRef = String(obj.id ?? "");
  await admin.from("checkout_intents").update({ status: "succeeded", provider_ref: providerRef, updated_at: new Date().toISOString() }).eq("id", intent.id);
  await admin.from("subscriptions").update({ status: "active", activated_at: new Date().toISOString() }).eq("id", intent.subscription_id);
  await admin.from("audit_events").insert({
    agency_id: intent.agency_id,
    action: "subscription.provider_activate",
    target: intent.subscription_id,
    payload: { event: event.type, provider_ref: providerRef },
  });
  return Response.json({ ok: true });
}
