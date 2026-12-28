-- Carteira e garagem competitivas. Nada neste saldo é lido do save JSON.
create table if not exists public.patio_online_wallets (
 user_id uuid primary key references auth.users(id) on delete cascade,
 balance numeric(14,2) not null default 500000 check (balance>=0 and balance<=100000000000),
 created_at timestamptz not null default now()
);
create table if not exists public.patio_online_cars (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 car_id integer not null check (car_id>0),
 acquired_price numeric(14,2) not null check (acquired_price>0),
 source text not null check (source in ('auction','trade')),
 status text not null default 'owned' check (status in ('owned','listed')),
 created_at timestamptz not null default now()
);
create index if not exists patio_online_cars_owner on public.patio_online_cars(owner_id,status);
alter table public.patio_online_wallets enable row level security;
alter table public.patio_online_cars enable row level security;
revoke all on public.patio_online_wallets from public,anon,authenticated;
revoke all on public.patio_online_cars from public,anon,authenticated;

create or replace function public.patio_online_snapshot()
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();v_balance numeric;v_cars jsonb;
begin
 if actor is null then raise exception 'Entre na conta para consultar a garagem online.'; end if;
 insert into public.patio_online_wallets(user_id) values(actor) on conflict(user_id) do nothing;
 select balance into v_balance from public.patio_online_wallets where user_id=actor;
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'car_id',c.car_id,'acquired_price',c.acquired_price,'source',c.source,'status',c.status) order by c.created_at desc),'[]'::jsonb)
 into v_cars from public.patio_online_cars c where c.owner_id=actor;
 return jsonb_build_object('balance',v_balance,'cars',v_cars);
end $$;
revoke all on function public.patio_online_snapshot() from public,anon;
grant execute on function public.patio_online_snapshot() to authenticated;

create or replace function public.patio_auction_refresh()
returns void language plpgsql security definer set search_path='' as $$
declare d date;v_car integer;v_base numeric;v_start timestamptz;v_lot record;v_leader record;
begin
 for d in select x::date from generate_series(current_date,current_date+35,interval '1 day') x loop
  if extract(isodow from d) in (2,4,6) then
   v_car:=(array[17,18,61])[(extract(week from d)::integer%3)+1];
   v_base:=case v_car when 17 then 31000 when 18 then 68000 else 115000 end;
   v_start:=(d::timestamp+time '18:00') at time zone 'UTC';
   insert into public.patio_auction_lots(car_id,opening_bid,bid_increment,starts_at,ends_at,status,event_key,rarity)
   values(v_car,round(v_base*.75,2),500,v_start,v_start+interval '1 hour','open','weekly-'||d::text,'rare')
   on conflict(event_key) do nothing;
  end if;
  if extract(day from d) in (4,11,18,25) then
   v_car:=(array[28,33,34,81])[(extract(day from d)::integer-4)/7+1];
   v_base:=case v_car when 28 then 790000 when 33 then 2500000 when 34 then 2800000 else 4100000 end;
   v_start:=(d::timestamp+time '20:00') at time zone 'UTC';
   insert into public.patio_auction_lots(car_id,opening_bid,bid_increment,starts_at,ends_at,status,event_key,rarity)
   values(v_car,round(v_base*.75,2),5000,v_start,v_start+interval '30 minutes','open','monthly-'||d::text,'mythic')
   on conflict(event_key) do nothing;
  end if;
 end loop;
 for v_lot in select * from public.patio_auction_lots where status='open' and ends_at<=now() order by ends_at limit 30 for update loop
  select b.user_id,b.amount into v_leader from public.patio_auction_bids b where b.lot_id=v_lot.id order by b.amount desc,b.created_at asc limit 1;
  if v_leader.user_id is not null then
   perform 1 from public.patio_online_wallets where user_id=v_leader.user_id for update;
   if (select count(*) from public.patio_online_cars where owner_id=v_leader.user_id)<50 then
    insert into public.patio_online_cars(owner_id,car_id,acquired_price,source)
    values(v_leader.user_id,v_lot.car_id,v_leader.amount,'auction');
   else
    update public.patio_online_wallets set balance=balance+v_leader.amount where user_id=v_leader.user_id;
   end if;
  end if;
  update public.patio_auction_lots set status='closed',winner_id=v_leader.user_id,settled_at=now() where id=v_lot.id;
 end loop;
end $$;
revoke all on function public.patio_auction_refresh() from public;
grant execute on function public.patio_auction_refresh() to anon,authenticated;

