-- Apply after reviewing policies, retention and the administrator UUID.
-- No credentials or service-role key belong in the browser.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Reuses the token-based public profile table from profile-update.sql.
-- Do not replace it with a table keyed only by user_id: guests also have profiles.

create table if not exists public.patio_player_reviews(
 id uuid primary key default gen_random_uuid(), reviewer_id uuid not null references auth.users(id) on delete cascade,
 target_id uuid not null references auth.users(id) on delete cascade,
 stars smallint not null check(stars between 1 and 5), reason text not null check(char_length(reason)<=280),
 created_at timestamptz not null default now(), unique(reviewer_id,target_id), check(reviewer_id<>target_id)
);
alter table public.patio_player_reviews enable row level security;
revoke all on public.patio_player_reviews from anon,authenticated;
grant select on public.patio_player_reviews to authenticated;
create policy "show public reviews" on public.patio_player_reviews for select to authenticated using(true);

create table if not exists public.patio_chat_messages(
 id bigint generated always as identity primary key,
 conversation_id uuid not null,
 sender_id uuid not null references auth.users(id) on delete cascade,
 recipient_id uuid not null references auth.users(id) on delete cascade,
 body text not null check(char_length(body) between 1 and 500),
 created_at timestamptz not null default now(),
 check(sender_id<>recipient_id)
);
create index if not exists patio_chat_pair_time on public.patio_chat_messages(conversation_id,created_at desc);
alter table public.patio_chat_messages enable row level security;
revoke all on public.patio_chat_messages from anon,authenticated;
grant select on public.patio_chat_messages to authenticated;
create policy "participants read chat" on public.patio_chat_messages for select to authenticated
 using(auth.uid()=sender_id or auth.uid()=recipient_id);

create table if not exists public.patio_reports(
 id uuid primary key default gen_random_uuid(), reporter_id uuid not null references auth.users(id) on delete cascade,
 target_id uuid references auth.users(id) on delete set null,
 category text not null check(category in ('chat','profile','trade','auction','other')),
 details text not null check(char_length(details) between 8 and 1000),
 status text not null default 'open' check(status in ('open','reviewing','closed')),
 created_at timestamptz not null default now(), resolved_at timestamptz
);
alter table public.patio_reports enable row level security;
revoke all on public.patio_reports from public,anon,authenticated;

create table if not exists private.patio_moderators(user_id uuid primary key references auth.users(id) on delete cascade);
alter table private.patio_moderators enable row level security;
-- The connected test career is the user's own KFE Motors account (verified before migration).
insert into private.patio_moderators(user_id)
 select user_id from public.patio_careers where company='KFE Motors'
 on conflict(user_id) do nothing;

create or replace function private.patio_text_ok(v text, lim integer default 500)
returns boolean language plpgsql immutable set search_path='' as $$
declare n text:=translate(lower(coalesce(v,'')),'áàâãäéèêëíìîïóòôõöúùûüç','aaaaaeeeeiiiiooooouuuuc');
begin
 if length(v)=0 or length(v)>lim or v~'[[:cntrl:]]' then return false; end if;
 if v~*'[[:alnum:]._%+-]+[[:space:]]*@[[:space:]]*[[:alnum:].-]+[[:space:]]*\.[[:alpha:]]{2,}'
 or v~*'(https?://|www\.)'
 or v~'(^|[^0-9])([+]?[0-9][ .()-]*){10,13}([^0-9]|$)'
 or v~'(^|[^0-9])[0-9]{5}-?[0-9]{3}([^0-9]|$)'
 or n~*'\m(moro em|sou de|estou em|meu endereco|minha rua|meu bairro)\M'
 or n~*'\m(idiota|imbecil|retardado|otario|vagabundo|desgracado|arrombado|burro|fdp)\M' then return false; end if;
 return true;
end $$;

create or replace function private.patio_guard_public_name()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not private.patio_text_ok(new.player_name,32) or not private.patio_text_ok(new.company,32) then
   raise exception 'Nome não aceito. Remova contato, localização ou ofensas.';
 end if;
 return new;
