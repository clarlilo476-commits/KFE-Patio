create or replace function public.patio_trade_offer_create(p_listing uuid,p_amount numeric,p_payment text,p_trade_uid text default null,p_message text default '')
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();seller uuid;result uuid;
begin
 if actor is null or p_amount is null or p_amount<=0 or p_amount>100000000 or p_payment not in ('pix','boleto') then raise exception 'A troca online aceita apenas pagamento à vista.'; end if;
 select seller_id into seller from public.patio_trades where id=p_listing and status='open' and ends_at>now() for update;
 if seller is null or seller=actor then raise exception 'Anúncio indisponível.'; end if;
 if p_trade_uid is not null and not exists(select 1 from public.patio_careers c,jsonb_array_elements(c.state->'inventory') i where c.user_id=actor and i->>'uid'=p_trade_uid) then raise exception 'Veículo da troca não está no seu pátio.'; end if;
 if p_message<>'' and not private.patio_text_ok(p_message,500) then raise exception 'Mensagem não enviada. Remova contatos, localização ou conteúdo ofensivo.'; end if;
 insert into public.patio_trade_offers(listing_id,buyer_id,amount,payment_kind,trade_uid,message)
 values(p_listing,actor,p_amount,p_payment,p_trade_uid,btrim(p_message)) returning id into result;
 if length(btrim(p_message))>0 then insert into public.patio_trade_chat(offer_id,sender_id,body) values(result,actor,btrim(p_message)); end if;
 return result;
end $$;
revoke all on function public.patio_trade_offer_create(uuid,numeric,text,text,text) from public,anon;
grant execute on function public.patio_trade_offer_create(uuid,numeric,text,text,text) to authenticated;

