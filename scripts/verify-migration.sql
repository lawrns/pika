-- Idempotent verification. Safe to re-run. Do not point this at production
-- from agent automation; operators may run it on a staging clone.

do $$
declare
  missing text := '';
  t text;
  launch text[] := array[
    'agencies','agency_members','agency_profiles','agency_payout_profiles',
    'subscriptions','checkout_intents','platform_operators','trips',
    'trip_access_tokens','payment_schedules','payment_milestones',
    'payment_events','audit_events'
  ];
begin
  foreach t in array launch loop
    if to_regclass('public.' || t) is null then
      missing := missing || t || ',';
    end if;
  end loop;
  if missing <> '' then
    raise exception 'missing tables: %', missing;
  end if;

  if to_regclass('public.trip_grants') is null then
    raise notice 'trip_grants absent in this clone (ok on a greenfield lab DB)';
  end if;

  if not exists (
    select 1 from pg_proc where proname = 'bootstrap_agency'
  ) then
    raise exception 'bootstrap_agency missing';
  end if;
  if not exists (
    select 1 from pg_proc where proname = 'operator_activate_subscription'
  ) then
    raise exception 'operator_activate_subscription missing';
  end if;

  perform 1 from public.agencies limit 1;
  raise notice 'viajaos migration verification ok';
end $$;
