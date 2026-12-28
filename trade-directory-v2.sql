create or replace function public.patio_trade_board_v2(p_search text default '')
returns table(id uuid,car_id integer,asking_price numeric,seller_id uuid,seller_name text,company text,ends_at timestamptz)
language sql security definer set search_path='' as $$
 select t.id,t.car_id,t.asking_price,t.seller_id,coalesce(p.player_name,c.company),c.company,t.ends_at
 from public.patio_trades t join public.patio_careers c on c.user_id=t.seller_id
 left join public.patio_player_profiles p on p.linked_user_id=t.seller_id and not p.blocked
 where t.status='open' and t.ends_at>now() and length(coalesce(p_search,''))<=40
  and (coalesce(p_search,'')='' or lower(coalesce(p.player_name,c.company)) like '%'||lower(p_search)||'%' or lower(c.company) like '%'||lower(p_search)||'%')
 order by t.created_at desc limit 100
$$;
revoke all on function public.patio_trade_board_v2(text) from public;
grant execute on function public.patio_trade_board_v2(text) to anon,authenticated;

create or replace function public.patio_trade_decline(p_offer uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 update public.patio_trade_offers o set status='declined'
 where o.id=p_offer and o.status='pending' and exists(select 1 from public.patio_trades t where t.id=o.listing_id and t.seller_id=auth.uid());
 if not found then raise exception 'Proposta indisponível.'; end if;
end $$;
revoke all on function public.patio_trade_decline(uuid) from public,anon;
grant execute on function public.patio_trade_decline(uuid) to authenticated;
