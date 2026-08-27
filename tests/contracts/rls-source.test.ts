import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const dir = join(process.cwd(), "supabase/migrations");
const sql = readdirSync(dir)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(join(dir, f), "utf8"))
  .join("\n\n");

const LAUNCH_TABLES = [
  "agencies",
  "agency_members",
  "agency_profiles",
  "agency_payout_profiles",
  "subscriptions",
  "checkout_intents",
  "platform_operators",
  "trips",
  "trip_access_tokens",
  "payment_schedules",
  "payment_milestones",
  "payment_events",
  "audit_events",
];

describe("FYV-2522 launch schema + RLS source contract", () => {
  it("creates the launch tables and keeps trip_grants as the IP free-tier table", () => {
    for (const t of LAUNCH_TABLES) {
      expect(sql).toMatch(new RegExp(`create table if not exists public\\.${t}`, "i"));
    }
    expect(sql).not.toMatch(/create table if not exists public\.trip_days/i);
    expect(sql).not.toMatch(/create table if not exists public\.travelers/i);
    expect(sql).not.toMatch(/rename table public\.trip_grants/i);
    expect(sql).toMatch(/add column if not exists agency_id/i);
  });

  it("money columns are bigint minor units plus ISO currency", () => {
    expect(sql).toMatch(/amount_minor\s+bigint/i);
    expect(sql).toMatch(/total_minor\s+bigint/i);
    expect(sql).toMatch(/currency\s+char\(3\)/i);
  });

  it("stores public token hash only", () => {
    expect(sql).toMatch(/token_hash\s+text\s+not null/i);
    expect(sql).not.toMatch(/token_plain/);
    expect(sql).not.toMatch(/raw_token/);
  });

  it("enables RLS and revokes anon table reads on launch tables", () => {
    for (const t of LAUNCH_TABLES) {
      expect(sql).toMatch(new RegExp(`alter table public\\.${t} enable row level security`, "i"));
      expect(sql).toMatch(new RegExp(`revoke all on table public\\.${t} from anon`, "i"));
    }
    expect(sql).not.toMatch(/using\s*\(\s*true\s*\)/i);
  });

  it("bootstrap and operator activation are SECURITY DEFINER with checks", () => {
    expect(sql).toMatch(/create or replace function public\.bootstrap_agency/i);
    expect(sql).toMatch(/create or replace function public\.operator_activate_subscription/i);
    expect(sql).toMatch(/security definer/i);
    expect(sql).toMatch(/platform_operators/i);
  });

  it("does not collide with trip_grants and keeps CLABE off trip rows", () => {
    expect(sql).toMatch(/create table if not exists public\.trip_grants|trip_grants/i);
    const tripsBlock = sql.slice(sql.search(/create table if not exists public\.trips/i));
    const tripsSql = tripsBlock.slice(0, tripsBlock.search(/create table if not exists public\.trip_access_tokens/i));
    expect(tripsSql).not.toMatch(/\bclabe\b/i);
  });

  it("public trip RPC never returns clabe ciphertext to anon", () => {
    const hubFn = sql.slice(sql.search(/function public\.get_public_trip_hub/i));
    const hubFnBody = hubFn.slice(0, hubFn.search(/function public\.get_quote_dossier/i));
    expect(hubFnBody).not.toMatch(/clabe_ciphertext/i);
    expect(hubFnBody).toMatch(/clabe_last4/i);
  });

  it("quote dossier RPC allowlists safe brief fields", () => {
    const quoteFn = sql.slice(sql.search(/function public\.get_quote_dossier/i));
    const quoteFnBody = quoteFn.slice(0, quoteFn.search(/function public\.confirm_milestone/i));
    expect(quoteFnBody).toMatch(/jsonb_strip_nulls/i);
    expect(quoteFnBody).toMatch(/pax/i);
  });

  it("enforces pilot cap atomically at database level", () => {
    expect(sql).toMatch(/function public\.enforce_pilot_cap/i);
    expect(sql).toMatch(/trg_enforce_pilot_cap/i);
  });

  it("revokes execute on security definer functions before selective grants", () => {
    expect(sql).toMatch(/revoke all on function public\.bootstrap_agency/i);
    expect(sql).toMatch(/revoke all on function public\.operator_activate_subscription/i);
    expect(sql).toMatch(/revoke all on function public\.confirm_milestone/i);
    expect(sql).toMatch(/revoke all on function public\.get_public_trip_hub/i);
    expect(sql).not.toMatch(/update public\.access_codes set active = false/i);
  });
});
