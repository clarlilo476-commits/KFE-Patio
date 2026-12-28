-- Allow the authorized creator to use auctions and player trades with the main career.
-- Modified careers without the private allowlist entry remain blocked.
create or replace function private.patio_admin_competitive_guard_v1()
returns trigger language plpgsql security definer set search_path='' as $$
declare first_user uuid;second_user uuid;
begin
 if tg_table_name='patio_auction_bids_v2' then
  first_user:=new.user_id;
 elsif tg_table_name='patio_trades_v2' then
  first_user:=new.seller_id;
 elsif tg_table_name='patio_trade_offers_v2' then
  if tg_op='UPDATE' and new.status<>'accepted' then return new; end if;
  first_user:=new.buyer_id;
  select seller_id into second_user from public.patio_trades_v2 where id=new.listing_id;
 end if;
 if exists(select 1 from public.patio_careers_v2 c
           where c.user_id in (first_user,second_user)
             and coalesce((c.state->>'adminModified')::boolean,false)
             and not exists(select 1 from private.patio_admin_accounts a where a.user_id=c.user_id)) then
  raise exception 'Carreira ajustada sem autorização não participa de leilões ou trocas entre jogadores.';
 end if;
 return new;
end $$;
revoke all on function private.patio_admin_competitive_guard_v1() from public,anon,authenticated;
