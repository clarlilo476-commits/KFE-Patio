-- Carreira nova, isolada dos saves de teste. Aplicar antes da interface v2.
create table if not exists public.patio_careers_v2 (
 user_id uuid primary key references auth.users(id) on delete cascade,
 state jsonb not null,
 revision bigint not null default 1 check (revision > 0),
 updated_at timestamptz not null default now()
);
create table if not exists public.patio_career_actions_v2 (
 user_id uuid not null references auth.users(id) on delete cascade,
 action_id uuid not null,
 revision bigint not null,
 state jsonb not null,
 created_at timestamptz not null default now(),
 primary key (user_id,action_id)
);
create index if not exists patio_career_actions_v2_recent on public.patio_career_actions_v2(user_id,created_at desc);
alter table public.patio_careers_v2 enable row level security;
alter table public.patio_career_actions_v2 enable row level security;
revoke all on public.patio_careers_v2 from public,anon,authenticated;
revoke all on public.patio_career_actions_v2 from public,anon,authenticated;

-- These functions are called only by a server-side Edge Function with a
-- secret key. The browser cannot submit arbitrary career JSON.
create or replace function public.patio_career_bootstrap_v2(p_user_id uuid,p_state jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if p_user_id is null or p_state is null or jsonb_typeof(p_state)<>'object'
   or (p_state->>'cash')::numeric <> 500000 or (p_state->>'day')::integer <> 1
   or octet_length(p_state::text)>2000000 then
   raise exception 'Nova carreira inválida';
 end if;
 insert into public.patio_careers_v2(user_id,state) values(p_user_id,p_state)
 on conflict(user_id) do nothing;
 select jsonb_build_object('state',state,'revision',revision) into result
 from public.patio_careers_v2 where user_id=p_user_id;
 return result;
end $$;
revoke all on function public.patio_career_bootstrap_v2(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.patio_career_bootstrap_v2(uuid,jsonb) to service_role;

create or replace function public.patio_career_commit_v2(
 p_user_id uuid,p_revision bigint,p_action_id uuid,p_state jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare old public.patio_careers_v2%rowtype;result jsonb;
begin
 if p_user_id is null or p_revision is null or p_action_id is null or p_state is null
   or jsonb_typeof(p_state)<>'object' or octet_length(p_state::text)>2000000 then
   raise exception 'Ação inválida';
 end if;
 select * into old from public.patio_careers_v2 where user_id=p_user_id for update;
 if not found then raise exception 'Carreira não iniciada'; end if;
 select jsonb_build_object('state',a.state,'revision',a.revision) into result
 from public.patio_career_actions_v2 a where a.user_id=p_user_id and a.action_id=p_action_id;
 if result is not null then return result; end if;
 if old.revision<>p_revision then raise exception 'A carreira mudou. Atualize antes de continuar.'; end if;
 update public.patio_careers_v2 set state=p_state,revision=revision+1,updated_at=now()
 where user_id=p_user_id;
 insert into public.patio_career_actions_v2(user_id,action_id,revision,state)
 values(p_user_id,p_action_id,p_revision+1,p_state);
 return jsonb_build_object('state',p_state,'revision',p_revision+1);
end $$;
revoke all on function public.patio_career_commit_v2(uuid,bigint,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.patio_career_commit_v2(uuid,bigint,uuid,jsonb) to service_role;
