-- ViajaOS launch tenancy, money, and public-token schema.
-- Forward-only, replay-safe. Does not rename public.trip_grants (IP free-tier).
-- Existing quotes.agency_id is added nullable so the PIKA engine wedge stays intact.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Launch tables
-- ---------------------------------------------------------------------------

create table if not exists public.agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  slug text unique,
  created_at timestamptz not null default now(),
  created_by uuid
);

create table if not exists public.agency_members (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  user_id uuid not null,
  role text not null check (role in ('owner', 'ops', 'advisor')),
  created_at timestamptz not null default now(),
  unique (user_id)
);

create index if not exists agency_members_agency_idx on public.agency_members (agency_id);

create table if not exists public.agency_profiles (
  agency_id uuid primary key references public.agencies(id) on delete cascade,
  display_name text,
  logo_url text,
  whatsapp text,
  timezone text not null default 'America/Mexico_City',
  rfc text,
  razon_social text,
  regimen text,
  codigo_postal text,
  uso_cfdi text,
  updated_at timestamptz not null default now()
);

create table if not exists public.agency_payout_profiles (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null unique references public.agencies(id) on delete cascade,
  beneficiary_name text not null,
  bank_name text not null,
  clabe_ciphertext text not null,
  clabe_last4 char(4) not null,
  key_version text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.platform_operators (
  user_id uuid primary key,
  created_at timestamptz not null default now(),
  created_by uuid
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null unique references public.agencies(id) on delete cascade,
  plan text not null check (plan in ('despegue', 'corredor', 'flota')),
  period text not null check (period in ('month', 'year')),
  status text not null check (status in ('pilot', 'pending', 'active', 'past_due', 'canceled')),
  pilot_hub_cap int not null default 3,
  pilot_ends_at timestamptz,
  amount_minor bigint not null check (amount_minor >= 0),
  currency char(3) not null default 'USD',
  activated_at timestamptz,
  activated_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.checkout_intents (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  subscription_id uuid not null references public.subscriptions(id),
  idempotency_key text not null unique,
  provider text not null check (provider in ('stripe', 'manual')),
  status text not null check (status in ('pending', 'processing', 'succeeded', 'failed', 'canceled')),
  plan text not null,
  period text not null,
  amount_minor bigint not null check (amount_minor >= 0),
  currency char(3) not null,
  invoice_request jsonb not null default '{}'::jsonb,
  provider_ref text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  quote_id uuid,
  title text not null,
  destination text,
  origin text,
  depart_date date,
  return_date date,
  status text not null default 'draft' check (status in ('draft', 'preview', 'published', 'revoked')),
  quote_snapshot jsonb not null default '{}'::jsonb,
  selected_option jsonb,
  traveler_display_name text,
  fx_snapshot jsonb,
  created_by uuid,
  first_public_200_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists trips_agency_idx on public.trips (agency_id, created_at desc);

create table if not exists public.trip_access_tokens (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  token_hash text not null unique,
  kind text not null default 'hub' check (kind in ('hub', 'traveler')),
  obligation_minor bigint,
  currency char(3),
  traveler_label text,
  revoked_at timestamptz,
  rotated_from uuid references public.trip_access_tokens(id),
  created_at timestamptz not null default now()
);

create table if not exists public.payment_schedules (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null unique references public.trips(id) on delete cascade,
  currency char(3) not null,
  total_minor bigint not null check (total_minor >= 0),
  published_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.payment_milestones (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid not null references public.payment_schedules(id) on delete cascade,
  kind text not null check (kind in ('deposit', 'installment', 'balance')),
  amount_minor bigint not null check (amount_minor >= 0),
  currency char(3) not null,
  due_at timestamptz not null,
  reference text not null,
  status text not null check (status in (
    'due', 'instructions_viewed', 'evidence_submitted', 'under_review',
    'confirmed', 'failed', 'overdue'
  )),
  supersedes uuid references public.payment_milestones(id),
  created_at timestamptz not null default now()
);

create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  milestone_id uuid not null references public.payment_milestones(id) on delete cascade,
  event_id text not null unique,
  kind text not null,
  actor_kind text not null check (actor_kind in ('traveler', 'agency', 'operator', 'system')),
  actor_id uuid,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid references public.agencies(id),
  actor_id uuid,
  action text not null,
  target text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create unique index if not exists audit_activation_idempotency
  on public.audit_events (target, action)
  where action = 'subscription.activate';

create table if not exists public.payment_receipts (
  id uuid primary key default gen_random_uuid(),
  milestone_id uuid not null references public.payment_milestones(id) on delete cascade,
  storage_path text not null,
  mime text not null,
  bytes int not null check (bytes > 0),
  uploaded_by_kind text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.group_obligations (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  token_id uuid not null references public.trip_access_tokens(id) on delete cascade,
  amount_minor bigint not null check (amount_minor >= 0),
  currency char(3) not null,
  remainder_owner boolean not null default false,
  created_at timestamptz not null default now(),
  unique (trip_id, token_id)
);

create table if not exists public.supplier_payables (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  trip_id uuid references public.trips(id),
  supplier_name text not null,
  amount_minor bigint not null check (amount_minor >= 0),
  currency char(3) not null,
  due_at date,
  status text not null default 'recorded' check (status in (
    'recorded', 'approved', 'due', 'reconciled', 'cfdi_requested', 'cfdi_received', 'cfdi_rejected'
  )),
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.rate_limit_buckets (
  bucket text not null,
  key text not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (bucket, key, window_start)
);

-- Existing PIKA quotes: attach optional tenant, never reuse trip_grants.
do $$
begin
  if to_regclass('public.quotes') is not null then
    alter table public.quotes add column if not exists agency_id uuid references public.agencies(id);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Membership helper + RPCs
-- ---------------------------------------------------------------------------

create or replace function public.is_agency_member(p_agency uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.agency_members m
    where m.agency_id = p_agency and m.user_id = auth.uid()
  );
$$;

create or replace function public.is_agency_ops(p_agency uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.agency_members m
    where m.agency_id = p_agency
      and m.user_id = auth.uid()
      and m.role in ('owner', 'ops')
  );
$$;

create or replace function public.is_platform_operator()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.platform_operators o where o.user_id = auth.uid()
  );
$$;

create or replace function public.bootstrap_agency(p_name text, p_plan text default 'despegue', p_period text default 'month')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  existing_agency uuid;
  existing_mem uuid;
  new_agency uuid;
  new_mem uuid;
  sub_id uuid;
  amount bigint;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_name is null or char_length(btrim(p_name)) < 2 then raise exception 'invalid_agency_name'; end if;
  if p_plan not in ('despegue', 'corredor', 'flota') then raise exception 'invalid_plan'; end if;
  if p_period not in ('month', 'year') then raise exception 'invalid_period'; end if;

  select m.agency_id, m.id into existing_agency, existing_mem
  from public.agency_members m
  where m.user_id = uid
  limit 1;

  if existing_agency is not null then
    return jsonb_build_object(
      'agency_id', existing_agency,
      'membership_id', existing_mem,
      'created', false
    );
  end if;

  insert into public.agencies (name, created_by)
  values (btrim(p_name), uid)
  returning id into new_agency;

  insert into public.agency_members (agency_id, user_id, role)
  values (new_agency, uid, 'owner')
  returning id into new_mem;

  insert into public.agency_profiles (agency_id, display_name)
  values (new_agency, btrim(p_name));

  amount := case p_plan
    when 'despegue' then 14900
    when 'corredor' then 44900
    else 119900
  end;
  if p_period = 'year' then amount := amount * 10; end if;

  insert into public.subscriptions (
    agency_id, plan, period, status, pilot_hub_cap, pilot_ends_at, amount_minor, currency
  ) values (
    new_agency, p_plan, p_period, 'pilot', 3, now() + interval '14 days', amount, 'USD'
  ) returning id into sub_id;

  insert into public.audit_events (agency_id, actor_id, action, target, payload)
  values (
    new_agency, uid, 'agency.bootstrap', new_agency::text,
    jsonb_build_object('plan', p_plan, 'period', p_period)
  );

  return jsonb_build_object(
    'agency_id', new_agency,
    'membership_id', new_mem,
    'subscription_id', sub_id,
    'created', true
  );
exception when unique_violation then
  select m.agency_id, m.id into existing_agency, existing_mem
  from public.agency_members m
  where m.user_id = uid
  limit 1;
  return jsonb_build_object(
    'agency_id', existing_agency,
    'membership_id', existing_mem,
    'created', false
  );
end;
$$;

create or replace function public.operator_activate_subscription(p_subscription_id uuid, p_idempotency_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  sub public.subscriptions%rowtype;
  owner_id uuid;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if not public.is_platform_operator() then raise exception 'operator_only'; end if;
  if p_idempotency_key is null or char_length(p_idempotency_key) < 8 then
    raise exception 'idempotency_required';
  end if;

  select * into sub from public.subscriptions where id = p_subscription_id for update;
  if not found then raise exception 'not_found'; end if;

  select m.user_id into owner_id
  from public.agency_members m
  where m.agency_id = sub.agency_id and m.role = 'owner'
  limit 1;

  if owner_id = uid then raise exception 'owner_cannot_self_activate'; end if;

  insert into public.audit_events (agency_id, actor_id, action, target, payload)
  values (
    sub.agency_id, uid, 'subscription.activate', p_subscription_id::text,
    jsonb_build_object('idempotency_key', p_idempotency_key)
  )
  on conflict (target, action) where action = 'subscription.activate' do nothing;

  if sub.status = 'active' then
    return jsonb_build_object('subscription_id', sub.id, 'status', 'active', 'duplicate', true);
  end if;

  update public.subscriptions
  set status = 'active', activated_at = now(), activated_by = uid
  where id = sub.id;

  update public.checkout_intents
  set status = 'succeeded', updated_at = now()
  where subscription_id = sub.id and status in ('pending', 'processing');

  return jsonb_build_object('subscription_id', sub.id, 'status', 'active', 'duplicate', false);
end;
$$;

create or replace function public.get_public_trip_hub(p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  tok public.trip_access_tokens%rowtype;
  t public.trips%rowtype;
  ag public.agencies%rowtype;
  prof public.agency_profiles%rowtype;
  payout public.agency_payout_profiles%rowtype;
  result jsonb;
begin
  if p_token_hash is null or char_length(p_token_hash) < 32 then
    return null;
  end if;

  select * into tok
  from public.trip_access_tokens
  where token_hash = p_token_hash and revoked_at is null
  limit 1;
  if not found then return null; end if;

  select * into t from public.trips where id = tok.trip_id;
  if t.status <> 'published' then return null; end if;

  select * into ag from public.agencies where id = t.agency_id;
  select * into prof from public.agency_profiles where agency_id = t.agency_id;
  select * into payout from public.agency_payout_profiles where agency_id = t.agency_id;

  result := jsonb_build_object(
    'title', t.title,
    'destination', t.destination,
    'origin', t.origin,
    'depart_date', t.depart_date,
    'return_date', t.return_date,
    'status', t.status,
    'traveler_display_name', t.traveler_display_name,
    'selected_option', case
      when t.selected_option is null then null
      else jsonb_build_object(
        'headline', t.selected_option -> 'headline',
        'total_minor', t.selected_option -> 'total_minor',
        'currency', t.selected_option -> 'currency',
        'caveats', t.selected_option -> 'caveats',
        'flight', t.selected_option -> 'flight',
        'stay', t.selected_option -> 'stay'
      )
    end,
    'agency', jsonb_build_object(
      'name', coalesce(prof.display_name, ag.name),
      'whatsapp', prof.whatsapp
    ),
    'token_kind', tok.kind,
    'obligation_minor', tok.obligation_minor,
    'payout', case
      when payout.id is null then null
      else jsonb_build_object(
        'beneficiary_name', payout.beneficiary_name,
        'bank_name', payout.bank_name,
        'clabe_last4', payout.clabe_last4
      )
    end
  );
  return result;
end;
$$;

create or replace function public.get_quote_dossier(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  q public.quotes%rowtype;
  brief jsonb;
  options jsonb;
  evidence jsonb;
begin
  select * into q from public.quotes where id = p_id;
  if not found then return null; end if;
  brief := jsonb_strip_nulls(jsonb_build_object(
    'origin', q.brief -> 'origin',
    'destination', q.brief -> 'destination',
    'depart_date', q.brief -> 'depart_date',
    'return_date', q.brief -> 'return_date',
    'pax', coalesce(q.brief -> 'pax', to_jsonb(2)),
    'trip_type', q.brief -> 'trip_type',
    'budget_level', q.brief -> 'budget_level',
    'vibe', q.brief -> 'vibe',
    'agency', case
      when q.brief -> 'agency' is not null then jsonb_strip_nulls(jsonb_build_object(
        'name', q.brief -> 'agency' -> 'name',
        'initials', q.brief -> 'agency' -> 'initials',
        'logoUrl', q.brief -> 'agency' -> 'logoUrl',
        'whatsapp', q.brief -> 'agency' -> 'whatsapp'
      ))
      else null
    end
  ));
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', o.id,
    'label', o.label,
    'headline', o.headline,
    'flight', o.flight,
    'stay', o.stay,
    'total_mxn', o.total_mxn,
    'total_usd', o.total_usd,
    'total_eur', o.total_eur,
    'confidence', o.confidence,
    'caveats', o.caveats,
    'rank', o.rank
  ) order by o.rank), '[]'::jsonb)
  into options
  from public.quote_options o
  where o.quote_id = q.id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', e.id,
    'option_id', e.option_id,
    'claim', e.claim,
    'source_url', e.source_url,
    'captured_at', e.captured_at,
    'method', e.method
  )), '[]'::jsonb)
  into evidence
  from public.evidence e
  join public.quote_options o on o.id = e.option_id
  where o.quote_id = q.id;

  return jsonb_build_object(
    'id', q.id,
    'title', q.title,
    'status', q.status,
    'origin', q.origin,
    'destination', q.destination,
    'depart_date', q.depart_date,
    'return_date', q.return_date,
    'nights', q.nights,
    'brief', brief,
    'options', options,
    'evidence', evidence
  );
end;
$$;

create or replace function public.confirm_milestone(p_milestone uuid, p_event_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  ms public.payment_milestones%rowtype;
  sched public.payment_schedules%rowtype;
  tr public.trips%rowtype;
  existing public.payment_events%rowtype;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_event_id is null or char_length(p_event_id) < 8 then raise exception 'idempotency_required'; end if;

  select * into ms from public.payment_milestones where id = p_milestone for update;
  if not found then raise exception 'not_found'; end if;
  select * into sched from public.payment_schedules where id = ms.schedule_id;
  select * into tr from public.trips where id = sched.trip_id;

  if not public.is_agency_ops(tr.agency_id) then raise exception 'forbidden'; end if;

  select * into existing from public.payment_events where event_id = p_event_id;
  if found then
    return jsonb_build_object('status', ms.status, 'duplicate', true);
  end if;

  insert into public.payment_events (milestone_id, event_id, kind, actor_kind, actor_id, payload)
  values (ms.id, p_event_id, 'manual_confirm', 'agency', uid, '{}'::jsonb);

  update public.payment_milestones set status = 'confirmed' where id = ms.id;

  insert into public.audit_events (agency_id, actor_id, action, target, payload)
  values (tr.agency_id, uid, 'milestone.confirm', ms.id::text, jsonb_build_object('event_id', p_event_id));

  return jsonb_build_object('status', 'confirmed', 'duplicate', false);
end;
$$;

create or replace function public.prevent_payment_event_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'payment_events are immutable';
end;
$$;

drop trigger if exists trg_payment_events_immutable on public.payment_events;
create trigger trg_payment_events_immutable
  before update or delete on public.payment_events
  for each row execute function public.prevent_payment_event_mutation();

create or replace function public.prevent_audit_event_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_events are immutable';
end;
$$;

drop trigger if exists trg_audit_events_immutable on public.audit_events;
create trigger trg_audit_events_immutable
  before update or delete on public.audit_events
  for each row execute function public.prevent_audit_event_mutation();

create or replace function public.prevent_published_milestone_rewrite()
returns trigger
language plpgsql
as $$
declare
  published timestamptz;
begin
  select s.published_at into published
  from public.payment_schedules s
  where s.id = coalesce(new.schedule_id, old.schedule_id);
  if published is not null and (
    new.amount_minor is distinct from old.amount_minor
    or new.reference is distinct from old.reference
    or new.currency is distinct from old.currency
  ) then
    raise exception 'published milestone amount/reference is immutable; create a superseding row';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_milestone_lock on public.payment_milestones;
create trigger trg_milestone_lock
  before update on public.payment_milestones
  for each row execute function public.prevent_published_milestone_rewrite();

create or replace function public.enforce_pilot_cap()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  sub public.subscriptions%rowtype;
  published_count int;
begin
  if new.status = 'published' and (old.status is distinct from 'published' or tg_op = 'INSERT') then
    select * into sub from public.subscriptions where agency_id = new.agency_id for share;
    if found and sub.status = 'pilot' then
      if sub.pilot_ends_at is not null and sub.pilot_ends_at < now() then
        raise exception 'pilot_expired';
      end if;
      select count(*) into published_count
      from public.trips
      where agency_id = new.agency_id and status = 'published' and id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid);
      if published_count >= coalesce(sub.pilot_hub_cap, 3) then
        raise exception 'pilot_hub_cap_exceeded';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_pilot_cap on public.trips;
create trigger trg_enforce_pilot_cap
  before insert or update on public.trips
  for each row execute function public.enforce_pilot_cap();

-- ---------------------------------------------------------------------------
-- RLS: membership join. No open policies. Revoke anon table reads.
-- ---------------------------------------------------------------------------

alter table public.agencies enable row level security;
alter table public.agency_members enable row level security;
alter table public.agency_profiles enable row level security;
alter table public.agency_payout_profiles enable row level security;
alter table public.subscriptions enable row level security;
alter table public.checkout_intents enable row level security;
alter table public.platform_operators enable row level security;
alter table public.trips enable row level security;
alter table public.trip_access_tokens enable row level security;
alter table public.payment_schedules enable row level security;
alter table public.payment_milestones enable row level security;
alter table public.payment_events enable row level security;
alter table public.audit_events enable row level security;
alter table public.payment_receipts enable row level security;
alter table public.group_obligations enable row level security;
alter table public.supplier_payables enable row level security;
alter table public.rate_limit_buckets enable row level security;

revoke all on table public.agencies from anon, public;
revoke all on table public.agency_members from anon, public;
revoke all on table public.agency_profiles from anon, public;
revoke all on table public.agency_payout_profiles from anon, public;
revoke all on table public.subscriptions from anon, public;
revoke all on table public.checkout_intents from anon, public;
revoke all on table public.platform_operators from anon, public;
revoke all on table public.trips from anon, public;
revoke all on table public.trip_access_tokens from anon, public;
revoke all on table public.payment_schedules from anon, public;
revoke all on table public.payment_milestones from anon, public;
revoke all on table public.payment_events from anon, public;
revoke all on table public.audit_events from anon, public;
revoke all on table public.payment_receipts from anon, public;
revoke all on table public.group_obligations from anon, public;
revoke all on table public.supplier_payables from anon, public;
revoke all on table public.rate_limit_buckets from anon, public;

grant select, insert, update on table public.agencies to authenticated;
grant select, insert on table public.agency_members to authenticated;
grant select, insert, update on table public.agency_profiles to authenticated;
grant select, insert, update on table public.agency_payout_profiles to authenticated;
grant select, insert, update on table public.subscriptions to authenticated;
grant select, insert, update on table public.checkout_intents to authenticated;
grant select on table public.platform_operators to authenticated;
grant select, insert, update on table public.trips to authenticated;
grant select, insert, update on table public.trip_access_tokens to authenticated;
grant select, insert, update on table public.payment_schedules to authenticated;
grant select, insert, update on table public.payment_milestones to authenticated;
grant select, insert on table public.payment_events to authenticated;
grant select, insert on table public.audit_events to authenticated;
grant select, insert on table public.payment_receipts to authenticated;
grant select, insert, update on table public.group_obligations to authenticated;
grant select, insert, update on table public.supplier_payables to authenticated;

drop policy if exists agencies_member_select on public.agencies;
create policy agencies_member_select on public.agencies
  for select to authenticated
  using (public.is_agency_member(id));

drop policy if exists agencies_owner_update on public.agencies;
create policy agencies_owner_update on public.agencies
  for update to authenticated
  using (public.is_agency_ops(id))
  with check (public.is_agency_ops(id));

drop policy if exists members_self_select on public.agency_members;
create policy members_self_select on public.agency_members
  for select to authenticated
  using (user_id = auth.uid() or public.is_agency_member(agency_id));

drop policy if exists profiles_member on public.agency_profiles;
create policy profiles_member on public.agency_profiles
  for all to authenticated
  using (public.is_agency_member(agency_id))
  with check (public.is_agency_member(agency_id));

drop policy if exists payout_ops on public.agency_payout_profiles;
create policy payout_ops on public.agency_payout_profiles
  for all to authenticated
  using (public.is_agency_ops(agency_id))
  with check (public.is_agency_ops(agency_id));

drop policy if exists subs_member on public.subscriptions;
create policy subs_member on public.subscriptions
  for select to authenticated
  using (public.is_agency_member(agency_id));

-- Owners cannot flip status to active from the client; only the operator RPC writes active.
drop policy if exists subs_owner_update_nonactive on public.subscriptions;
create policy subs_owner_update_nonactive on public.subscriptions
  for update to authenticated
  using (public.is_agency_ops(agency_id) and status <> 'active')
  with check (public.is_agency_ops(agency_id) and status <> 'active');

drop policy if exists checkout_member on public.checkout_intents;
create policy checkout_member on public.checkout_intents
  for select to authenticated
  using (public.is_agency_member(agency_id));

drop policy if exists checkout_insert on public.checkout_intents;
create policy checkout_insert on public.checkout_intents
  for insert to authenticated
  with check (public.is_agency_ops(agency_id) and status in ('pending', 'processing'));

drop policy if exists operators_self on public.platform_operators;
create policy operators_self on public.platform_operators
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists trips_member on public.trips;
create policy trips_member on public.trips
  for all to authenticated
  using (public.is_agency_member(agency_id))
  with check (public.is_agency_member(agency_id));

drop policy if exists tokens_member on public.trip_access_tokens;
create policy tokens_member on public.trip_access_tokens
  for all to authenticated
  using (exists (select 1 from public.trips t where t.id = trip_id and public.is_agency_member(t.agency_id)))
  with check (exists (select 1 from public.trips t where t.id = trip_id and public.is_agency_member(t.agency_id)));

drop policy if exists schedules_member on public.payment_schedules;
create policy schedules_member on public.payment_schedules
  for all to authenticated
  using (exists (select 1 from public.trips t where t.id = trip_id and public.is_agency_member(t.agency_id)))
  with check (exists (select 1 from public.trips t where t.id = trip_id and public.is_agency_member(t.agency_id)));

drop policy if exists milestones_member on public.payment_milestones;
create policy milestones_member on public.payment_milestones
  for all to authenticated
  using (exists (
    select 1 from public.payment_schedules s
    join public.trips t on t.id = s.trip_id
    where s.id = schedule_id and public.is_agency_member(t.agency_id)
  ))
  with check (exists (
    select 1 from public.payment_schedules s
    join public.trips t on t.id = s.trip_id
    where s.id = schedule_id and public.is_agency_member(t.agency_id)
  ));

drop policy if exists events_member_select on public.payment_events;
create policy events_member_select on public.payment_events
  for select to authenticated
  using (exists (
    select 1 from public.payment_milestones m
    join public.payment_schedules s on s.id = m.schedule_id
    join public.trips t on t.id = s.trip_id
    where m.id = milestone_id and public.is_agency_member(t.agency_id)
  ));

drop policy if exists events_ops_insert on public.payment_events;
create policy events_ops_insert on public.payment_events
  for insert to authenticated
  with check (exists (
    select 1 from public.payment_milestones m
    join public.payment_schedules s on s.id = m.schedule_id
    join public.trips t on t.id = s.trip_id
    where m.id = milestone_id and public.is_agency_ops(t.agency_id)
  ));

drop policy if exists audit_member_select on public.audit_events;
create policy audit_member_select on public.audit_events
  for select to authenticated
  using (agency_id is not null and public.is_agency_member(agency_id));

drop policy if exists receipts_member on public.payment_receipts;
create policy receipts_member on public.payment_receipts
  for select to authenticated
  using (exists (
    select 1 from public.payment_milestones m
    join public.payment_schedules s on s.id = m.schedule_id
    join public.trips t on t.id = s.trip_id
    where m.id = milestone_id and public.is_agency_member(t.agency_id)
  ));

drop policy if exists group_member on public.group_obligations;
create policy group_member on public.group_obligations
  for all to authenticated
  using (exists (select 1 from public.trips t where t.id = trip_id and public.is_agency_member(t.agency_id)))
  with check (exists (select 1 from public.trips t where t.id = trip_id and public.is_agency_member(t.agency_id)));

drop policy if exists payables_member on public.supplier_payables;
create policy payables_member on public.supplier_payables
  for all to authenticated
  using (public.is_agency_member(agency_id))
  with check (public.is_agency_member(agency_id));

do $$
begin
  if to_regclass('public.quotes') is not null then
    execute 'drop policy if exists "advisors read quotes" on public.quotes';
    execute 'drop policy if exists "advisors insert quotes" on public.quotes';
    execute 'drop policy if exists "advisors update quotes" on public.quotes';
    execute 'drop policy if exists quotes_member_select on public.quotes';
    execute $p$create policy quotes_member_select on public.quotes
      for select to authenticated
      using (agency_id is not null and public.is_agency_member(agency_id))$p$;
    execute 'revoke all on table public.quotes from anon, public';
    execute 'grant select on table public.quotes to authenticated';
  end if;
  if to_regclass('public.quote_options') is not null then
    execute 'revoke all on table public.quote_options from anon, public';
    execute 'grant select on table public.quote_options to authenticated';
  end if;
  if to_regclass('public.evidence') is not null then
    execute 'revoke all on table public.evidence from anon, public';
    execute 'grant select on table public.evidence to authenticated';
  end if;
  if to_regclass('public.decision_traces') is not null then
    execute 'revoke all on table public.decision_traces from anon, public';
  end if;
  if to_regclass('public.trip_grants') is not null then
    execute 'revoke all on table public.trip_grants from anon, public';
  end if;
  if to_regclass('public.access_codes') is not null then
    execute 'revoke all on table public.access_codes from anon, public';
  end if;
  if to_regclass('public.agency_leads') is not null then
    execute 'revoke all on table public.agency_leads from anon, public';
  end if;
end $$;

revoke all on function public.is_agency_member(uuid) from public, anon;
revoke all on function public.is_agency_ops(uuid) from public, anon;
revoke all on function public.is_platform_operator() from public, anon;
revoke all on function public.bootstrap_agency(text, text, text) from public, anon;
revoke all on function public.operator_activate_subscription(uuid, text) from public, anon;
revoke all on function public.confirm_milestone(uuid, text) from public, anon;
revoke all on function public.get_public_trip_hub(text) from public, anon;
revoke all on function public.get_quote_dossier(uuid) from public, anon;
revoke all on function public.prevent_payment_event_mutation() from public, anon;
revoke all on function public.prevent_audit_event_mutation() from public, anon;
revoke all on function public.prevent_published_milestone_rewrite() from public, anon;
revoke all on function public.enforce_pilot_cap() from public, anon;

grant execute on function public.bootstrap_agency(text, text, text) to authenticated;
grant execute on function public.operator_activate_subscription(uuid, text) to authenticated;
grant execute on function public.confirm_milestone(uuid, text) to authenticated;
grant execute on function public.is_agency_member(uuid) to authenticated;
grant execute on function public.is_agency_ops(uuid) to authenticated;
grant execute on function public.is_platform_operator() to authenticated;
grant execute on function public.get_quote_dossier(uuid) to anon, authenticated;

do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public)
    values ('payment-receipts', 'payment-receipts', false)
    on conflict (id) do update set public = excluded.public;
  end if;
end $$;