create or replace function public.patio_auction_place_bid(p_lot uuid,p_amount numeric)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();v_lot record;v_previous record;v_balance numeric;v_minimum numeric;v_charge numeric;
begin
 if actor is null or p_amount is null or p_amount<=0 or p_amount>100000000 then raise exception 'Entre na conta e informe um lance válido.'; end if;
 select * into v_lot from public.patio_auction_lots where id=p_lot for update;
 if v_lot.id is null or v_lot.status<>'open' or v_lot.starts_at>now() or v_lot.ends_at<=now() then raise exception 'Lote encerrado ou indisponível.'; end if;
 select b.user_id,b.amount into v_previous from public.patio_auction_bids b where b.lot_id=p_lot order by b.amount desc,b.created_at asc limit 1;
 v_minimum:=coalesce(v_previous.amount+v_lot.bid_increment,v_lot.opening_bid);
 if p_amount<v_minimum then raise exception 'O lance mínimo mudou. Atualize os lotes.'; end if;
 insert into public.patio_online_wallets(user_id) values(actor) on conflict(user_id) do nothing;
 perform 1 from public.patio_online_wallets where user_id in (actor,v_previous.user_id) order by user_id for update;
 select balance into v_balance from public.patio_online_wallets where user_id=actor;
 if (select count(*) from public.patio_online_cars where owner_id=actor)>=50 then raise exception 'A garagem online está cheia.'; end if;
 v_charge:=case when v_previous.user_id=actor then p_amount-v_previous.amount else p_amount end;
 if v_balance<v_charge then raise exception 'Saldo online insuficiente para este lance.'; end if;
 update public.patio_online_wallets set balance=balance-v_charge where user_id=actor;
 if v_previous.user_id is not null and v_previous.user_id<>actor then
  update public.patio_online_wallets set balance=balance+v_previous.amount where user_id=v_previous.user_id;
 end if;
 insert into public.patio_auction_bids(lot_id,user_id,amount) values(p_lot,actor,p_amount);
 return public.patio_online_snapshot();
end $$;
revoke all on function public.patio_auction_place_bid(uuid,numeric) from public,anon;
grant execute on function public.patio_auction_place_bid(uuid,numeric) to authenticated;

create or replace function public.patio_trade_list(p_uid text,p_price numeric)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();v_car record;v_listing uuid;
begin
 if actor is null or p_uid is null or p_price is null or p_price<=0 or p_price>100000000 then raise exception 'Anúncio inválido.'; end if;
 select * into v_car from public.patio_online_cars where id=p_uid::uuid for update;
 if v_car.id is null or v_car.owner_id<>actor or v_car.status<>'owned' then raise exception 'Veículo indisponível na garagem online.'; end if;
 update public.patio_online_cars set status='listed' where id=v_car.id;
 insert into public.patio_trades(seller_id,car_id,asking_price,inventory_uid)
 values(actor,v_car.car_id,p_price,p_uid) returning id into v_listing;
 return jsonb_build_object('id',v_listing,'online',public.patio_online_snapshot());
end $$;
revoke all on function public.patio_trade_list(text,numeric) from public,anon;
grant execute on function public.patio_trade_list(text,numeric) to authenticated;

