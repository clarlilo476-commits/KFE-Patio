-- Modo de administração da carreira principal.
-- A concessão de acesso é feita apenas no banco; este arquivo não contém e-mails ou IDs.
create table if not exists private.patio_admin_accounts (
 user_id uuid primary key references auth.users(id) on delete cascade,
 granted_at timestamptz not null default now()
);
alter table private.patio_admin_accounts enable row level security;
revoke all on private.patio_admin_accounts from public,anon,authenticated;

create table if not exists private.patio_admin_adjustments (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 changed_at timestamptz not null default now(),
 before_values jsonb not null,
 after_values jsonb not null
);
create index if not exists patio_admin_adjustments_user_time on private.patio_admin_adjustments(user_id,changed_at desc);
alter table private.patio_admin_adjustments enable row level security;
revoke all on private.patio_admin_adjustments from public,anon,authenticated;

create or replace function public.patio_admin_access_v1(p_user_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.patio_admin_accounts a where a.user_id=p_user_id)
$$;
revoke all on function public.patio_admin_access_v1(uuid) from public,anon,authenticated;
grant execute on function public.patio_admin_access_v1(uuid) to service_role;

create or replace function private.patio_admin_career_guard_v1()
returns trigger language plpgsql security definer set search_path='' as $$
declare was_admin boolean:=coalesce((old.state->>'adminModified')::boolean,false);
 now_admin boolean:=coalesce((new.state->>'adminModified')::boolean,false);
 old_count integer:=coalesce((old.state->>'adminAdjustmentCount')::integer,0);
 new_count integer:=coalesce((new.state->>'adminAdjustmentCount')::integer,0);
begin
 if was_admin and not now_admin then raise exception 'Uma carreira ajustada não pode voltar ao ranking automaticamente.'; end if;
 if new_count<old_count or new_count>old_count+1 or (new_count>old_count and not now_admin) then
  raise exception 'Histórico de administração inválido.';
 end if;
 if now_admin and not exists(select 1 from private.patio_admin_accounts where user_id=new.user_id) then
  raise exception 'Administrador não autorizado.';
 end if;
 if not was_admin and now_admin then
  if coalesce((old.state->>'auctionHold')::numeric,0)>0 then
   raise exception 'Aguarde a liberação dos lances reservados antes do ajuste.';
  end if;
  if exists(select 1 from public.patio_trades_v2 where seller_id=new.user_id and status='open')
    or exists(select 1 from public.patio_trade_offers_v2 where buyer_id=new.user_id and status='pending') then
   raise exception 'Encerre seus anúncios e propostas entre jogadores antes do ajuste.';
  end if;
 end if;
 if new_count=old_count+1 then
  insert into private.patio_admin_adjustments(user_id,before_values,after_values)
  values(new.user_id,
    jsonb_build_object('cash',old.state->'cash','profit',old.state->'profit','reputation',old.state->'reputation','sales',old.state->'sales'),
    jsonb_build_object('cash',new.state->'cash','profit',new.state->'profit','reputation',new.state->'reputation','sales',new.state->'sales'));
 end if;
 return new;
end $$;
revoke all on function private.patio_admin_career_guard_v1() from public,anon,authenticated;
drop trigger if exists patio_admin_career_guard_v1 on public.patio_careers_v2;
create trigger patio_admin_career_guard_v1 before update of state on public.patio_careers_v2
for each row execute function private.patio_admin_career_guard_v1();

create or replace function private.patio_admin_competitive_guard_v1()
returns trigger language plpgsql security definer set search_path='' as $$
declare first_user uuid;second_user uuid;
begin
 if tg_table_name='patio_auction_bids_v2' then
  first_user:=new.user_id;
 elsif tg_table_name='patio_trades_v2' then
  first_user:=new.seller_id;
 elsif tg_table_name='patio_trade_offers_v2' then
  if tg_op='UPDATE' and new.status<>'accepted' then return new; end if;
  first_user:=new.buyer_id;
  select seller_id into second_user from public.patio_trades_v2 where id=new.listing_id;
 end if;
 if exists(select 1 from public.patio_careers_v2 c
           where c.user_id in (first_user,second_user)
             and coalesce((c.state->>'adminModified')::boolean,false)
             and not exists(select 1 from private.patio_admin_accounts a where a.user_id=c.user_id)) then
  raise exception 'Carreira ajustada pelo administrador não participa de leilões ou trocas entre jogadores.';
 end if;
 return new;
end $$;
revoke all on function private.patio_admin_competitive_guard_v1() from public,anon,authenticated;
drop trigger if exists patio_admin_auction_guard_v1 on public.patio_auction_bids_v2;
create trigger patio_admin_auction_guard_v1 before insert on public.patio_auction_bids_v2
for each row execute function private.patio_admin_competitive_guard_v1();
drop trigger if exists patio_admin_trade_list_guard_v1 on public.patio_trades_v2;
create trigger patio_admin_trade_list_guard_v1 before insert on public.patio_trades_v2
for each row execute function private.patio_admin_competitive_guard_v1();
drop trigger if exists patio_admin_trade_offer_guard_v1 on public.patio_trade_offers_v2;
create trigger patio_admin_trade_offer_guard_v1 before insert or update of status on public.patio_trade_offers_v2
for each row execute function private.patio_admin_competitive_guard_v1();

create or replace function public.patio_career_leaderboard_v2(p_metric text default 'worth')
returns table(dealer_id uuid,player_name text,company text,metric_value numeric)
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Entre na conta para consultar o ranking.'; end if;
 if p_metric not in ('worth','profit','reputation') then raise exception 'Métrica inválida.'; end if;
 return query
 select c.user_id,left(c.state->>'playerName',32),left(c.state->>'company',32),
   case p_metric
    when 'profit' then (c.state->>'profit')::numeric
    when 'reputation' then (c.state->>'reputation')::numeric
    else (c.state->>'serverWorth')::numeric
   end
 from public.patio_careers_v2 c
 where c.state->>'started'='true' and c.state ? 'playerName'
   and (not coalesce((c.state->>'adminModified')::boolean,false)
     or exists(select 1 from private.patio_admin_accounts a where a.user_id=c.user_id))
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
   and (not coalesce((c.state->>'adminModified')::boolean,false)
     or exists(select 1 from private.patio_admin_accounts a where a.user_id=c.user_id))
$$;
revoke all on function public.patio_career_dealer_v2(uuid) from public,anon;
grant execute on function public.patio_career_dealer_v2(uuid) to authenticated;
