-- Leilões da carreira única. Tabelas isoladas do sistema antigo.
create table if not exists public.patio_auction_lots_v2 (
 id uuid primary key default gen_random_uuid(),
 car_id integer not null check (car_id>0),
 opening_bid numeric(14,2) not null check (opening_bid>0),
 bid_increment numeric(14,2) not null check (bid_increment>0),
 starts_at timestamptz not null,
 ends_at timestamptz not null,
 status text not null default 'open' check (status in ('open','closed','cancelled')),
 event_key text not null unique,
 rarity text not null check (rarity in ('rare','mythic')),
 winner_id uuid references auth.users(id) on delete set null,
 settled_at timestamptz,
 check (ends_at>starts_at)
);
create table if not exists public.patio_auction_bids_v2 (
 id uuid primary key default gen_random_uuid(),
 lot_id uuid not null references public.patio_auction_lots_v2(id),
 user_id uuid not null references auth.users(id) on delete cascade,
 amount numeric(14,2) not null check (amount>0),
 created_at timestamptz not null default now()
);
create index if not exists patio_bids_v2_top on public.patio_auction_bids_v2(lot_id,amount desc,created_at);
alter table public.patio_auction_lots_v2 enable row level security;
alter table public.patio_auction_bids_v2 enable row level security;
revoke all on public.patio_auction_lots_v2 from public,anon,authenticated;
revoke all on public.patio_auction_bids_v2 from public,anon,authenticated;

create or replace function public.patio_auction_refresh_v2()
returns void language plpgsql security definer set search_path='' as $$
declare d date;v_car integer;v_base numeric;v_start timestamptz;v_lot record;v_leader record;v_state jsonb;v_hold numeric;v_car_data jsonb;
begin
 for d in select x::date from generate_series(current_date,current_date+35,interval '1 day') x loop
  if extract(isodow from d) in (2,4,6) then
   v_car:=(array[17,18,61])[(extract(week from d)::integer%3)+1];
   v_base:=case v_car when 17 then 31000 when 18 then 68000 else 115000 end;
   v_start:=(d::timestamp+time '18:00') at time zone 'UTC';
   insert into public.patio_auction_lots_v2(car_id,opening_bid,bid_increment,starts_at,ends_at,event_key,rarity)
   values(v_car,round(v_base*.75,2),500,v_start,v_start+interval '1 hour','weekly-'||d::text,'rare')
   on conflict(event_key) do nothing;
  end if;
  if extract(day from d) in (4,11,18,25) then
   v_car:=(array[28,33,34,81])[(extract(day from d)::integer-4)/7+1];
   v_base:=case v_car when 28 then 790000 when 33 then 2500000 when 34 then 2800000 else 4100000 end;
   v_start:=(d::timestamp+time '20:00') at time zone 'UTC';
   insert into public.patio_auction_lots_v2(car_id,opening_bid,bid_increment,starts_at,ends_at,event_key,rarity)
   values(v_car,round(v_base*.75,2),5000,v_start,v_start+interval '30 minutes','monthly-'||d::text,'mythic')
   on conflict(event_key) do nothing;
  end if;
 end loop;
 for v_lot in select * from public.patio_auction_lots_v2 where status='open' and ends_at<=now() order by ends_at limit 30 for update loop
  select b.user_id,b.amount into v_leader from public.patio_auction_bids_v2 b
   where b.lot_id=v_lot.id order by b.amount desc,b.created_at asc limit 1;
  if v_leader.user_id is not null then
   select state into v_state from public.patio_careers_v2 where user_id=v_leader.user_id for update;
   if v_state is not null then
    v_hold:=coalesce((v_state->>'auctionHold')::numeric,0);
    if v_hold<v_leader.amount then raise exception 'Reserva de leilão inconsistente'; end if;
    v_state:=jsonb_set(v_state,'{auctionHold}',to_jsonb(v_hold-v_leader.amount));
    if jsonb_array_length(coalesce(v_state->'inventory','[]'::jsonb))+jsonb_array_length(coalesce(v_state->'shipments','[]'::jsonb))<(v_state->>'capacity')::integer then
     v_car_data:=jsonb_build_object('uid','auction-'||v_lot.id::text,'carId',v_lot.car_id,'cost',v_leader.amount,'price',round(v_leader.amount*1.18,2),'condition',84,'km',52000,'documents',true,'problem',false,'listed',false,'acquired',(v_state->>'day')::integer);
     v_state:=jsonb_set(v_state,'{inventory}',coalesce(v_state->'inventory','[]'::jsonb)||jsonb_build_array(v_car_data));
    else
     v_state:=jsonb_set(v_state,'{cash}',to_jsonb((v_state->>'cash')::numeric+v_leader.amount));
    end if;
    update public.patio_careers_v2 set state=v_state,revision=revision+1,updated_at=now() where user_id=v_leader.user_id;
   end if;
  end if;
  update public.patio_auction_lots_v2 set status='closed',winner_id=v_leader.user_id,settled_at=now() where id=v_lot.id;
 end loop;