create or replace function public.patio_trade_cancel(p_listing uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();v_listing record;
begin
 select * into v_listing from public.patio_trades where id=p_listing for update;
 if actor is null or v_listing.id is null or v_listing.seller_id<>actor or v_listing.status<>'open' then raise exception 'Anúncio indisponível.'; end if;
 update public.patio_online_cars set status='owned' where id=v_listing.inventory_uid::uuid and owner_id=actor and status='listed';
 update public.patio_trades set status='cancelled' where id=p_listing;
 update public.patio_trade_offers set status='declined' where listing_id=p_listing and status='pending';
 return public.patio_online_snapshot();
end $$;
revoke all on function public.patio_trade_cancel(uuid) from public,anon;
grant execute on function public.patio_trade_cancel(uuid) to authenticated;

create or replace function public.patio_trade_offer_create(p_listing uuid,p_amount numeric,p_payment text,p_trade_uid text default null,p_message text default '')
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();v_seller uuid;v_id uuid;
begin
 if actor is null or p_amount is null or p_amount<=0 or p_amount>100000000 or p_payment not in ('pix','boleto') then raise exception 'A troca online aceita apenas pagamento à vista.'; end if;
 select seller_id into v_seller from public.patio_trades where id=p_listing and status='open' and ends_at>now() for update;
 if v_seller is null or v_seller=actor then raise exception 'Anúncio indisponível.'; end if;
 perform public.patio_online_snapshot();
 if p_trade_uid is not null and not exists(select 1 from public.patio_online_cars where id=p_trade_uid::uuid and owner_id=actor and status='owned') then raise exception 'Veículo da troca indisponível na garagem online.'; end if;
 if not private.patio_text_ok(coalesce(p_message,''),500) then raise exception 'Mensagem não enviada. Remova contatos, localização ou conteúdo ofensivo.'; end if;
 if (select count(*) from public.patio_trade_offers where listing_id=p_listing and buyer_id=actor and status='pending')>=3 then raise exception 'Você já tem três propostas abertas para este carro.'; end if;
 insert into public.patio_trade_offers(listing_id,buyer_id,amount,payment_kind,trade_uid,message)
 values(p_listing,actor,p_amount,p_payment,p_trade_uid,btrim(coalesce(p_message,''))) returning id into v_id;
 if length(btrim(coalesce(p_message,'')))>0 then insert into public.patio_trade_chat(offer_id,sender_id,body) values(v_id,actor,btrim(p_message)); end if;
 return v_id;
end $$;
revoke all on function public.patio_trade_offer_create(uuid,numeric,text,text,text) from public,anon;
grant execute on function public.patio_trade_offer_create(uuid,numeric,text,text,text) to authenticated;

create or replace function public.patio_trade_accept(p_offer uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();v_offer record;v_listing record;v_seller_car record;v_buyer_car record;v_balance numeric;v_has_trade boolean:=false;
begin
 if actor is null then raise exception 'Entre na conta para concluir.'; end if;
 select * into v_offer from public.patio_trade_offers where id=p_offer for update;
 if v_offer.id is null or v_offer.status<>'pending' or v_offer.payment_kind not in ('pix','boleto') then raise exception 'Proposta indisponível.'; end if;
 select * into v_listing from public.patio_trades where id=v_offer.listing_id for update;
 if v_listing.id is null or v_listing.seller_id<>actor or v_listing.status<>'open' or v_listing.ends_at<=now() then raise exception 'Anúncio indisponível.'; end if;
 perform 1 from public.patio_online_wallets where user_id in (actor,v_offer.buyer_id) order by user_id for update;
 select balance into v_balance from public.patio_online_wallets where user_id=v_offer.buyer_id;
 if v_balance is null or v_balance<v_offer.amount then raise exception 'O comprador não tem saldo online para esta proposta.'; end if;
 select * into v_seller_car from public.patio_online_cars where id=v_listing.inventory_uid::uuid for update;
 if v_seller_car.id is null or v_seller_car.owner_id<>actor or v_seller_car.status<>'listed' then raise exception 'Veículo do anúncio indisponível.'; end if;
 if v_offer.trade_uid is not null then
  select * into v_buyer_car from public.patio_online_cars where id=v_offer.trade_uid::uuid for update;
  if v_buyer_car.id is null or v_buyer_car.owner_id<>v_offer.buyer_id or v_buyer_car.status<>'owned' then raise exception 'Carro da troca indisponível.'; end if;
  v_has_trade:=true;
 end if;
 if (select count(*) from public.patio_online_cars where owner_id=v_offer.buyer_id)>=50 and not v_has_trade then raise exception 'A garagem online do comprador está cheia.'; end if;
 update public.patio_online_wallets set balance=balance+v_offer.amount where user_id=actor;
 update public.patio_online_wallets set balance=balance-v_offer.amount where user_id=v_offer.buyer_id;
 update public.patio_online_cars set owner_id=v_offer.buyer_id,status='owned',source='trade',acquired_price=v_offer.amount where id=v_seller_car.id;
 if v_has_trade then update public.patio_online_cars set owner_id=actor,status='owned',source='trade' where id=v_buyer_car.id; end if;
 update public.patio_trades set status='completed',buyer_id=v_offer.buyer_id where id=v_listing.id;
 update public.patio_trade_offers set status=case when id=p_offer then 'accepted' else 'declined' end where listing_id=v_listing.id and status='pending';
 return public.patio_online_snapshot();
end $$;
revoke all on function public.patio_trade_accept(uuid) from public,anon;
grant execute on function public.patio_trade_accept(uuid) to authenticated;
