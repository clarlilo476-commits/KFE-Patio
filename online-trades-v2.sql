-- Trocas da carreira única. Pagamento apenas à vista, com carro opcional.
create table if not exists public.patio_trades_v2 (
 id uuid primary key default gen_random_uuid(),
 seller_id uuid not null references auth.users(id) on delete cascade,
 inventory_uid text not null,
 car_id integer not null check (car_id>0),
 asking_price numeric(14,2) not null check (asking_price>0),
 status text not null default 'open' check (status in ('open','completed','cancelled','expired')),
 ends_at timestamptz not null default now()+interval '7 days',
 created_at timestamptz not null default now()
);
create unique index if not exists patio_trade_v2_active_car on public.patio_trades_v2(seller_id,inventory_uid) where status='open';
create index if not exists patio_trade_v2_open on public.patio_trades_v2(status,ends_at);
create table if not exists public.patio_trade_offers_v2 (
 id uuid primary key default gen_random_uuid(),
 listing_id uuid not null references public.patio_trades_v2(id) on delete cascade,
 buyer_id uuid not null references auth.users(id) on delete cascade,
 amount numeric(14,2) not null check (amount>0),
 payment_kind text not null check (payment_kind in ('pix','boleto')),
 trade_uid text,
 message text not null default '',
 status text not null default 'pending' check (status in ('pending','accepted','declined')),
 created_at timestamptz not null default now()
);
create index if not exists patio_trade_offers_v2_listing on public.patio_trade_offers_v2(listing_id,status);
alter table public.patio_trades_v2 enable row level security;
alter table public.patio_trade_offers_v2 enable row level security;
revoke all on public.patio_trades_v2 from public,anon,authenticated;
revoke all on public.patio_trade_offers_v2 from public,anon,authenticated;

create or replace function public.patio_trade_expire_v2()
returns void language plpgsql security definer set search_path='' as $$
declare v record;v_state jsonb;
begin
 for v in select * from public.patio_trades_v2 where status='open' and ends_at<=now() order by ends_at limit 50 for update loop
  select state into v_state from public.patio_careers_v2 where user_id=v.seller_id for update;
  if v_state is not null then
   v_state:=jsonb_set(v_state,'{inventory}',(
    select coalesce(jsonb_agg(case when x->>'uid'=v.inventory_uid then jsonb_set(jsonb_set(x,'{tradeListed}','false'::jsonb),'{listed}','true'::jsonb) else x end),'[]'::jsonb)
    from jsonb_array_elements(v_state->'inventory') x));
   update public.patio_careers_v2 set state=v_state,revision=revision+1,updated_at=now() where user_id=v.seller_id;
  end if;
  update public.patio_trades_v2 set status='expired' where id=v.id;
  update public.patio_trade_offers_v2 set status='declined' where listing_id=v.id and status='pending';
 end loop;
end $$;
revoke all on function public.patio_trade_expire_v2() from public,anon;
grant execute on function public.patio_trade_expire_v2() to authenticated;

create or replace function public.patio_trade_board_v2_game(p_search text default '')
returns table(id uuid,car_id integer,asking_price numeric,ends_at timestamptz,seller_id uuid,seller_name text,company text)
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Entre na conta.'; end if;
 perform public.patio_trade_expire_v2();
 return query select t.id,t.car_id,t.asking_price,t.ends_at,t.seller_id,
  left(c.state->>'playerName',32),left(c.state->>'company',32)
 from public.patio_trades_v2 t join public.patio_careers_v2 c on c.user_id=t.seller_id
 where t.status='open' and t.ends_at>now() and
  (coalesce(p_search,'')='' or c.state->>'playerName' ilike '%'||left(p_search,40)||'%' or c.state->>'company' ilike '%'||left(p_search,40)||'%')
 order by t.created_at desc limit 100;
end $$;
revoke all on function public.patio_trade_board_v2_game(text) from public,anon;
grant execute on function public.patio_trade_board_v2_game(text) to authenticated;

