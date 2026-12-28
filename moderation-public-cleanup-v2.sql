create or replace function private.patio_text_ok(v text,lim integer default 500)
returns boolean language plpgsql immutable set search_path='' as $$
declare n text:=translate(lower(coalesce(v,'')),'áàâãäéèêëíìîïóòôõöúùûüç','aaaaaeeeeiiiiooooouuuuc');
begin
 if length(v)=0 or length(v)>lim or v~'[[:cntrl:]]' then return false; end if;
 if v~*'[[:alnum:]._%+-]+[[:space:]]*@[[:space:]]*[[:alnum:].-]+[[:space:]]*[.][[:alpha:]]{2,}'
  or v~*'(https?://|www[.])'
  or v~'(^|[^0-9])([+]?[0-9][ .()-]*){8,13}([^0-9]|$)'
  or v~'(^|[^0-9])[0-9]{5}-?[0-9]{3}([^0-9]|$)'
  or n~*'(^|[^a-z0-9])(moro em|sou de|estou em|meu endereco|minha rua|meu bairro|cep)([^a-z0-9]|$)'
  or n~*'(^|[^a-z0-9])(sao paulo|rio de janeiro|brasilia|salvador|fortaleza|belo horizonte|manaus|curitiba|recife|goiania|belem|porto alegre|campinas|guarulhos|niteroi)([^a-z0-9]|$)'
  or n~*'(^|[^a-z0-9])(idiota|imbecil|retardado|otario|vagabundo|desgracado|arrombado|burro|fdp|buceta|merda|puta|cu)([^a-z0-9]|$)'
  or v~'[🖕🍆🍑]' then return false; end if;
 return true;
end $$;

-- Corrige somente os nomes que falham no filtro atual; nenhuma conta ou carreira é apagada.
update public.patio_careers set company='Minha Concessionária',
 state=jsonb_set(state,'{company}',to_jsonb('Minha Concessionária'::text),true),updated_at=now()
 where not private.patio_text_ok(company,32);
update public.patio_player_profiles set player_name='Jogador Pátio',updated_at=now()
 where not private.patio_text_ok(player_name,32);
update public.patio_player_profiles set company='Minha Concessionária',updated_at=now()
 where not private.patio_text_ok(company,32);

-- Novo marco de temporada: registros antigos permanecem guardados, mas não aparecem
-- na classificação atual. Quando um jogador sincronizar depois do reset, ele volta a entrar.
create table if not exists private.patio_rank_season(
 season_id integer primary key check(season_id=1),starts_at timestamptz not null
);
alter table private.patio_rank_season enable row level security;
revoke all on private.patio_rank_season from public,anon,authenticated;
insert into private.patio_rank_season(season_id,starts_at) values(1,now())
on conflict(season_id) do update set starts_at=excluded.starts_at;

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
  where c.updated_at >= (select starts_at from private.patio_rank_season where season_id=1)
   and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
   and not exists(select 1 from public.patio_ranking_exclusions e where e.user_id=c.user_id)
  union all
  select p.player_name,p.company,case p_metric when 'profit' then p.profit
   when 'reputation' then p.reputation else p.worth end as metric_value,p.updated_at,p.id
  from public.patio_player_profiles p
  where p.linked_user_id is null and not p.blocked
   and p.updated_at >= (select starts_at from private.patio_rank_season where season_id=1)
 ) x
 where p_metric in ('worth','profit','reputation')
 order by x.metric_value desc,x.updated_at asc,x.player_name asc limit 50
$$;
revoke all on function public.patio_public_leaderboard(text) from public;
grant execute on function public.patio_public_leaderboard(text) to anon,authenticated;

create or replace function public.patio_ranking()
returns table(company text,worth numeric) language sql security definer set search_path='' as $$
 select r.company,r.worth from public.patio_ranking_entries r
 join auth.users u on u.id=r.user_id
 where r.updated_at >= (select starts_at from private.patio_rank_season where season_id=1)
  and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
  and not exists(select 1 from public.patio_ranking_exclusions e where e.user_id=r.user_id)
 order by r.worth desc,r.updated_at asc,r.user_id asc limit 50
$$;
revoke all on function public.patio_ranking() from public;
grant execute on function public.patio_ranking() to anon,authenticated;