end $$;
drop trigger if exists patio_profile_name_guard on public.patio_player_profiles;
create trigger patio_profile_name_guard before insert or update of player_name,company on public.patio_player_profiles
 for each row execute function private.patio_guard_public_name();

create or replace function private.patio_guard_career_name()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not private.patio_text_ok(new.company,32) then raise exception 'Nome da concessionária não aceito'; end if;
 return new;
end $$;
drop trigger if exists patio_career_name_guard on public.patio_careers;
create trigger patio_career_name_guard before insert or update of company on public.patio_careers
 for each row execute function private.patio_guard_career_name();

-- Quarantine existing public ranking names that match prohibited patterns.
update public.patio_player_profiles set player_name='Jogador Pátio'
 where not private.patio_text_ok(player_name,32);
update public.patio_player_profiles set company='Minha Concessionária'
 where not private.patio_text_ok(company,32);
create table if not exists public.patio_trades(
 id uuid primary key default gen_random_uuid(), seller_id uuid not null references auth.users(id) on delete cascade,
 buyer_id uuid references auth.users(id) on delete set null,
 car_id integer not null check(car_id>0), asking_price numeric(14,2) not null check(asking_price>0),
 status text not null default 'open' check(status in ('open','reserved','completed','cancelled')),
 created_at timestamptz not null default now(), ends_at timestamptz not null default now()+interval '7 days'
);
alter table public.patio_trades enable row level security;
revoke all on public.patio_trades from public,anon,authenticated;
grant select on public.patio_trades to authenticated;
create policy "view open trade listings" on public.patio_trades for select to authenticated using(status='open' or seller_id=auth.uid() or buyer_id=auth.uid());
alter table public.patio_trades add column if not exists inventory_uid text;
create unique index if not exists patio_trade_active_inventory on public.patio_trades(seller_id,inventory_uid) where status in ('open','reserved');
create table if not exists public.patio_trade_offers(
 id uuid primary key default gen_random_uuid(), listing_id uuid not null references public.patio_trades(id) on delete cascade,
 buyer_id uuid not null references auth.users(id) on delete cascade,
 amount numeric(14,2) not null check(amount>0),
 payment_kind text not null check(payment_kind in ('pix','boleto','installments')),
 trade_car_id integer check(trade_car_id>0), message text not null default '',
 status text not null default 'pending' check(status in ('pending','accepted','declined','withdrawn')),
 created_at timestamptz not null default now(), check(char_length(message)<=500)
);
alter table public.patio_trade_offers enable row level security;
revoke all on public.patio_trade_offers from public,anon,authenticated;
grant select on public.patio_trade_offers to authenticated;
create policy "trade participants read offers" on public.patio_trade_offers for select to authenticated using(
 buyer_id=auth.uid() or exists(select 1 from public.patio_trades t where t.id=listing_id and t.seller_id=auth.uid()));
