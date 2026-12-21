-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.
create table if not exists public.planner_records (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  id         text        not null check (length(id) <= 200),
  kind       text        not null,
  data       jsonb       not null default '{}'::jsonb,
  updated_at bigint      not null,               -- when it was edited (device clock, ms)
  deleted    boolean     not null default false, -- kept so that other devices learn of the deletion
  synced_at  timestamptz not null default now(), -- when the server stored it
  primary key (user_id, id)
);

create index if not exists planner_records_sync_idx
  on public.planner_records (user_id, synced_at, id);

-- The newest edit wins, whichever device reaches the server last.
create or replace function public.planner_records_before_write()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.synced_at := clock_timestamp();
  return new;
end $$;

drop trigger if exists planner_records_before_write on public.planner_records;
create trigger planner_records_before_write
  before insert or update on public.planner_records
  for each row execute function public.planner_records_before_write();

-- Each person can only see and change their own records.
alter table public.planner_records enable row level security;
revoke all on public.planner_records from anon;
grant select, insert, update on public.planner_records to authenticated;

drop policy if exists "read own records" on public.planner_records;
create policy "read own records" on public.planner_records
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "add own records" on public.planner_records;
create policy "add own records" on public.planner_records
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "change own records" on public.planner_records;
create policy "change own records" on public.planner_records
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
