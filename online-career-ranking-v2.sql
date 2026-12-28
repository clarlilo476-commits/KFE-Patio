-- Ranking da carreira nova: apenas contas iniciadas, dados calculados no servidor.
create or replace function public.patio_career_leaderboard_v2(p_metric text default 'worth')
returns table(dealer_id uuid,player_name text,company text,metric_value numeric)
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Entre na conta para consultar o ranking.'; end if;
 if p_metric not in ('worth','profit','reputation') then raise exception 'Métrica inválida.'; end if;
 return query
 select c.user_id,
   left(c.state->>'playerName',32),left(c.state->>'company',32),
   case p_metric
    when 'profit' then (c.state->>'profit')::numeric
    when 'reputation' then (c.state->>'reputation')::numeric
    else (c.state->>'serverWorth')::numeric
   end
 from public.patio_careers_v2 c
 where c.state->>'started'='true' and c.state ? 'playerName'
 order by 4 desc,c.updated_at asc limit 50;
end $$;
revoke all on function public.patio_career_leaderboard_v2(text) from public,anon;
grant execute on function public.patio_career_leaderboard_v2(text) to authenticated;

create or replace function public.patio_career_dealer_v2(p_id uuid)
returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object(
  'name',left(c.state->>'playerName',32),'company',left(c.state->>'company',32),
  'worth',(c.state->>'serverWorth')::numeric,'profit',(c.state->>'profit')::numeric,
  'reputation',(c.state->>'reputation')::numeric,'sales',(c.state->>'sales')::integer,
  'cars',coalesce((select jsonb_agg(jsonb_build_object('carId',(i.value->>'carId')::integer))
    from (select value from jsonb_array_elements(c.state->'inventory') value
      where value->>'listed'='true' limit 20) i),'[]'::jsonb)
 ) from public.patio_careers_v2 c
 where c.user_id=p_id and c.state->>'started'='true' and auth.uid() is not null
$$;
revoke all on function public.patio_career_dealer_v2(uuid) from public,anon;
grant execute on function public.patio_career_dealer_v2(uuid) to authenticated;
