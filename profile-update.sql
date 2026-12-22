-- Execute depois de ranking-update.sql. Não altera contas nem carreiras existentes.
create table if not exists public.patio_player_profiles (
  id uuid primary key default gen_random_uuid(),
  secret_hash bytea not null unique,
  player_name text not null check (char_length(player_name) between 2 and 32),
  company text not null check (char_length(company) between 1 and 32),
  worth numeric not null check (worth between 0 and 1000000000000),
  linked_user_id uuid unique references auth.users(id) on delete set null,
  blocked boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.patio_player_profiles enable row level security;
revoke all on public.patio_player_profiles from public, anon, authenticated;

create or replace function public.patio_profile_save(p_token text, p_name text, p_company text, p_worth numeric)
returns boolean language plpgsql security definer set search_path = '' as $$
declare h bytea;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$'
    or p_name is null or char_length(btrim(p_name)) not between 2 and 32 or p_name ~ '[[:cntrl:]]'
    or p_company is null or char_length(btrim(p_company)) not between 1 and 32 or p_company ~ '[[:cntrl:]]'
    or p_worth is null or not (p_worth between 0 and 1000000000000) then
    raise exception 'Perfil inválido';
  end if;
  h := sha256(convert_to(p_token, 'UTF8'));
  insert into public.patio_player_profiles(secret_hash, player_name, company, worth)
  values (h, btrim(p_name), btrim(p_company), p_worth)
  on conflict (secret_hash) do update set player_name = excluded.player_name,
    company = case when patio_player_profiles.linked_user_id is null then excluded.company else patio_player_profiles.company end,
    worth = case when patio_player_profiles.linked_user_id is null then excluded.worth else patio_player_profiles.worth end,
    updated_at = now()
  where not patio_player_profiles.blocked;
  if not found then raise exception 'Perfil indisponível'; end if;
  return true;
end $$;

create or replace function public.patio_profile_link(p_token text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not exists (select 1 from auth.users u where u.id = uid
    and u.email_confirmed_at is not null and not coalesce(u.is_anonymous, false)) then
    raise exception 'Entre em uma conta confirmada';
  end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'Perfil inválido'; end if;
  update public.patio_player_profiles set linked_user_id = uid, updated_at = now()
  where secret_hash = sha256(convert_to(p_token, 'UTF8')) and not blocked
    and (linked_user_id is null or linked_user_id = uid);
  if not found then raise exception 'Perfil indisponível ou vinculado a outra conta'; end if;
  return true;
end $$;
revoke all on function public.patio_profile_save(text,text,text,numeric) from public;
grant execute on function public.patio_profile_save(text,text,text,numeric) to anon, authenticated;
revoke all on function public.patio_profile_link(text) from public, anon;
grant execute on function public.patio_profile_link(text) to authenticated;

create or replace function public.patio_public_ranking()
returns table(player_name text, company text, worth numeric)
language sql security definer set search_path = '' as $$
  select q.player_name, q.company, q.worth from (
    select coalesce(p.player_name, r.company) as player_name, r.company, r.worth, r.updated_at
    from public.patio_ranking_entries r join auth.users u on u.id = r.user_id
    left join public.patio_player_profiles p on p.linked_user_id = r.user_id and not p.blocked
    where u.email_confirmed_at is not null and not coalesce(u.is_anonymous, false)
      and not exists (select 1 from public.patio_ranking_exclusions x where x.user_id = r.user_id)
    union all
    select p.player_name, p.company, p.worth, p.updated_at
    from public.patio_player_profiles p where p.linked_user_id is null and not p.blocked
  ) q order by q.worth desc, q.updated_at asc limit 50
$$;
revoke all on function public.patio_public_ranking() from public;
grant execute on function public.patio_public_ranking() to anon, authenticated;
