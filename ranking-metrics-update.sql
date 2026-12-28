-- Rankings públicos por patrimônio, lucro e reputação, sem contas anônimas.
alter table public.patio_player_profiles
 add column if not exists profit numeric not null default 0 check(profit between -1000000000000 and 1000000000000),
 add column if not exists reputation numeric not null default 65 check(reputation between 0 and 100);

create or replace function public.patio_profile_save(
 p_token text,p_name text,p_company text,p_worth numeric,p_profit numeric,p_reputation numeric
)
returns boolean language plpgsql security definer set search_path='' as $$
declare h bytea;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$'
   or p_name is null or char_length(btrim(p_name)) not between 2 and 32 or p_name~'[[:cntrl:]]'
   or p_company is null or char_length(btrim(p_company)) not between 1 and 32 or p_company~'[[:cntrl:]]'
   or not private.patio_text_ok(p_name,32) or not private.patio_text_ok(p_company,32)
   or p_worth is null or p_worth not between 0 and 1000000000000
   or p_profit is null or p_profit not between -1000000000000 and 1000000000000
   or p_reputation is null or p_reputation not between 0 and 100 then raise exception 'Perfil inválido'; end if;
 h:=sha256(convert_to(p_token,'UTF8'));
 insert into public.patio_player_profiles(secret_hash,player_name,company,worth,profit,reputation)
 values(h,btrim(p_name),btrim(p_company),p_worth,p_profit,p_reputation)
 on conflict(secret_hash) do update set player_name=excluded.player_name,
  company=case when patio_player_profiles.linked_user_id is null then excluded.company else patio_player_profiles.company end,
  worth=case when patio_player_profiles.linked_user_id is null then excluded.worth else patio_player_profiles.worth end,
  profit=case when patio_player_profiles.linked_user_id is null then excluded.profit else patio_player_profiles.profit end,
  reputation=case when patio_player_profiles.linked_user_id is null then excluded.reputation else patio_player_profiles.reputation end,
  updated_at=now() where not patio_player_profiles.blocked;
 if not found then raise exception 'Perfil indisponível'; end if;return true;
end $$;
revoke all on function public.patio_profile_save(text,text,text,numeric,numeric,numeric) from public;
grant execute on function public.patio_profile_save(text,text,text,numeric,numeric,numeric) to anon,authenticated;

create or replace function public.patio_public_leaderboard(p_metric text)
returns table(player_name text,company text,metric_value numeric)
language sql security definer set search_path='' as $$
 select x.player_name,x.company,x.metric_value from (
  select coalesce(p.player_name,c.company) as player_name,c.company,
   case p_metric when 'profit' then case when c.state->>'profit' ~ '^-?[0-9]+([.][0-9]+)?$' then (c.state->>'profit')::numeric else 0 end
    when 'reputation' then case when c.state->>'reputation' ~ '^[0-9]+([.][0-9]+)?$' then (c.state->>'reputation')::numeric else 65 end
    else c.worth end as metric_value,c.updated_at,c.user_id
  from public.patio_careers c join auth.users u on u.id=c.user_id
  left join public.patio_player_profiles p on p.linked_user_id=c.user_id and not p.blocked
  where u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
   and not exists(select 1 from public.patio_ranking_exclusions e where e.user_id=c.user_id)
  union all
  select p.player_name,p.company,case p_metric when 'profit' then p.profit
   when 'reputation' then p.reputation else p.worth end as metric_value,p.updated_at,p.id
  from public.patio_player_profiles p where p.linked_user_id is null and not p.blocked
 ) x
 where p_metric in ('worth','profit','reputation')
 order by x.metric_value desc,x.updated_at asc,x.player_name asc limit 50
$$;
revoke all on function public.patio_public_leaderboard(text) from public;
grant execute on function public.patio_public_leaderboard(text) to anon,authenticated;
