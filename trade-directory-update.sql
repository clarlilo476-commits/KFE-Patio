create or replace function public.patio_trade_board(p_search text default '')
returns table(id uuid,car_id integer,asking_price numeric,seller_name text,company text,ends_at timestamptz)
language sql security definer set search_path='' as $$
 select t.id,t.car_id,t.asking_price,coalesce(p.player_name,c.company),c.company,t.ends_at
 from public.patio_trades t join public.patio_careers c on c.user_id=t.seller_id
 left join public.patio_player_profiles p on p.linked_user_id=t.seller_id and not p.blocked
 where t.status='open' and t.ends_at>now() and length(coalesce(p_search,''))<=40
  and (coalesce(p_search,'')='' or lower(coalesce(p.player_name,c.company)) like '%'||lower(p_search)||'%' or lower(c.company) like '%'||lower(p_search)||'%')
 order by t.created_at desc limit 50
$$;
revoke all on function public.patio_trade_board(text) from public;
grant execute on function public.patio_trade_board(text) to anon,authenticated;

create or replace function public.patio_trade_inbox()
returns table(id uuid,listing_id uuid,buyer_id uuid,car_id integer,amount numeric,payment_kind text,trade_uid text,message text,status text,buyer_name text,company text)
language sql security definer set search_path='' as $$
 select o.id,o.listing_id,o.buyer_id,t.car_id,o.amount,o.payment_kind,o.trade_uid,o.message,o.status,
  coalesce(p.player_name,c.company),c.company
 from public.patio_trade_offers o join public.patio_trades t on t.id=o.listing_id
 join public.patio_careers c on c.user_id=o.buyer_id
 left join public.patio_player_profiles p on p.linked_user_id=o.buyer_id and not p.blocked
 where auth.uid()=t.seller_id and o.status='pending' and t.status='open'
 order by o.created_at desc limit 100
$$;
revoke all on function public.patio_trade_inbox() from public,anon;
grant execute on function public.patio_trade_inbox() to authenticated;
