-- Public leaderboard with the dealership emblem selected by the player.
create or replace function public.patio_career_leaderboard_v3(p_metric text default 'worth')
returns table(dealer_id uuid,player_name text,company text,logo text,metric_value numeric)
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Entre na conta para consultar o ranking.'; end if;
 if p_metric not in ('worth','profit','reputation') then raise exception 'Métrica inválida.'; end if;
 return query
 select c.user_id,left(c.state->>'playerName',32),left(c.state->>'company',32),
   left(c.state->>'logo',32),
   case p_metric
    when 'profit' then (c.state->>'profit')::numeric
    when 'reputation' then (c.state->>'reputation')::numeric
    else (c.state->>'serverWorth')::numeric
   end
 from public.patio_careers_v2 c
 where c.state->>'started'='true' and c.state ? 'playerName'
   and (not coalesce((c.state->>'adminModified')::boolean,false)
     or exists(select 1 from private.patio_admin_accounts a where a.user_id=c.user_id))
 order by 5 desc,c.updated_at asc limit 50;
end $$;
revoke all on function public.patio_career_leaderboard_v3(text) from public,anon;
grant execute on function public.patio_career_leaderboard_v3(text) to authenticated;