create or replace function public.patio_trade_accept(p_offer uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();offer_row record;listing record;seller_state jsonb;buyer_state jsonb;seller_item jsonb;buyer_item jsonb;trade_value numeric:=0;
 seller_inventory jsonb;buyer_inventory jsonb;result_revision integer;buyer_id uuid;
begin
 if actor is null then raise exception 'Entre na conta para concluir.'; end if;
 select * into offer_row from public.patio_trade_offers where id=p_offer for update;
 if offer_row.id is null or offer_row.status<>'pending' or offer_row.payment_kind not in ('pix','boleto') then raise exception 'Proposta indisponível.'; end if;
 select * into listing from public.patio_trades where id=offer_row.listing_id for update;
 if listing.id is null or listing.seller_id<>actor or listing.status<>'open' or listing.ends_at<=now() then raise exception 'Anúncio indisponível.'; end if;
 buyer_id:=offer_row.buyer_id;
 perform 1 from public.patio_careers where user_id in(actor,buyer_id) order by user_id for update;
 select state into seller_state from public.patio_careers where user_id=actor;
 select state into buyer_state from public.patio_careers where user_id=buyer_id;
 if seller_state is null or buyer_state is null then raise exception 'Carreira de um participante indisponível.'; end if;
 select i into seller_item from jsonb_array_elements(seller_state->'inventory') i where i->>'uid'=listing.inventory_uid;
 if seller_item is null then raise exception 'O vendedor não possui mais este veículo.'; end if;
 if offer_row.trade_uid is not null then
  select i into buyer_item from jsonb_array_elements(buyer_state->'inventory') i where i->>'uid'=offer_row.trade_uid;
  if buyer_item is null then raise exception 'O veículo da troca não está disponível.'; end if;
  if exists(select 1 from public.patio_trades t where t.seller_id=buyer_id and t.inventory_uid=offer_row.trade_uid and t.status in ('open','reserved')) then raise exception 'O carro da troca está em outro anúncio online.'; end if;
  trade_value:=coalesce((buyer_item->>'cost')::numeric,0);
 end if;
 if (buyer_state->>'cash')::numeric<offer_row.amount then raise exception 'O comprador não tem saldo para esta proposta.'; end if;
 if jsonb_array_length(buyer_state->'inventory')-(case when buyer_item is null then 0 else 1 end)+1>(buyer_state->>'capacity')::integer then raise exception 'O pátio do comprador está cheio.'; end if;
 if jsonb_array_length(seller_state->'inventory')-1+(case when buyer_item is null then 0 else 1 end)>(seller_state->>'capacity')::integer then raise exception 'O pátio do vendedor está cheio.'; end if;
 select coalesce(jsonb_agg(i),'[]'::jsonb) into seller_inventory from jsonb_array_elements(seller_state->'inventory') i where i->>'uid'<>listing.inventory_uid;
 if buyer_item is not null then seller_inventory:=seller_inventory||jsonb_build_array(jsonb_set(jsonb_set(buyer_item,'{uid}',to_jsonb('player-trade-'||p_offer::text)),'{listed}','false'::jsonb)); end if;
 select coalesce(jsonb_agg(i),'[]'::jsonb) into buyer_inventory from jsonb_array_elements(buyer_state->'inventory') i where buyer_item is null or i->>'uid'<>offer_row.trade_uid;
 buyer_inventory:=buyer_inventory||jsonb_build_array(jsonb_set(jsonb_set(jsonb_set(seller_item,'{uid}',to_jsonb('player-buy-'||p_offer::text)),'{cost}',to_jsonb(offer_row.amount+trade_value)),'{listed}','false'::jsonb));
 seller_state:=jsonb_set(jsonb_set(jsonb_set(jsonb_set(seller_state,'{inventory}',seller_inventory),'{cash}',to_jsonb((seller_state->>'cash')::numeric+offer_row.amount)),'{profit}',to_jsonb((seller_state->>'profit')::numeric+offer_row.amount+trade_value-(seller_item->>'cost')::numeric)),'{sales}',to_jsonb((seller_state->>'sales')::integer+1));
 seller_state:=jsonb_set(seller_state,'{offers}',(select coalesce(jsonb_agg(i),'[]'::jsonb) from jsonb_array_elements(coalesce(seller_state->'offers','[]'::jsonb)) i where i->>'uid'<>listing.inventory_uid));
 buyer_state:=jsonb_set(jsonb_set(buyer_state,'{inventory}',buyer_inventory),'{cash}',to_jsonb((buyer_state->>'cash')::numeric-offer_row.amount));
 if buyer_item is not null then buyer_state:=jsonb_set(buyer_state,'{offers}',(select coalesce(jsonb_agg(i),'[]'::jsonb) from jsonb_array_elements(coalesce(buyer_state->'offers','[]'::jsonb)) i where i->>'uid'<>offer_row.trade_uid)); end if;
 seller_state:=jsonb_set(seller_state,'{logs}',jsonb_build_array(jsonb_build_object('day',(seller_state->>'day')::integer,'text','Venda online entre jogadores','amount',offer_row.amount))||coalesce(seller_state->'logs','[]'::jsonb));
 buyer_state:=jsonb_set(buyer_state,'{logs}',jsonb_build_array(jsonb_build_object('day',(buyer_state->>'day')::integer,'text','Compra online entre jogadores','amount',-offer_row.amount))||coalesce(buyer_state->'logs','[]'::jsonb));
 update public.patio_careers set state=seller_state,revision=revision+1,updated_at=now() where user_id=actor returning revision into result_revision;
 update public.patio_careers set state=buyer_state,revision=revision+1,updated_at=now() where user_id=buyer_id;
 update public.patio_trades set status='completed',buyer_id=offer_row.buyer_id where id=listing.id;
 update public.patio_trade_offers set status=case when id=p_offer then 'accepted' else 'declined' end where listing_id=listing.id and status='pending';
 return jsonb_build_object('state',seller_state,'revision',result_revision);
end $$;
revoke all on function public.patio_trade_accept(uuid) from public,anon;
grant execute on function public.patio_trade_accept(uuid) to authenticated;
