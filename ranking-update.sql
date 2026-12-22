-- Execute depois de supabase-schema.sql no SQL Editor.
-- A primeira execução cria um ranking vazio. Reexecutar preserva a temporada.
create table if not exists public.patio_ranking_entries (
  user_id uuid primary key references auth.users(id) on delete cascade,
  company text not null check (char_length(company) between 1 and 32),
  worth numeric not null check (worth between 0 and 1000000000000),
  updated_at timestamptz not null default now()
);
alter table public.patio_ranking_entries enable row level security;
revoke all on public.patio_ranking_entries from public, anon, authenticated;

-- Lista administrativa para excluir contas automatizadas identificadas.
create table if not exists public.patio_ranking_exclusions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reason text,
  created_at timestamptz not null default now()
);
alter table public.patio_ranking_exclusions enable row level security;
revoke all on public.patio_ranking_exclusions from public, anon, authenticated;

create or replace function public.patio_update_ranking()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() = new.user_id and exists (
    select 1 from auth.users u where u.id = new.user_id
      and u.email_confirmed_at is not null and not coalesce(u.is_anonymous, false)
  ) and not exists (
    select 1 from public.patio_ranking_exclusions x where x.user_id = new.user_id
  ) then
    insert into public.patio_ranking_entries(user_id, company, worth, updated_at)
      values (new.user_id, new.company, new.worth, now())
      on conflict (user_id) do update set company = excluded.company,
        worth = excluded.worth, updated_at = excluded.updated_at;
  end if;
  return new;
end $$;
revoke all on function public.patio_update_ranking() from public, anon, authenticated;
drop trigger if exists patio_ranking_on_save on public.patio_careers;
create trigger patio_ranking_on_save after insert or update on public.patio_careers
  for each row execute function public.patio_update_ranking();

create or replace function public.patio_ranking()
returns table(company text, worth numeric) language sql security definer set search_path = '' as $$
  select r.company, r.worth from public.patio_ranking_entries r
  join auth.users u on u.id = r.user_id
  where u.email_confirmed_at is not null and not coalesce(u.is_anonymous, false)
    and not exists (select 1 from public.patio_ranking_exclusions x where x.user_id = r.user_id)
  order by r.worth desc, r.updated_at asc, r.user_id asc limit 50
$$;
revoke all on function public.patio_ranking() from public;
grant execute on function public.patio_ranking() to anon, authenticated;
