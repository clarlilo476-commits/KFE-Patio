-- Public inventory contains only model identity, listing status and asking price.
-- Financials and negotiations remain in their existing public/private endpoints.
create or replace function public.patio_career_dealer_v3(p_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'name',left(c.state->>'playerName',32),'company',left(c.state->>'company',32),
  'logo',left(c.state->>'logo',32),
  'worth',(c.state->>'serverWorth')::numeric,'profit',(c.state->>'profit')::numeric,
  'reputation',(c.state->>'reputation')::numeric,'sales',(c.state->>'sales')::integer,
  'cars',coalesce((select jsonb_agg(jsonb_build_object(
    'carId',(i.value->>'carId')::integer,
    'listed',coalesce((i.value->>'listed')::boolean,false),
    'price',case when coalesce((i.value->>'listed')::boolean,false)
      then (i.value->>'price')::numeric else null end
  )) from (select value from jsonb_array_elements(c.state->'inventory') value limit 40) i),'[]'::jsonb)
 ) from public.patio_careers_v2 c
 where c.user_id=p_id and c.state->>'started'='true' and auth.uid() is not null
   and (not coalesce((c.state->>'adminModified')::boolean,false)
     or exists(select 1 from private.patio_admin_accounts a where a.user_id=c.user_id))
$$;
revoke all on function public.patio_career_dealer_v3(uuid) from public,anon;
grant execute on function public.patio_career_dealer_v3(uuid) to authenticated;
