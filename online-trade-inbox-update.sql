create or replace function public.patio_trade_offer_create(p_listing uuid,p_amount numeric,p_payment text,p_trade_uid text default null,p_message text default '')
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();v_seller uuid;v_id uuid;v_trade_car integer;
begin
 if actor is null or p_amount is null or p_amount<=0 or p_amount>100000000 or p_payment not in ('pix','boleto') then raise exception 'A troca online aceita apenas pagamento à vista.'; end if;
 select seller_id into v_seller from public.patio_trades where id=p_listing and status='open' and ends_at>now() for update;
 if v_seller is null or v_seller=actor then raise exception 'Anúncio indisponível.'; end if;
 perform public.patio_online_snapshot();
 if p_trade_uid is not null then
  select car_id into v_trade_car from public.patio_online_cars where id=p_trade_uid::uuid and owner_id=actor and status='owned';
  if v_trade_car is null then raise exception 'Veículo da troca indisponível na garagem online.'; end if;
 end if;
 if not private.patio_text_ok(coalesce(p_message,''),500) then raise exception 'Mensagem não enviada. Remova contatos, localização ou conteúdo ofensivo.'; end if;
 if (select count(*) from public.patio_trade_offers where listing_id=p_listing and buyer_id=actor and status='pending')>=3 then raise exception 'Você já tem três propostas abertas para este carro.'; end if;
 insert into public.patio_trade_offers(listing_id,buyer_id,amount,payment_kind,trade_uid,trade_car_id,message)
 values(p_listing,actor,p_amount,p_payment,p_trade_uid,v_trade_car,btrim(coalesce(p_message,''))) returning id into v_id;
 if length(btrim(coalesce(p_message,'')))>0 then insert into public.patio_trade_chat(offer_id,sender_id,body) values(v_id,actor,btrim(p_message)); end if;
 return v_id;
end $$;
revoke all on function public.patio_trade_offer_create(uuid,numeric,text,text,text) from public,anon;
grant execute on function public.patio_trade_offer_create(uuid,numeric,text,text,text) to authenticated;

create or replace function public.patio_trade_inbox_v2()
returns table(id uuid,listing_id uuid,buyer_id uuid,car_id integer,amount numeric,payment_kind text,trade_uid text,trade_car_id integer,message text,status text,buyer_name text,company text)
language sql security definer set search_path='' as $$
 select o.id,o.listing_id,o.buyer_id,t.car_id,o.amount,o.payment_kind,o.trade_uid,o.trade_car_id,o.message,o.status,
  coalesce(p.player_name,c.company),c.company
 from public.patio_trade_offers o join public.patio_trades t on t.id=o.listing_id
 join public.patio_careers c on c.user_id=o.buyer_id
 left join public.patio_player_profiles p on p.linked_user_id=o.buyer_id and not p.blocked
 where auth.uid()=t.seller_id and o.status='pending' and t.status='open'
 order by o.created_at desc limit 100
$$;
revoke all on function public.patio_trade_inbox_v2() from public,anon;
grant execute on function public.patio_trade_inbox_v2() to authenticated;