create or replace function public.patio_trade_own_v2()
returns table(id uuid,car_id integer,asking_price numeric,inventory_uid text)
language sql security definer set search_path='' as $$
 select t.id,t.car_id,t.asking_price,t.inventory_uid from public.patio_trades_v2 t
 where t.seller_id=auth.uid() and t.status='open' and t.ends_at>now() order by t.created_at desc
$$;
revoke all on function public.patio_trade_own_v2() from public,anon;
grant execute on function public.patio_trade_own_v2() to authenticated;

create or replace function public.patio_trade_inbox_v2_game()
returns table(id uuid,listing_id uuid,car_id integer,buyer_id uuid,buyer_name text,company text,amount numeric,trade_car_id integer,message text)
language sql security definer set search_path='' as $$
 select o.id,o.listing_id,t.car_id,o.buyer_id,left(c.state->>'playerName',32),left(c.state->>'company',32),o.amount,
  (select (x->>'carId')::integer from jsonb_array_elements(c.state->'inventory') x where x->>'uid'=o.trade_uid limit 1),o.message
 from public.patio_trade_offers_v2 o join public.patio_trades_v2 t on t.id=o.listing_id
 join public.patio_careers_v2 c on c.user_id=o.buyer_id
 where t.seller_id=auth.uid() and t.status='open' and o.status='pending' order by o.created_at desc
$$;
revoke all on function public.patio_trade_inbox_v2_game() from public,anon;
grant execute on function public.patio_trade_inbox_v2_game() to authenticated;

create or replace function public.patio_trade_list_v2(p_uid text,p_price numeric)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();s jsonb;i jsonb;v_id uuid;v_revision bigint;
begin
 if actor is null or p_uid is null or p_price is null or p_price<1 or p_price>100000000 then raise exception 'Anúncio inválido.'; end if;
 select state into s from public.patio_careers_v2 where user_id=actor for update;
 if s is null or s->>'started'<>'true' then raise exception 'Inicie a carreira.'; end if;
 select x into i from jsonb_array_elements(s->'inventory') x where x->>'uid'=p_uid and coalesce((x->>'tradeListed')::boolean,false)=false;
 if i is null then raise exception 'Veículo indisponível.'; end if;
 s:=jsonb_set(s,'{inventory}',(select jsonb_agg(case when x->>'uid'=p_uid then jsonb_set(jsonb_set(x,'{tradeListed}','true'::jsonb),'{listed}','false'::jsonb) else x end) from jsonb_array_elements(s->'inventory') x));
 s:=jsonb_set(s,'{offers}',(select coalesce(jsonb_agg(x),'[]'::jsonb) from jsonb_array_elements(coalesce(s->'offers','[]'::jsonb)) x where x->>'uid'<>p_uid));
 update public.patio_careers_v2 set state=s,revision=revision+1,updated_at=now() where user_id=actor returning revision into v_revision;
 insert into public.patio_trades_v2(seller_id,inventory_uid,car_id,asking_price) values(actor,p_uid,(i->>'carId')::integer,p_price) returning id into v_id;
 return jsonb_build_object('id',v_id,'state',s,'revision',v_revision);
end $$;
revoke all on function public.patio_trade_list_v2(text,numeric) from public,anon;
grant execute on function public.patio_trade_list_v2(text,numeric) to authenticated;

