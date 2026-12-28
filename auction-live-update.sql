alter table public.patio_auction_lots add column if not exists event_key text unique;
alter table public.patio_auction_lots add column if not exists rarity text not null default 'standard';
alter table public.patio_auction_lots add column if not exists winner_id uuid references auth.users(id) on delete set null;
alter table public.patio_auction_lots add column if not exists settled_at timestamptz;

create or replace function public.patio_auction_refresh()
returns void language plpgsql security definer set search_path='' as $$
declare d date;car integer;base numeric;start_time timestamptz;lot record;leader record;career record;next_state jsonb;vehicle jsonb;
begin
 for d in select x::date from generate_series(current_date,current_date+35,interval '1 day') x loop
  if extract(isodow from d) in (2,4,6) then
   car:=(array[17,18,61])[(extract(week from d)::integer%3)+1];
   base:=case car when 17 then 31000 when 18 then 68000 else 115000 end;
   start_time:=(d::timestamp+time '18:00') at time zone 'UTC';
   insert into public.patio_auction_lots(car_id,opening_bid,bid_increment,starts_at,ends_at,status,event_key,rarity)
   values(car,round(base*.75,2),500,start_time,start_time+interval '1 hour','open','weekly-'||d::text,'rare')
   on conflict(event_key) do nothing;
  end if;
  if extract(day from d) in (4,11,18,25) then
   car:=(array[28,33,34,81])[(extract(day from d)::integer-4)/7+1];
   base:=case car when 28 then 790000 when 33 then 2500000 when 34 then 2800000 else 4100000 end;
   start_time:=(d::timestamp+time '20:00') at time zone 'UTC';
   insert into public.patio_auction_lots(car_id,opening_bid,bid_increment,starts_at,ends_at,status,event_key,rarity)
   values(car,round(base*.75,2),5000,start_time,start_time+interval '30 minutes','open','monthly-'||d::text,'mythic')
   on conflict(event_key) do nothing;
  end if;
 end loop;
 for lot in select * from public.patio_auction_lots where status='open' and ends_at<=now() order by ends_at limit 30 for update loop
  select b.user_id,b.amount into leader from public.patio_auction_bids b where b.lot_id=lot.id order by b.amount desc,b.created_at asc limit 1;
  if leader.user_id is not null then
   select state,revision into career from public.patio_careers where user_id=leader.user_id for update;
   if career.state is not null then
    if jsonb_array_length(coalesce(career.state->'inventory','[]'::jsonb))+jsonb_array_length(coalesce(career.state->'shipments','[]'::jsonb))<(career.state->>'capacity')::integer then
     vehicle:=jsonb_build_object('uid','auction-'||lot.id::text,'carId',lot.car_id,'cost',leader.amount,'price',round(leader.amount*1.18,2),'condition',84,'km',52000,'documents',true,'listed',false,'acquired',(career.state->>'day')::integer);
     next_state:=jsonb_set(career.state,'{inventory}',coalesce(career.state->'inventory','[]'::jsonb)||jsonb_build_array(vehicle));
     update public.patio_careers set state=next_state,revision=revision+1,updated_at=now() where user_id=leader.user_id;
    else
     next_state:=jsonb_set(career.state,'{cash}',to_jsonb((career.state->>'cash')::numeric+leader.amount));
     update public.patio_careers set state=next_state,revision=revision+1,updated_at=now() where user_id=leader.user_id;
    end if;
   end if;
  end if;
  update public.patio_auction_lots set status='closed',winner_id=leader.user_id,settled_at=now() where id=lot.id;
 end loop;
end $$;
revoke all on function public.patio_auction_refresh() from public;
grant execute on function public.patio_auction_refresh() to anon,authenticated;

create or replace function public.patio_auction_board()
returns table(id uuid,car_id integer,opening_bid numeric,bid_increment numeric,top_bid numeric,ends_at timestamptz,rarity text)
language plpgsql security definer set search_path='' as $$
begin
 perform public.patio_auction_refresh();
 return query select l.id,l.car_id,l.opening_bid,l.bid_increment,
  (select max(b.amount) from public.patio_auction_bids b where b.lot_id=l.id),l.ends_at,l.rarity
 from public.patio_auction_lots l where l.status='open' and l.starts_at<=now() and l.ends_at>now() order by l.ends_at;
end $$;
revoke all on function public.patio_auction_board() from public;
grant execute on function public.patio_auction_board() to anon,authenticated;

create or replace function public.patio_auction_place_bid(p_lot uuid,p_amount numeric)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();lot record;previous record;career record;old_career record;minimum numeric;charge numeric;next_state jsonb;next_revision integer;
begin
 if actor is null or p_amount is null or p_amount<=0 or p_amount>100000000 then raise exception 'Entre na conta e informe um lance válido.'; end if;
 select * into lot from public.patio_auction_lots where id=p_lot for update;
 if lot.id is null or lot.status<>'open' or lot.starts_at>now() or lot.ends_at<=now() then raise exception 'Lote encerrado ou indisponível.'; end if;
 select b.user_id,b.amount into previous from public.patio_auction_bids b where b.lot_id=p_lot order by b.amount desc,b.created_at asc limit 1;
 minimum:=coalesce(previous.amount+lot.bid_increment,lot.opening_bid);
 if p_amount<minimum then raise exception 'O lance mínimo mudou. Atualize os lotes.'; end if;
 select state,revision into career from public.patio_careers where user_id=actor for update;
 if career.state is null then raise exception 'Sincronize sua carreira antes de participar.'; end if;
 if jsonb_array_length(coalesce(career.state->'inventory','[]'::jsonb))+jsonb_array_length(coalesce(career.state->'shipments','[]'::jsonb))>=(career.state->>'capacity')::integer then raise exception 'Libere uma vaga no pátio antes de dar o lance.'; end if;
 charge:=case when previous.user_id=actor then p_amount-previous.amount else p_amount end;
 if (career.state->>'cash')::numeric<charge then raise exception 'Saldo insuficiente para reservar este lance.'; end if;
 next_state:=jsonb_set(career.state,'{cash}',to_jsonb((career.state->>'cash')::numeric-charge));
 update public.patio_careers set state=next_state,revision=revision+1,updated_at=now()
 where user_id=actor returning revision into next_revision;
 if previous.user_id is not null and previous.user_id<>actor then
  select state,revision into old_career from public.patio_careers where user_id=previous.user_id for update;
  if old_career.state is not null then
   update public.patio_careers set state=jsonb_set(old_career.state,'{cash}',to_jsonb((old_career.state->>'cash')::numeric+previous.amount)),revision=revision+1,updated_at=now() where user_id=previous.user_id;
  end if;
 end if;
 insert into public.patio_auction_bids(lot_id,user_id,amount) values(p_lot,actor,p_amount);
 return jsonb_build_object('state',next_state,'revision',next_revision,'amount',p_amount);
end $$;
revoke all on function public.patio_auction_place_bid(uuid,numeric) from public,anon;
grant execute on function public.patio_auction_place_bid(uuid,numeric) to authenticated;
