alter table public.patio_trades add column if not exists inventory_uid text;
alter table public.patio_trade_offers add column if not exists trade_uid text;
create unique index if not exists patio_trade_active_inventory on public.patio_trades(seller_id,inventory_uid) where status in ('open','reserved');

create or replace function public.patio_trade_list(p_uid text,p_price numeric)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();v_state jsonb;v_revision integer;v_item jsonb;v_id uuid;next_state jsonb;
begin
 if actor is null or p_uid is null or p_price is null or p_price<=0 or p_price>100000000 then raise exception 'Anúncio inválido'; end if;
 select state,revision into v_state,v_revision from public.patio_careers where user_id=actor for update;
 if v_state is null then raise exception 'Entre na conta e sincronize a carreira'; end if;
 select x into v_item from jsonb_array_elements(v_state->'inventory') x where x->>'uid'=p_uid and coalesce((x->>'listed')::boolean,false);
 if v_item is null then raise exception 'Veículo anunciado ou indisponível'; end if;
 if exists(select 1 from public.patio_trades where seller_id=actor and inventory_uid=p_uid and status in ('open','reserved')) then raise exception 'Veículo já anunciado'; end if;
 update public.patio_careers set state=jsonb_set(jsonb_set(v_state,'{inventory}',(
   select coalesce(jsonb_agg(case when x->>'uid'=p_uid then jsonb_set(x,'{listed}','false'::jsonb) else x end),'[]'::jsonb)
   from jsonb_array_elements(v_state->'inventory') x),true),'{offers}',(
   select coalesce(jsonb_agg(x),'[]'::jsonb) from jsonb_array_elements(coalesce(v_state->'offers','[]'::jsonb)) x
   where x->>'uid'<>p_uid),true),revision=revision+1,updated_at=now()
  where user_id=actor returning state,revision into next_state,v_revision;
 insert into public.patio_trades(seller_id,car_id,asking_price,inventory_uid)
 values(actor,(v_item->>'carId')::integer,p_price,p_uid) returning id into v_id;
 return jsonb_build_object('id',v_id,'revision',v_revision,'state',next_state);
end $$;
revoke all on function public.patio_trade_list(text,numeric) from public,anon;
grant execute on function public.patio_trade_list(text,numeric) to authenticated;

create or replace function public.patio_trade_offer_create(p_listing uuid,p_amount numeric,p_payment text,p_trade_uid text default null,p_message text default '')
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();seller uuid;result uuid;
begin
 if actor is null or p_amount is null or p_amount<=0 or p_amount>100000000 or p_payment not in ('pix','boleto','installments') then raise exception 'Proposta inválida'; end if;
 select seller_id into seller from public.patio_trades where id=p_listing and status='open' for update;
 if seller is null or seller=actor then raise exception 'Anúncio indisponível'; end if;
 if p_trade_uid is not null and not exists(select 1 from public.patio_careers c,jsonb_array_elements(c.state->'inventory') i where c.user_id=actor and i->>'uid'=p_trade_uid and coalesce((i->>'listed')::boolean,false)) then raise exception 'Veículo da troca não está anunciado no seu pátio'; end if;
 if not private.patio_text_ok(p_message,500) then raise exception 'Mensagem não enviada. Remova contatos, localização ou conteúdo ofensivo.'; end if;
 insert into public.patio_trade_offers(listing_id,buyer_id,amount,payment_kind,trade_uid,message)
 values(p_listing,actor,p_amount,p_payment,p_trade_uid,btrim(p_message)) returning id into result;
 if length(btrim(p_message))>0 then insert into public.patio_trade_chat(offer_id,sender_id,body) values(result,actor,btrim(p_message)); end if;
 return result;
end $$;
revoke all on function public.patio_trade_offer_create(uuid,numeric,text,text,text) from public,anon;
grant execute on function public.patio_trade_offer_create(uuid,numeric,text,text,text) to authenticated;

create or replace function public.patio_trade_cancel(p_listing uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();listing record;career record;next_state jsonb;new_revision integer;
begin
 select * into listing from public.patio_trades where id=p_listing for update;
 if actor is null or listing.id is null or listing.seller_id<>actor or listing.status<>'open' then raise exception 'Anúncio indisponível.'; end if;
 select state,revision into career from public.patio_careers where user_id=actor for update;
 if career.state is null then raise exception 'Carreira indisponível.'; end if;
 next_state:=jsonb_set(career.state,'{inventory}',(
  select coalesce(jsonb_agg(case when i->>'uid'=listing.inventory_uid then jsonb_set(i,'{listed}','true'::jsonb) else i end),'[]'::jsonb)
  from jsonb_array_elements(career.state->'inventory') i));
 update public.patio_careers set state=next_state,revision=revision+1,updated_at=now() where user_id=actor returning revision into new_revision;
 update public.patio_trades set status='cancelled' where id=p_listing;
 update public.patio_trade_offers set status='declined' where listing_id=p_listing and status='pending';
 return jsonb_build_object('state',next_state,'revision',new_revision);
end $$;
revoke all on function public.patio_trade_cancel(uuid) from public,anon;
grant execute on function public.patio_trade_cancel(uuid) to authenticated;

