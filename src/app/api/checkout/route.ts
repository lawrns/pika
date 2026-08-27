import { randomUUID } from "node:crypto";
import { forbidUnlessSameOrigin } from "@/lib/viajaos/origin";
import { chargeMinor, parsePlanPeriod } from "@/lib/viajaos/pricing";
import { chooseCheckoutProvider, stripePriceId } from "@/lib/viajaos/checkout";
import { requireMembership } from "@/lib/viajaos/tenant";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = forbidUnlessSameOrigin(req);
  if (denied) return denied;
  const auth = await requireMembership();
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  if (auth.membership.role === "advisor") {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  let planPeriod;
  try {
    planPeriod = parsePlanPeriod(String(body.plan ?? ""), String(body.period ?? ""));
  } catch {
    return Response.json({ error: "invalid_plan" }, { status: 400 });
  }

  const invoiceRequest = {
    rfc: String(body.rfc ?? "").trim().slice(0, 13),
    razon_social: String(body.razon_social ?? "").trim().slice(0, 180),
    regimen: String(body.regimen ?? "").trim().slice(0, 8),
    codigo_postal: String(body.codigo_postal ?? "").trim().slice(0, 10),
    uso_cfdi: String(body.uso_cfdi ?? "").trim().slice(0, 8),
  };

  const provider = chooseCheckoutProvider(process.env);
  const amountMinor = chargeMinor(planPeriod.plan, planPeriod.period);
  const idempotencyKey = String(body.idempotencyKey ?? req.headers.get("idempotency-key") ?? `checkout:${auth.membership.agencyId}:${planPeriod.plan}:${planPeriod.period}`);

  const admin = supabaseAdmin();
  const { data: sub } = await admin
    .from("subscriptions")
    .select("id, status")
    .eq("agency_id", auth.membership.agencyId)
    .maybeSingle();
  if (!sub) return Response.json({ error: "no_subscription" }, { status: 400 });

  const { data: existing } = await admin
    .from("checkout_intents")
    .select("id, status, provider")
    .eq("idempotency_key", idempotencyKey)
    .maybeSingle();

  let intentId = existing?.id as string | undefined;
  if (!existing) {
    const { data: created, error } = await admin
      .from("checkout_intents")
      .insert({
        agency_id: auth.membership.agencyId,
        subscription_id: sub.id,
        idempotency_key: idempotencyKey,
        provider,
        status: "pending",
        plan: planPeriod.plan,
        period: planPeriod.period,
        amount_minor: Number(amountMinor),
        currency: "USD",
        invoice_request: invoiceRequest,
      })
      .select("id")
      .single();
    if (error || !created) return Response.json({ error: "intent_failed" }, { status: 500 });
    intentId = created.id;
    await admin.from("subscriptions").update({ plan: planPeriod.plan, period: planPeriod.period, amount_minor: Number(amountMinor), status: sub.status === "active" ? "active" : "pending" }).eq("id", sub.id).neq("status", "active");
  }

  if (provider === "stripe") {
    const price = stripePriceId(process.env, planPeriod.plan, planPeriod.period);
    const secret = process.env.STRIPE_SECRET_KEY!;
    const origin = req.headers.get("origin") ?? "https://pika.mx";
    const sessionRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${secret}`,
        "content-type": "application/x-www-form-urlencoded",
        "idempotency-key": idempotencyKey,
      },
      body: new URLSearchParams({
        mode: "subscription",
        success_url: `${origin}/app/billing/success?intent=${intentId}`,
        cancel_url: `${origin}/app/billing/failed?intent=${intentId}`,
        "line_items[0][price]": price!,
        "line_items[0][quantity]": "1",
        client_reference_id: intentId!,
        "metadata[checkout_intent_id]": intentId!,
        "metadata[agency_id]": auth.membership.agencyId,
      }),
    });
    const session = (await sessionRes.json()) as { id?: string; url?: string; error?: { message?: string } };
    if (!sessionRes.ok || !session.url) {
      return Response.json({ error: "stripe_unavailable", detail: session.error?.message ?? "checkout session failed" }, { status: 502 });
    }
    await admin.from("checkout_intents").update({ provider_ref: session.id, status: "processing" }).eq("id", intentId);
    return Response.json({ status: "pending", provider: "stripe", url: session.url, intentId });
  }

  return Response.json({
    status: "pending",
    provider: "manual",
    intentId,
    next: "Un operador de PIKA confirmará el pago. El éxito en pantalla no activa el plan.",
    reference: `PIKA-${String(intentId ?? randomUUID()).slice(0, 8).toUpperCase()}`,
  });
}
