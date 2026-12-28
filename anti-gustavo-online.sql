-- Anti-Gustavo uptade: a compra de alto valor segue as mesmas regras em
-- compras normais, importações, trocas entre jogadores e leilões.
-- Execute depois de online-career-v2.sql, online-trades-v2.sql e online-auctions-v2.sql.
create or replace function public.patio_purchase_gate_v3(
 p_state jsonb,p_car integer,p_price numeric,p_source text default null
) returns text language plpgsql immutable set search_path='' as $$
declare v_rep numeric:=coalesce((p_state->>'reputation')::numeric,65);
 v_sales integer:=coalesce((p_state->>'sales')::integer,0);
 v_profit numeric:=greatest(0,coalesce((p_state->>'profit')::numeric,0));
 v_worth numeric:=coalesce((p_state->>'serverWorth')::numeric,0);
 v_sport boolean:=p_car=any(array[26,27,28,29,30,31,32,33,34,35,36,77,78,79,80,81,82,83,107,108,109,110,111,112,113,114,115,116,251,252,253,254,255,256,257,258,259,260,261,262,263,264,265,266,267,268,269,270,271,272,273,274,275]);
begin
 if p_price is null or p_price<=0 then return 'Preço inválido.'; end if;
 if p_car=any(array[61,86,97,98,99,103,104,105,243,248]) and (v_rep<80 or v_sales<6) then
  return 'Clássico raro: exige reputação 80 e 6 vendas.';
 end if;
 if p_car=any(array[33,80]) and (v_rep<95 or v_sales<20) then
  return 'Ferrari: exige reputação 95 e 20 vendas.';
 elsif p_car=any(array[32,33,34,35,79,80,81,107,108,110,111,113,115,116]) and (v_rep<90 or v_sales<12) then
  return 'Superesportivo: exige reputação 90 e 12 vendas.';
 end if;
 if p_car=any(array[32,33,34,35,79,80,81,107,108,110,111,113,115,116])
   and (coalesce((p_state->'facility'->>'expansions')::integer,0)<3
    or coalesce((p_state->'facility'->>'workshop')::boolean,false)=false) then
  return 'Superesportivo: exige 3 ampliações e oficina própria.';
 end if;
 if v_sport and p_source='sport' and (v_rep<70 or v_sales<3) then
  return 'Loja de esportivos: exige reputação 70 e 3 vendas.';
 end if;
 if v_sport and (p_price>v_worth or p_price>2.5*v_profit) then
  return 'Capacidade financeira insuficiente para comprar este esportivo.';
 end if;
 return null;
end $$;
revoke all on function public.patio_purchase_gate_v3(jsonb,integer,numeric,text) from public,anon,authenticated;

create or replace function public.patio_career_purchase_guard_v3()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_item jsonb;v_old_uids text[];v_reason text;v_loans numeric;
begin
 select coalesce(array_agg(owned.uid),array[]::text[]) into v_old_uids
 from (select x->>'uid' as uid from jsonb_array_elements(coalesce(old.state->'inventory','[]'::jsonb)) x
       union all select x->'item'->>'uid' as uid from jsonb_array_elements(coalesce(old.state->'shipments','[]'::jsonb)) x) owned;
 for v_item in
  select x from jsonb_array_elements(coalesce(new.state->'inventory','[]'::jsonb)) x
  union all
  select x->'item' from jsonb_array_elements(coalesce(new.state->'shipments','[]'::jsonb)) x
 loop
  if v_item->>'uid'=any(v_old_uids) then continue; end if;
  -- A elegibilidade do leilão já foi conferida no lance, quando o saldo foi reservado.
  if v_item->>'uid' like 'auction-%' then continue; end if;
  v_reason:=public.patio_purchase_gate_v3(old.state,(v_item->>'carId')::integer,
    (v_item->>'cost')::numeric,
    case when v_item->>'uid' like 'trade-%' then 'player'
         when v_item->>'uid' like 'auction-%' then 'auction'
         else coalesce(v_item->>'supplier','sport') end);
  if v_reason is not null then raise exception '%',v_reason; end if;
  select coalesce(sum((x->>'remaining')::numeric),0) into v_loans
  from jsonb_array_elements(coalesce(new.state->'loans','[]'::jsonb)) x;
  if exists(select 1 from jsonb_array_elements(coalesce(new.state->'loans','[]'::jsonb)) x
            where x->>'id'=v_item->>'uid')
    and v_loans>coalesce((old.state->>'serverWorth')::numeric,0)*.35 then
    raise exception 'Financiamento acima de 35%% do patrimônio.';
  end if;
 end loop;
 return new;
end $$;
revoke all on function public.patio_career_purchase_guard_v3() from public,anon,authenticated;
drop trigger if exists patio_career_purchase_guard_v3 on public.patio_careers_v2;
create trigger patio_career_purchase_guard_v3 before update of state on public.patio_careers_v2
for each row execute function public.patio_career_purchase_guard_v3();

create or replace function public.patio_auction_bid_guard_v3()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_state jsonb;v_car integer;v_reason text;
begin
 select state into v_state from public.patio_careers_v2 where user_id=new.user_id;
 select car_id into v_car from public.patio_auction_lots_v2 where id=new.lot_id;
 v_reason:=public.patio_purchase_gate_v3(v_state,v_car,new.amount,'auction');
 if v_reason is not null then raise exception '%',v_reason; end if;
 return new;
end $$;
revoke all on function public.patio_auction_bid_guard_v3() from public,anon,authenticated;
drop trigger if exists patio_auction_bid_guard_v3 on public.patio_auction_bids_v2;
create trigger patio_auction_bid_guard_v3 before insert on public.patio_auction_bids_v2
for each row execute function public.patio_auction_bid_guard_v3();
