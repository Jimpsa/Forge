-- Voimo cloud sync: run once in the Supabase SQL editor (Project → SQL Editor → New query → Run).
-- Safe to re-run: every statement is idempotent.
--
-- Model: one row per user holding the whole app state as JSON, with a revision counter so two
-- devices can't silently overwrite each other (the app merges on conflict).
-- Security: Row Level Security, so a signed-in user can only ever see and change their own row.
-- The app only uses the public "anon"/"publishable" key; never put the service_role key in the app.

create table if not exists public.user_state (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb       not null,
  rev        bigint      not null default 1,
  updated_at timestamptz not null default now(),
  constraint user_state_size check (octet_length(data::text) < 5000000)  -- ~5 MB cap (years of normal use; limits abuse)
);

-- Tighten the size cap on projects created with the older 15 MB limit.
alter table public.user_state drop constraint if exists user_state_size;
alter table public.user_state add constraint user_state_size check (octet_length(data::text) < 5000000);

alter table public.user_state enable row level security;

-- Explicit API access, so this works whether or not the project auto-grants access to new tables.
-- Signed-in users only (and Row Level Security below limits them to their own row); anonymous visitors get nothing.
revoke all on table public.user_state from anon, public;
grant select, insert, update on table public.user_state to authenticated;

drop policy if exists "own state: read"   on public.user_state;
drop policy if exists "own state: insert" on public.user_state;
drop policy if exists "own state: update" on public.user_state;
create policy "own state: read"   on public.user_state for select to authenticated using (auth.uid() = user_id);
create policy "own state: insert" on public.user_state for insert to authenticated with check (auth.uid() = user_id);
create policy "own state: update" on public.user_state for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Save with optimistic concurrency: succeeds only if the row is still at p_base_rev
-- (or doesn't exist yet). Returns the new revision; raises 'conflict' otherwise.
create or replace function public.save_state(p_data jsonb, p_base_rev bigint)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare new_rev bigint;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.user_state as s (user_id, data, rev)
  values (auth.uid(), p_data, 1)
  on conflict (user_id) do update
    set data = excluded.data, rev = s.rev + 1, updated_at = now()
    where s.rev = p_base_rev
  returning s.rev into new_rev;
  if new_rev is null then raise exception 'conflict' using errcode = 'P0001'; end if;
  return new_rev;
end $$;

revoke all on function public.save_state(jsonb, bigint) from public, anon;
grant execute on function public.save_state(jsonb, bigint) to authenticated;

-- Let a signed-in user delete their own account (GDPR erasure, Google Play requirement).
-- Deleting the auth user also deletes their user_state row (on delete cascade).
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
