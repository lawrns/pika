-- Fix public quote dossier JSON typing. The original function mixed jsonb and
-- integer in COALESCE, making every public /quote/:id resolve as a 404.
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

revoke all on function public.get_quote_dossier(uuid) from public;
grant execute on function public.get_quote_dossier(uuid) to anon, authenticated;