create or replace function public.patio_trade_cancel_v2(p_listing uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();v record;s jsonb;v_revision bigint;
begin
 select * into v from public.patio_trades_v2 where id=p_listing for update;
 if actor is null or v.id is null or v.seller_id<>actor or v.status<>'open' then raise exception 'Anúncio indisponível.'; end if;
 select state into s from public.patio_careers_v2 where user_id=actor for update;
 s:=jsonb_set(s,'{inventory}',(select coalesce(jsonb_agg(case when x->>'uid'=v.inventory_uid then jsonb_set(jsonb_set(x,'{tradeListed}','false'::jsonb),'{listed}','true'::jsonb) else x end),'[]'::jsonb) from jsonb_array_elements(s->'inventory') x));
 update public.patio_careers_v2 set state=s,revision=revision+1,updated_at=now() where user_id=actor returning revision into v_revision;
 update public.patio_trades_v2 set status='cancelled' where id=v.id;
 update public.patio_trade_offers_v2 set status='declined' where listing_id=v.id and status='pending';
 return jsonb_build_object('state',s,'revision',v_revision);
end $$;
revoke all on function public.patio_trade_cancel_v2(uuid) from public,anon;
grant execute on function public.patio_trade_cancel_v2(uuid) to authenticated;

create or replace function public.patio_trade_offer_v2(p_listing uuid,p_amount numeric,p_payment text,p_trade_uid text default null,p_message text default '')
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();v record;s jsonb;v_id uuid;
begin
 if actor is null or p_amount is null or p_amount<1 or p_amount>100000000 or p_payment not in ('pix','boleto') then raise exception 'Proposta inválida.'; end if;
 select * into v from public.patio_trades_v2 where id=p_listing and status='open' and ends_at>now() for update;
 if v.id is null or v.seller_id=actor then raise exception 'Anúncio indisponível.'; end if;
 select state into s from public.patio_careers_v2 where user_id=actor;
 if s is null or (s->>'cash')::numeric<p_amount then raise exception 'Saldo insuficiente.'; end if;
 if p_trade_uid is not null and not exists(select 1 from jsonb_array_elements(s->'inventory') x where x->>'uid'=p_trade_uid and coalesce((x->>'tradeListed')::boolean,false)=false) then raise exception 'Carro da troca indisponível.'; end if;
 if not private.patio_text_ok(coalesce(p_message,''),500) then raise exception 'Mensagem bloqueada pelo filtro.'; end if;
 insert into public.patio_trade_offers_v2(listing_id,buyer_id,amount,payment_kind,trade_uid,message)
 values(v.id,actor,p_amount,p_payment,p_trade_uid,btrim(coalesce(p_message,''))) returning id into v_id;
 return v_id;
end $$;
revoke all on function public.patio_trade_offer_v2(uuid,numeric,text,text,text) from public,anon;
grant execute on function public.patio_trade_offer_v2(uuid,numeric,text,text,text) to authenticated;

create or replace function public.patio_trade_decline_v2(p_offer uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 update public.patio_trade_offers_v2 o set status='declined'
 from public.patio_trades_v2 t where o.id=p_offer and o.listing_id=t.id and t.seller_id=auth.uid() and o.status='pending';
 if not found then raise exception 'Proposta indisponível.'; end if;
end $$;
revoke all on function public.patio_trade_decline_v2(uuid) from public,anon;
grant execute on function public.patio_trade_decline_v2(uuid) to authenticated;

create or replace function public.patio_trade_accept_v2(p_offer uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare seller uuid:=auth.uid();v_offer record;v_listing record;v_listing_id uuid;s jsonb;b jsonb;s_car jsonb;b_car jsonb;s_inventory jsonb;b_inventory jsonb;s_revision bigint;b_revision bigint;
begin
 if seller is null then raise exception 'Entre na conta.'; end if;
 select listing_id into v_listing_id from public.patio_trade_offers_v2 where id=p_offer;
 if v_listing_id is null then raise exception 'Proposta indisponível.'; end if;
 select * into v_listing from public.patio_trades_v2 where id=v_listing_id for update;
 select * into v_offer from public.patio_trade_offers_v2 where id=p_offer for update;
 if v_offer.id is null or v_offer.status<>'pending' then raise exception 'Proposta indisponível.'; end if;
 if v_listing.seller_id<>seller or v_listing.status<>'open' or v_listing.ends_at<=now() then raise exception 'Anúncio encerrado.'; end if;
 perform 1 from public.patio_careers_v2 where user_id in (seller,v_offer.buyer_id) order by user_id for update;
 select state into s from public.patio_careers_v2 where user_id=seller;
 select state into b from public.patio_careers_v2 where user_id=v_offer.buyer_id;
 select x into s_car from jsonb_array_elements(s->'inventory') x where x->>'uid'=v_listing.inventory_uid and x->>'tradeListed'='true';
 if s_car is null then raise exception 'Carro do anúncio não está mais no pátio.'; end if;
 if v_offer.trade_uid is not null then
  select x into b_car from jsonb_array_elements(b->'inventory') x where x->>'uid'=v_offer.trade_uid and coalesce((x->>'tradeListed')::boolean,false)=false;
  if b_car is null then raise exception 'Carro da troca não está mais disponível.'; end if;
 end if;
 if (b->>'cash')::numeric<v_offer.amount then raise exception 'Comprador sem saldo.'; end if;
 if jsonb_array_length(b->'inventory')+jsonb_array_length(coalesce(b->'shipments','[]'::jsonb))+(case when b_car is null then 1 else 0 end)>(b->>'capacity')::integer then raise exception 'Pátio do comprador cheio.'; end if;
 if b_car is not null and jsonb_array_length(s->'inventory')>(s->>'capacity')::integer then raise exception 'Pátio do vendedor cheio.'; end if;
 s_inventory:=(select coalesce(jsonb_agg(x),'[]'::jsonb) from jsonb_array_elements(s->'inventory') x where x->>'uid'<>v_listing.inventory_uid);
 b_inventory:=(select coalesce(jsonb_agg(x),'[]'::jsonb) from jsonb_array_elements(b->'inventory') x where b_car is null or x->>'uid'<>v_offer.trade_uid);
 b_inventory:=b_inventory||jsonb_build_array(jsonb_set(jsonb_set(jsonb_set(s_car,'{uid}',to_jsonb('trade-'||gen_random_uuid()::text)),'{tradeListed}','false'::jsonb),'{cost}',to_jsonb(v_offer.amount+coalesce((b_car->>'cost')::numeric,0))));
 if b_car is not null then s_inventory:=s_inventory||jsonb_build_array(jsonb_set(jsonb_set(b_car,'{uid}',to_jsonb('trade-'||gen_random_uuid()::text)),'{listed}','false'::jsonb)); end if;
 s:=jsonb_set(s,'{inventory}',s_inventory);
 s:=jsonb_set(s,'{cash}',to_jsonb((s->>'cash')::numeric+v_offer.amount));
 s:=jsonb_set(s,'{profit}',to_jsonb((s->>'profit')::numeric+v_offer.amount+coalesce((b_car->>'cost')::numeric,0)-(s_car->>'cost')::numeric));
 s:=jsonb_set(s,'{sales}',to_jsonb((s->>'sales')::integer+1));
 b:=jsonb_set(b,'{inventory}',b_inventory);
 b:=jsonb_set(b,'{cash}',to_jsonb((b->>'cash')::numeric-v_offer.amount));
 if b_car is not null then b:=jsonb_set(b,'{offers}',(select coalesce(jsonb_agg(x),'[]'::jsonb) from jsonb_array_elements(coalesce(b->'offers','[]'::jsonb)) x where x->>'uid'<>v_offer.trade_uid)); end if;
 s:=jsonb_set(s,'{serverWorth}',to_jsonb(coalesce((s->>'serverWorth')::numeric,0)+v_offer.amount+coalesce((b_car->>'cost')::numeric,0)-(s_car->>'cost')::numeric));
 b:=jsonb_set(b,'{serverWorth}',to_jsonb(coalesce((b->>'serverWorth')::numeric,0)-v_offer.amount+(s_car->>'cost')::numeric-coalesce((b_car->>'cost')::numeric,0)));
 update public.patio_careers_v2 set state=s,revision=revision+1,updated_at=now() where user_id=seller returning revision into s_revision;
 update public.patio_careers_v2 set state=b,revision=revision+1,updated_at=now() where user_id=v_offer.buyer_id returning revision into b_revision;
 update public.patio_trades_v2 set status='completed' where id=v_listing.id;
 update public.patio_trade_offers_v2 set status=case when id=v_offer.id then 'accepted' else 'declined' end where listing_id=v_listing.id and status='pending';
 return jsonb_build_object('state',s,'revision',s_revision);
end $$;
revoke all on function public.patio_trade_accept_v2(uuid) from public,anon;
grant execute on function public.patio_trade_accept_v2(uuid) to authenticated;
