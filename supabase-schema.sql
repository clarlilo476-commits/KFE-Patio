-- Execute no SQL Editor do projeto Supabase.
create table if not exists public.patio_careers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null,
  revision integer not null default 1,
  company text not null check (char_length(company) between 1 and 32),
  worth numeric not null,
  updated_at timestamptz not null default now()
);
alter table public.patio_careers enable row level security;
revoke all on public.patio_careers from anon, authenticated;
grant select on public.patio_careers to authenticated;
drop policy if exists own_career on public.patio_careers;
create policy own_career on public.patio_careers for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.patio_save(p_state jsonb, p_revision integer, p_company text, p_worth numeric)
returns integer language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); result integer;
begin
  if uid is null then raise exception 'Autenticação necessária'; end if;
  if p_state is null or jsonb_typeof(p_state) <> 'object' or p_state->>'version' is distinct from '1'
     or octet_length(p_state::text) > 2000000 or p_company is null
     or char_length(p_company) not between 1 and 32 or p_worth is null
     or p_worth < 0 or p_worth > 1000000000000 then
    raise exception 'Dados inválidos';
  end if;
  if p_revision = 0 then
    insert into public.patio_careers(user_id,state,company,worth)
    values(uid,p_state,p_company,p_worth) on conflict do nothing returning revision into result;
  else
    update public.patio_careers set state=p_state, company=p_company, worth=p_worth,
      revision=revision+1, updated_at=now()
      where user_id=uid and revision=p_revision returning revision into result;
  end if;
  if result is null then raise exception 'A carreira mudou em outro dispositivo. Entre novamente para carregar a versão atual.'; end if;
  return result;
end $$;
revoke all on function public.patio_save(jsonb,integer,text,numeric) from public, anon;
grant execute on function public.patio_save(jsonb,integer,text,numeric) to authenticated;

create or replace function public.patio_ranking()
returns table(company text, worth numeric) language sql security definer set search_path = '' as $$
  select c.company,c.worth from public.patio_careers c order by c.worth desc, c.updated_at asc limit 50
$$;
revoke all on function public.patio_ranking() from public, anon;
grant execute on function public.patio_ranking() to authenticated;

-- Preparação dos leilões. A administração dos lotes é feita pelo proprietário
-- do projeto. Escritas pelo navegador ficam bloqueadas.
create table if not exists public.patio_auction_lots (
  id uuid primary key default gen_random_uuid(),
  car_id integer not null check (car_id > 0),
  opening_bid numeric(14,2) not null check (opening_bid > 0),
  bid_increment numeric(14,2) not null default 500 check (bid_increment > 0),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  status text not null default 'draft' check (status in ('draft','open','closed','cancelled')),
  check (ends_at > starts_at)
);
alter table public.patio_auction_lots enable row level security;
revoke all on public.patio_auction_lots from anon, authenticated;
grant select on public.patio_auction_lots to anon, authenticated;
drop policy if exists visible_auction_lots on public.patio_auction_lots;
create policy visible_auction_lots on public.patio_auction_lots for select
  to anon, authenticated using (status <> 'draft' and starts_at <= now());

-- Histórico reservado para o futuro serviço de lances validados.
create table if not exists public.patio_auction_bids (
  id uuid primary key default gen_random_uuid(),
  lot_id uuid not null references public.patio_auction_lots(id),
  user_id uuid not null references auth.users(id),
  amount numeric(14,2) not null check (amount > 0),
  created_at timestamptz not null default now()
);
create index if not exists patio_bids_lot_time on public.patio_auction_bids(lot_id, created_at desc);
alter table public.patio_auction_bids enable row level security;
revoke all on public.patio_auction_bids from anon, authenticated;