alter table public.patio_trade_offers add column if not exists trade_uid text;
create table if not exists public.patio_trade_chat(
 id bigint generated always as identity primary key, offer_id uuid not null references public.patio_trade_offers(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade, body text not null check(char_length(body)<=500),
 created_at timestamptz not null default now()
);
alter table public.patio_trade_chat enable row level security;
revoke all on public.patio_trade_chat from public,anon,authenticated;
grant select on public.patio_trade_chat to authenticated;
create policy "trade chat participants read" on public.patio_trade_chat for select to authenticated using(exists(
 select 1 from public.patio_trade_offers o join public.patio_trades t on t.id=o.listing_id
 where o.id=offer_id and (o.buyer_id=auth.uid() or t.seller_id=auth.uid())));
create or replace function public.patio_trade_chat_send(p_offer uuid,p_body text)
returns bigint language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();result bigint;
begin
 if uid is null or not exists(select 1 from public.patio_trade_offers o join public.patio_trades t on t.id=o.listing_id
   where o.id=p_offer and o.status='pending' and (o.buyer_id=uid or t.seller_id=uid)) then raise exception 'Conversa indisponível'; end if;
 if not private.patio_text_ok(p_body,500) then raise exception 'Mensagem não enviada. Remova contatos, localização ou conteúdo ofensivo.'; end if;
 insert into public.patio_trade_chat(offer_id,sender_id,body) values(p_offer,uid,btrim(p_body)) returning id into result;return result;
end $$;
revoke all on function public.patio_trade_chat_send(uuid,text) from public,anon;
grant execute on function public.patio_trade_chat_send(uuid,text) to authenticated;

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
 update public.patio_careers set state=jsonb_set(v_state,'{inventory}',(
   select coalesce(jsonb_agg(case when x->>'uid'=p_uid then jsonb_set(x,'{listed}','false'::jsonb) else x end),'[]'::jsonb)
   from jsonb_array_elements(v_state->'inventory') x),true),revision=revision+1,updated_at=now()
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

create or replace function private.patio_text_ok(v text, lim integer default 500)
returns boolean language plpgsql immutable set search_path='' as $$
declare n text:=translate(lower(coalesce(v,'')),'áàâãäéèêëíìîïóòôõöúùûüç','aaaaaeeeeiiiiooooouuuuc');
begin
 if length(v)=0 or length(v)>lim or v~'[[:cntrl:]]' then return false; end if;
 -- Reject email, web links, likely phone numbers, postal codes and explicit location sharing.
 if v~*'[[:alnum:]._%+-]+[[:space:]]*@[[:space:]]*[[:alnum:].-]+[[:space:]]*\.[[:alpha:]]{2,}'
 or v~*'(https?://|www\.)'
 or v~'(^|[^0-9])([+]?[0-9][ .()-]*){10,13}([^0-9]|$)'
 or v~'(^|[^0-9])[0-9]{5}-?[0-9]{3}([^0-9]|$)'
 or n~*'\m(moro em|sou de|estou em|meu endereco|minha rua|meu bairro)\M' then return false; end if;
 if n~*'\m(idiota|imbecil|retardado|otario|vagabundo|desgracado|arrombado|burro|fdp)\M' then return false; end if;
 return true;
end $$;
create or replace function public.patio_chat_send(p_conversation uuid,p_recipient uuid,p_body text)
returns bigint language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); result bigint;
begin
 if uid is null or p_recipient is null or p_recipient=uid then raise exception 'Conversa inválida'; end if;
 if not private.patio_text_ok(p_body,500) then raise exception 'Mensagem não enviada. Remova contatos, localização ou conteúdo ofensivo.'; end if;
 insert into public.patio_chat_messages(conversation_id,sender_id,recipient_id,body)
 values(p_conversation,uid,p_recipient,btrim(p_body)) returning id into result;
 return result;
end $$;
revoke all on function public.patio_chat_send(uuid,uuid,text) from public,anon;
grant execute on function public.patio_chat_send(uuid,uuid,text) to authenticated;

create or replace function public.patio_report(p_target uuid,p_category text,p_details text)
returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); result uuid;
begin
 if uid is null then raise exception 'Entre na sua conta para denunciar'; end if;
 if p_category not in ('chat','profile','trade','auction','other') or not private.patio_text_ok(p_details,1000) then raise exception 'Revise a categoria e remova contatos ou localização do relato.'; end if;
 insert into public.patio_reports(reporter_id,target_id,category,details) values(uid,p_target,p_category,btrim(p_details)) returning id into result;
 return result;
end $$;
revoke all on function public.patio_report(uuid,text,text) from public,anon;
grant execute on function public.patio_report(uuid,text,text) to authenticated;

create or replace function public.patio_admin_reports()
returns setof public.patio_reports language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from private.patio_moderators where user_id=auth.uid()) then raise exception 'Acesso restrito'; end if;
 return query select * from public.patio_reports order by created_at desc limit 500;
end $$;
revoke all on function public.patio_admin_reports() from public,anon;
grant execute on function public.patio_admin_reports() to authenticated;