end $$;
revoke all on function public.patio_auction_refresh_v2() from public,anon;
grant execute on function public.patio_auction_refresh_v2() to authenticated;

create or replace function public.patio_auction_board_v2()
returns table(id uuid,car_id integer,opening_bid numeric,bid_increment numeric,top_bid numeric,ends_at timestamptz,rarity text)
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Entre na conta.'; end if;
 perform public.patio_auction_refresh_v2();
 return query select l.id,l.car_id,l.opening_bid,l.bid_increment,
  (select max(b.amount) from public.patio_auction_bids_v2 b where b.lot_id=l.id),l.ends_at,l.rarity
 from public.patio_auction_lots_v2 l where l.status='open' and l.starts_at<=now() and l.ends_at>now() order by l.ends_at;
end $$;
revoke all on function public.patio_auction_board_v2() from public,anon;
grant execute on function public.patio_auction_board_v2() to authenticated;

create or replace function public.patio_auction_place_bid_v2(p_lot uuid,p_amount numeric)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();v_lot record;v_previous record;v_state jsonb;v_prior jsonb;v_min numeric;v_charge numeric;v_revision bigint;
begin
 if actor is null or p_amount is null or p_amount<=0 or p_amount>100000000 then raise exception 'Entre na conta e informe um lance válido.'; end if;
 select * into v_lot from public.patio_auction_lots_v2 where id=p_lot for update;
 if v_lot.id is null or v_lot.status<>'open' or v_lot.starts_at>now() or v_lot.ends_at<=now() then raise exception 'Lote encerrado.'; end if;
 select b.user_id,b.amount into v_previous from public.patio_auction_bids_v2 b where b.lot_id=p_lot order by b.amount desc,b.created_at asc limit 1;
 v_min:=coalesce(v_previous.amount+v_lot.bid_increment,v_lot.opening_bid);
 if p_amount<v_min or (p_amount-v_lot.opening_bid)%v_lot.bid_increment<>0 then raise exception 'Lance mínimo ou incremento inválido.'; end if;
 perform 1 from public.patio_careers_v2 where user_id in (actor,v_previous.user_id) order by user_id for update;
 select state into v_state from public.patio_careers_v2 where user_id=actor;
 if v_state is null or v_state->>'started'<>'true' then raise exception 'Inicie sua concessionária antes de participar.'; end if;
 if jsonb_array_length(coalesce(v_state->'inventory','[]'::jsonb))+jsonb_array_length(coalesce(v_state->'shipments','[]'::jsonb))>=(v_state->>'capacity')::integer then raise exception 'Libere uma vaga no pátio.'; end if;
 v_charge:=case when v_previous.user_id=actor then p_amount-v_previous.amount else p_amount end;
 if (v_state->>'cash')::numeric<v_charge then raise exception 'Saldo insuficiente.'; end if;
 v_state:=jsonb_set(v_state,'{cash}',to_jsonb((v_state->>'cash')::numeric-v_charge));
 v_state:=jsonb_set(v_state,'{auctionHold}',to_jsonb(coalesce((v_state->>'auctionHold')::numeric,0)+v_charge));
 update public.patio_careers_v2 set state=v_state,revision=revision+1,updated_at=now() where user_id=actor returning revision into v_revision;
 if v_previous.user_id is not null and v_previous.user_id<>actor then
  select state into v_prior from public.patio_careers_v2 where user_id=v_previous.user_id;
  v_prior:=jsonb_set(v_prior,'{cash}',to_jsonb((v_prior->>'cash')::numeric+v_previous.amount));
  v_prior:=jsonb_set(v_prior,'{auctionHold}',to_jsonb(coalesce((v_prior->>'auctionHold')::numeric,0)-v_previous.amount));
  update public.patio_careers_v2 set state=v_prior,revision=revision+1,updated_at=now() where user_id=v_previous.user_id;
 end if;
 insert into public.patio_auction_bids_v2(lot_id,user_id,amount) values(p_lot,actor,p_amount);
 return jsonb_build_object('state',v_state,'revision',v_revision);
end $$;
revoke all on function public.patio_auction_place_bid_v2(uuid,numeric) from public,anon;
grant execute on function public.patio_auction_place_bid_v2(uuid,numeric) to authenticated;
