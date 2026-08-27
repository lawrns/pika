import { forbidUnlessSameOrigin } from "@/lib/viajaos/origin";
import { requireMembership } from "@/lib/viajaos/tenant";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { issueToken } from "@/lib/viajaos/tokens";
import { PILOT_HUB_CAP } from "@/lib/viajaos/bootstrap";
import { sanitizeQuoteBrief } from "@/lib/viajaos/projection";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = forbidUnlessSameOrigin(req);
  if (denied) return denied;
  const auth = await requireMembership();
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const quoteId = String(body.quoteId ?? "");
  const optionId = body.optionId ? String(body.optionId) : null;
  if (!quoteId) return Response.json({ error: "quote_required" }, { status: 400 });

  const admin = supabaseAdmin();
  const { data: sub } = await admin
    .from("subscriptions")
    .select("status, pilot_ends_at, pilot_hub_cap")
    .eq("agency_id", auth.membership.agencyId)
    .maybeSingle();
  if (!sub || !["pilot", "active"].includes(sub.status)) {
    return Response.json({ error: "entitlement_required" }, { status: 402 });
  }
  if (sub.status === "pilot") {
    if (sub.pilot_ends_at && new Date(sub.pilot_ends_at).getTime() < Date.now()) {
      return Response.json({ error: "pilot_expired" }, { status: 402 });
    }
    const { count } = await admin
      .from("trips")
      .select("id", { count: "exact", head: true })
      .eq("agency_id", auth.membership.agencyId)
      .eq("status", "published");
    if ((count ?? 0) >= (sub.pilot_hub_cap ?? PILOT_HUB_CAP)) {
      return Response.json({ error: "pilot_hub_cap" }, { status: 402 });
    }
  }

  const { data: quote } = await admin
    .from("quotes")
    .select("id, title, origin, destination, depart_date, return_date, brief, agency_id")
    .eq("id", quoteId)
    .maybeSingle();
  if (!quote) return Response.json({ error: "quote_not_found" }, { status: 404 });
  if (quote.agency_id && quote.agency_id !== auth.membership.agencyId) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const { data: options } = await admin
    .from("quote_options")
    .select("id, label, headline, flight, stay, total_mxn, total_usd, total_eur, confidence, caveats, rank")
    .eq("quote_id", quoteId)
    .order("rank", { ascending: true });
  const selected = (options ?? []).find((o) => o.id === optionId) ?? (options ?? [])[0];
  if (!selected) return Response.json({ error: "no_option" }, { status: 400 });

  const brief = sanitizeQuoteBrief(quote.brief);
  const totalMxn = Math.round(Number(selected.total_mxn ?? 0));
  const snapshot = {
    quote_id_omitted: true,
    title: quote.title,
    origin: quote.origin,
    destination: quote.destination,
    depart_date: quote.depart_date,
    return_date: quote.return_date,
    brief,
  };
  const selectedOption = {
    label: selected.label,
    headline: selected.headline,
    flight: selected.flight,
    stay: selected.stay,
    total_minor: BigInt(totalMxn * 100).toString(),
    currency: "MXN",
    caveats: selected.caveats,
    confidence: selected.confidence,
  };

  const { data: trip, error } = await admin
    .from("trips")
    .insert({
      agency_id: auth.membership.agencyId,
      quote_id: quote.id,
      title: quote.title ?? `${quote.origin} → ${quote.destination}`,
      origin: quote.origin,
      destination: quote.destination,
      depart_date: quote.depart_date,
      return_date: quote.return_date,
      status: "draft",
      quote_snapshot: snapshot,
      selected_option: selectedOption,
      created_by: auth.membership.userId,
    })
    .select("id")
    .single();
  if (error || !trip) return Response.json({ error: "trip_failed" }, { status: 500 });

  await admin.from("quotes").update({ agency_id: auth.membership.agencyId }).eq("id", quote.id);

  const token = issueToken();
  await admin.from("trip_access_tokens").insert({
    trip_id: trip.id,
    token_hash: token.hash,
    kind: "hub",
  });

  const { data: schedule } = await admin
    .from("payment_schedules")
    .insert({
      trip_id: trip.id,
      currency: "MXN",
      total_minor: Number(totalMxn * 100),
    })
    .select("id")
    .single();
  if (schedule) {
    const due = new Date();
    due.setDate(due.getDate() + 7);
    await admin.from("payment_milestones").insert({
      schedule_id: schedule.id,
      kind: "deposit",
      amount_minor: Number(totalMxn * 100),
      currency: "MXN",
      due_at: due.toISOString(),
      reference: `PIKA${String(trip.id).replace(/-/g, "").slice(0, 10).toUpperCase()}`,
      status: "due",
    });
  }

  await admin.from("audit_events").insert({
    agency_id: auth.membership.agencyId,
    actor_id: auth.membership.userId,
    action: "trip.from_quote",
    target: trip.id,
  });

  return Response.json({ tripId: trip.id, token: token.token, status: "draft" });
}
