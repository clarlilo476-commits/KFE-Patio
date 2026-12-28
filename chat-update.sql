-- Conversas livres entre contas autenticadas, com filtro repetido no servidor.
create table if not exists public.patio_chat_conversations(
 id uuid primary key default gen_random_uuid(),
 participant_a uuid not null references auth.users(id) on delete cascade,
 participant_b uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(participant_a < participant_b),
 unique(participant_a,participant_b)
);
alter table public.patio_chat_conversations enable row level security;
revoke all on public.patio_chat_conversations from public,anon,authenticated;
grant select on public.patio_chat_conversations to authenticated;
drop policy if exists "conversation participants read" on public.patio_chat_conversations;
create policy "conversation participants read" on public.patio_chat_conversations
 for select to authenticated using(auth.uid() in (participant_a,participant_b));

create or replace function public.patio_chat_directory()
returns table(user_id uuid,player_name text,company text)
language sql security definer set search_path='' as $$
 select p.linked_user_id,p.player_name,p.company
 from public.patio_player_profiles p
 join auth.users u on u.id=p.linked_user_id
 where not p.blocked and u.email_confirmed_at is not null
   and not coalesce(u.is_anonymous,false) and p.linked_user_id<>auth.uid()
 order by lower(p.player_name) limit 200
$$;
revoke all on function public.patio_chat_directory() from public;
grant execute on function public.patio_chat_directory() to authenticated;

create or replace function public.patio_chat_start(p_recipient uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); result uuid; a uuid; b uuid;
begin
 if actor is null or p_recipient is null or actor=p_recipient then raise exception 'Conversa inválida'; end if;
 if not exists(select 1 from auth.users where id=p_recipient and email_confirmed_at is not null and not coalesce(is_anonymous,false)) then raise exception 'Jogador indisponível'; end if;
 a:=least(actor,p_recipient); b:=greatest(actor,p_recipient);
 insert into public.patio_chat_conversations(participant_a,participant_b) values(a,b)
 on conflict(participant_a,participant_b) do update set updated_at=now()
 returning id into result;
 return result;
end $$;
revoke all on function public.patio_chat_start(uuid) from public,anon;
grant execute on function public.patio_chat_start(uuid) to authenticated;

drop policy if exists "participants read chat" on public.patio_chat_messages;
create policy "participants read chat" on public.patio_chat_messages for select to authenticated
 using(exists(select 1 from public.patio_chat_conversations c where c.id=conversation_id and auth.uid() in(c.participant_a,c.participant_b)));

create or replace function public.patio_chat_send(p_conversation uuid,p_recipient uuid,p_body text)
returns bigint language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); result bigint;
begin
 if uid is null or p_recipient is null or p_recipient=uid or not exists(
  select 1 from public.patio_chat_conversations c where c.id=p_conversation
   and uid in(c.participant_a,c.participant_b)
   and p_recipient in(c.participant_a,c.participant_b)) then raise exception 'Conversa inválida'; end if;
 if not private.patio_text_ok(p_body,500) then raise exception 'Mensagem não enviada. Remova contatos, localização ou conteúdo ofensivo.'; end if;
 insert into public.patio_chat_messages(conversation_id,sender_id,recipient_id,body)
 values(p_conversation,uid,p_recipient,btrim(p_body)) returning id into result;
 update public.patio_chat_conversations set updated_at=now() where id=p_conversation;
 return result;
end $$;
revoke all on function public.patio_chat_send(uuid,uuid,text) from public,anon;
grant execute on function public.patio_chat_send(uuid,uuid,text) to authenticated;
