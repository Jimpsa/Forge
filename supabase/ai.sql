-- Voimo AI: daily usage limits for the AI features (run once in the Supabase SQL editor; safe to re-run).
-- Every AI request first "takes" one use here. Limits are per user per day, plus a cap on the whole app
-- per day, so a bug or abuse can never run up a large bill. Also set a monthly spend limit in the
-- Anthropic Console (Settings → Limits) as the hard backstop.

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null,
  kind    text not null,
  count   int  not null default 0,
  primary key (user_id, day, kind)
);
alter table public.ai_usage enable row level security;
-- No direct access from the app: only the function below touches this table.
revoke all on table public.ai_usage from anon, authenticated, public;

create or replace function public.ai_take(p_kind text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  lim int;
  used int;
  total int;
  app_cap constant int := 1000;  -- AI requests per day for the whole app
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  lim := case p_kind when 'chat' then 20 when 'import' then 10 when 'fridge' then 10 when 'meal' then 15 else 0 end;
  if lim = 0 then raise exception 'unknown kind'; end if;

  select coalesce(sum(count), 0) into total from public.ai_usage where day = current_date;
  if total >= app_cap then return json_build_object('ok', false, 'reason', 'busy'); end if;

  insert into public.ai_usage as u (user_id, day, kind, count)
  values (auth.uid(), current_date, p_kind, 1)
  on conflict (user_id, day, kind) do update set count = u.count + 1 where u.count < lim
  returning u.count into used;

  if used is null then return json_build_object('ok', false, 'reason', 'limit', 'limit', lim); end if;
  return json_build_object('ok', true, 'used', used, 'limit', lim);
end $$;

revoke all on function public.ai_take(text) from public, anon;
grant execute on function public.ai_take(text) to authenticated;
