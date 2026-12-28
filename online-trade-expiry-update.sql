create or replace function public.patio_trade_refresh()
returns void language plpgsql security definer set search_path='' as $$
declare v_listing record;
begin
 for v_listing in select id,seller_id,inventory_uid from public.patio_trades
  where status='open' and ends_at<=now() order by ends_at limit 100 for update loop
  update public.patio_online_cars set status='owned'
   where id=v_listing.inventory_uid::uuid and owner_id=v_listing.seller_id and status='listed';
  update public.patio_trades set status='cancelled' where id=v_listing.id;
  update public.patio_trade_offers set status='declined' where listing_id=v_listing.id and status='pending';
 end loop;
end $$;
revoke all on function public.patio_trade_refresh() from public;
grant execute on function public.patio_trade_refresh() to anon,authenticated;

create or replace function public.patio_trade_board_v3(p_search text default '')
returns table(id uuid,car_id integer,asking_price numeric,seller_id uuid,seller_name text,company text,ends_at timestamptz)
language plpgsql security definer set search_path='' as $$
begin
 perform public.patio_trade_refresh();
 return query select t.id,t.car_id,t.asking_price,t.seller_id,coalesce(p.player_name,c.company),c.company,t.ends_at
 from public.patio_trades t join public.patio_careers c on c.user_id=t.seller_id
 left join public.patio_player_profiles p on p.linked_user_id=t.seller_id and not p.blocked
 where t.status='open' and t.ends_at>now() and length(coalesce(p_search,''))<=40
  and (coalesce(p_search,'')='' or lower(coalesce(p.player_name,c.company)) like '%'||lower(p_search)||'%' or lower(c.company) like '%'||lower(p_search)||'%')
 order by t.created_at desc limit 100;
end $$;
revoke all on function public.patio_trade_board_v3(text) from public;
grant execute on function public.patio_trade_board_v3(text) to anon,authenticated;
