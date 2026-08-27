import { forbidUnlessSameOrigin } from "@/lib/viajaos/origin";
import { assertReceiptUpload, RECEIPT_BUCKET } from "@/lib/viajaos/receipts";
import { hashToken } from "@/lib/viajaos/tokens";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireMembership } from "@/lib/viajaos/tenant";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = forbidUnlessSameOrigin(req);
  if (denied) return denied;
  const form = await req.formData().catch(() => null);
  if (!form) return Response.json({ error: "invalid_form" }, { status: 400 });
  const file = form.get("file");
  const milestoneId = String(form.get("milestoneId") ?? "");
  const token = String(form.get("token") ?? "");
  if (!(file instanceof File) || !milestoneId) {
    return Response.json({ error: "missing_file" }, { status: 400 });
  }
  try {
    assertReceiptUpload({ mime: file.type, bytes: file.size });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "invalid_file" }, { status: 400 });
  }

  const admin = supabaseAdmin();
  if (token) {
    const { data: tok } = await admin
      .from("trip_access_tokens")
      .select("id, trip_id, revoked_at")
      .eq("token_hash", hashToken(token))
      .maybeSingle();
    if (!tok || tok.revoked_at) return Response.json({ error: "invalid_token" }, { status: 403 });
    const { data: ms } = await admin
      .from("payment_milestones")
      .select("id, schedule_id")
      .eq("id", milestoneId)
      .maybeSingle();
    if (!ms) return Response.json({ error: "not_found" }, { status: 404 });
    const { data: sched } = await admin
      .from("payment_schedules")
      .select("trip_id")
      .eq("id", ms.schedule_id)
      .maybeSingle();
    if (!sched || sched.trip_id !== tok.trip_id) {
      return Response.json({ error: "forbidden" }, { status: 403 });
    }
  } else {
    const auth = await requireMembership();
    if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
    const { data: ms } = await admin
      .from("payment_milestones")
      .select("id, schedule_id")
      .eq("id", milestoneId)
      .maybeSingle();
    if (!ms) return Response.json({ error: "not_found" }, { status: 404 });
    const { data: sched } = await admin
      .from("payment_schedules")
      .select("trip_id")
      .eq("id", ms.schedule_id)
      .maybeSingle();
    if (!sched) return Response.json({ error: "not_found" }, { status: 404 });
    const { data: trip } = await admin
      .from("trips")
      .select("agency_id")
      .eq("id", sched.trip_id)
      .maybeSingle();
    if (!trip || trip.agency_id !== auth.membership.agencyId) {
      return Response.json({ error: "forbidden" }, { status: 403 });
    }
  }

  const path = `${milestoneId}/${crypto.randomUUID()}`;
  const buf = Buffer.from(await file.arrayBuffer());
  const up = await admin.storage.from(RECEIPT_BUCKET).upload(path, buf, { contentType: file.type, upsert: false });
  if (up.error) return Response.json({ error: "storage_failed" }, { status: 503 });

  await admin.from("payment_receipts").insert({
    milestone_id: milestoneId,
    storage_path: path,
    mime: file.type,
    bytes: file.size,
    uploaded_by_kind: token ? "traveler" : "agency",
  });
  await admin.from("payment_milestones").update({ status: "evidence_submitted" }).eq("id", milestoneId).in("status", ["due", "instructions_viewed"]);
  return Response.json({ ok: true });
}

export async function GET(req: Request) {
  const auth = await requireMembership();
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  const url = new URL(req.url);
  const path = url.searchParams.get("path");
  if (!path) return Response.json({ error: "missing_path" }, { status: 400 });
  const admin = supabaseAdmin();
  const { data: receipt } = await admin
    .from("payment_receipts")
    .select("id, milestone_id")
    .eq("storage_path", path)
    .maybeSingle();
  if (!receipt) return Response.json({ error: "not_found" }, { status: 404 });
  const { data: ms } = await admin
    .from("payment_milestones")
    .select("schedule_id")
    .eq("id", receipt.milestone_id)
    .maybeSingle();
  if (!ms) return Response.json({ error: "not_found" }, { status: 404 });
  const { data: sched } = await admin
    .from("payment_schedules")
    .select("trip_id")
    .eq("id", ms.schedule_id)
    .maybeSingle();
  if (!sched) return Response.json({ error: "not_found" }, { status: 404 });
  const { data: trip } = await admin
    .from("trips")
    .select("agency_id")
    .eq("id", sched.trip_id)
    .maybeSingle();
  if (!trip || trip.agency_id !== auth.membership.agencyId) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const signed = await admin.storage.from(RECEIPT_BUCKET).createSignedUrl(path, 60);
  if (signed.error || !signed.data) return Response.json({ error: "not_found" }, { status: 404 });
  return Response.json({ url: signed.data.signedUrl });
}
