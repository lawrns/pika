import { createHmac, timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { stripeConfigured } from "@/lib/viajaos/checkout";

export const dynamic = "force-dynamic";

function verifyStripeSignature(raw: string, header: string, secret: string): boolean {
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]));
  const ts = parts.t;
  const v1 = parts.v1;
  if (!ts || !v1) return false;
  const expected = createHmac("sha256", secret).update(`${ts}.${raw}`).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(v1));
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  if (!stripeConfigured(process.env)) {
    return Response.json({ error: "provider_unconfigured" }, { status: 503 });
  }
  const raw = await req.text();
  const sig = req.headers.get("stripe-signature") ?? "";
  if (!verifyStripeSignature(raw, sig, process.env.STRIPE_WEBHOOK_SECRET!)) {
    return Response.json({ error: "invalid_signature" }, { status: 400 });
  }
  const event = JSON.parse(raw) as { type?: string; data?: { object?: Record<string, unknown> } };
  if (event.type !== "checkout.session.completed") return Response.json({ ok: true, ignored: true });
  const obj = event.data?.object ?? {};
  const intentId = String((obj.metadata as Record<string, string> | undefined)?.checkout_intent_id ?? obj.client_reference_id ?? "");
  if (!intentId) return Response.json({ error: "missing_intent" }, { status: 400 });
  const admin = supabaseAdmin();
  const { data: intent } = await admin.from("checkout_intents").select("id, subscription_id, agency_id, status").eq("id", intentId).maybeSingle();
  if (!intent) return Response.json({ error: "not_found" }, { status: 404 });
  if (intent.status === "succeeded") return Response.json({ ok: true, duplicate: true });
  await admin.from("checkout_intents").update({ status: "succeeded", provider_ref: String(obj.id ?? ""), updated_at: new Date().toISOString() }).eq("id", intent.id);
  await admin.from("subscriptions").update({ status: "active", activated_at: new Date().toISOString() }).eq("id", intent.subscription_id);
  await admin.from("audit_events").insert({
    agency_id: intent.agency_id,
    action: "subscription.provider_activate",
    target: intent.subscription_id,
    payload: { event: event.type },
  });
  return Response.json({ ok: true });
}
