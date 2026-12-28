create or replace function public.patio_chat_find_player(p_nickname text)
returns table(user_id uuid,player_name text,company text)
language sql security definer set search_path='' as $$
 select p.linked_user_id,p.player_name,p.company
 from public.patio_player_profiles p
 join auth.users u on u.id=p.linked_user_id
 where auth.uid() is not null
   and length(btrim(p_nickname)) between 2 and 32
   and not p.blocked and u.email_confirmed_at is not null
   and not coalesce(u.is_anonymous,false)
   and p.linked_user_id<>auth.uid()
   and position(lower(btrim(p_nickname)) in lower(p.player_name))>0
 order by case when lower(p.player_name)=lower(btrim(p_nickname)) then 0 else 1 end,
          length(p.player_name),lower(p.player_name)
 limit 20
$$;
revoke all on function public.patio_chat_find_player(text) from public,anon;
grant execute on function public.patio_chat_find_player(text) to authenticated;
