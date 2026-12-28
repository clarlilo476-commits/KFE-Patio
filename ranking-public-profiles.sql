-- Public dealer summaries: only deliberately selected game fields are exposed.
create or replace function public.patio_public_leaderboard_v2(p_metric text)
returns table(player_name text,company text,metric_value numeric,dealer_id uuid,dealer_kind text)
language sql security definer set search_path='' as $$
 select x.player_name,x.company,x.metric_value,x.dealer_id,x.dealer_kind from (
  select coalesce(p.player_name,c.company) as player_name,c.company,
   case p_metric when 'profit' then coalesce((c.state->>'profit')::numeric,0)
    when 'reputation' then coalesce((c.state->>'reputation')::numeric,65)
    else c.worth end as metric_value,c.updated_at,c.user_id as dealer_id,'account'::text as dealer_kind
  from public.patio_careers c join auth.users u on u.id=c.user_id
  left join public.patio_player_profiles p on p.linked_user_id=c.user_id and not p.blocked
  where u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
   and not exists(select 1 from public.patio_ranking_exclusions e where e.user_id=c.user_id)
   and c.updated_at>=(select starts_at from private.patio_rank_season where season_id=1)
  union all
  select p.player_name,p.company,case p_metric when 'profit' then p.profit
   when 'reputation' then p.reputation else p.worth end,p.updated_at,p.id,'profile'::text
  from public.patio_player_profiles p where p.linked_user_id is null and not p.blocked
   and p.updated_at>=(select starts_at from private.patio_rank_season where season_id=1)
 ) x where p_metric in ('worth','profit','reputation')
 order by x.metric_value desc,x.updated_at asc,x.player_name asc limit 50
$$;
revoke all on function public.patio_public_leaderboard_v2(text) from public;
grant execute on function public.patio_public_leaderboard_v2(text) to anon,authenticated;

create or replace function public.patio_public_dealer(p_id uuid,p_kind text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if p_kind='profile' then
  select jsonb_build_object('name',p.player_name,'company',p.company,'worth',p.worth,
   'profit',p.profit,'reputation',p.reputation,'sales',null,'cars','[]'::jsonb,
   'largestSale',null,'largestPurchase',null) into result
  from public.patio_player_profiles p where p.id=p_id and p.linked_user_id is null and not p.blocked;
 elsif p_kind='account' then
  select jsonb_build_object('name',coalesce(p.player_name,c.company),'company',c.company,
   'worth',c.worth,'profit',coalesce((c.state->>'profit')::numeric,0),
   'reputation',coalesce((c.state->>'reputation')::numeric,65),
   'sales',coalesce((c.state->>'sales')::integer,0),
   'cars',coalesce((select jsonb_agg(jsonb_build_object('carId',(i->>'carId')::integer))
     from (select i from jsonb_array_elements(c.state->'inventory') i where coalesce((i->>'listed')::boolean,false) limit 20) q),'[]'::jsonb),
   'largestSale',(select max((l->>'amount')::numeric) from jsonb_array_elements(c.state->'logs') l where l->>'text' like 'Venda para %'),
   'largestPurchase',(select abs(min((l->>'amount')::numeric)) from jsonb_array_elements(c.state->'logs') l where l->>'text' like 'Compra%')) into result
  from public.patio_careers c join auth.users u on u.id=c.user_id
  left join public.patio_player_profiles p on p.linked_user_id=c.user_id and not p.blocked
  where c.user_id=p_id and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
   and not exists(select 1 from public.patio_ranking_exclusions e where e.user_id=c.user_id);
 end if;
 return result;
end $$;
revoke all on function public.patio_public_dealer(uuid,text) from public;
grant execute on function public.patio_public_dealer(uuid,text) to anon,authenticated;

