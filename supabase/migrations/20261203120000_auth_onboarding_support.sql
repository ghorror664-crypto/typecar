-- TypeRace auth/onboarding support.
-- Safe to re-run. Does not delete users, truncate tables, disable RLS, or
-- recreate the already-deployed username_available RPC.
begin;

do $$
begin
  if to_regclass('public.profiles') is null then
    raise exception 'Expected table public.profiles was not found; no changes were applied.';
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'id'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'username'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'display_name'
  ) then
    raise exception 'Expected profiles columns id, username, display_name were not found; no changes were applied.';
  end if;
  if exists (
    select 1 from public.profiles
    where username is not null
    group by lower(btrim(username))
    having count(*) > 1
  ) then
    raise exception 'Duplicate usernames found after normalization. Resolve them before applying this migration.';
  end if;
end
$$;

-- The app's game-data sync uses this column; it is absent on the live project.
alter table public.profiles
  add column if not exists game_data jsonb not null default '{}'::jsonb;

alter table public.profiles enable row level security;

revoke all on table public.profiles from public, anon;
grant select, insert, update on table public.profiles to authenticated;

drop policy if exists typerace_profiles_select_own on public.profiles;
create policy typerace_profiles_select_own
  on public.profiles as permissive for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists typerace_profiles_insert_own on public.profiles;
create policy typerace_profiles_insert_own
  on public.profiles as permissive for insert to authenticated
  with check (id = (select auth.uid()));

drop policy if exists typerace_profiles_update_own on public.profiles;
create policy typerace_profiles_update_own
  on public.profiles as permissive for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Restrictive fences guarantee that no other policy can widen row access.
drop policy if exists typerace_profiles_select_owner_fence on public.profiles;
create policy typerace_profiles_select_owner_fence
  on public.profiles as restrictive for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists typerace_profiles_insert_owner_fence on public.profiles;
create policy typerace_profiles_insert_owner_fence
  on public.profiles as restrictive for insert to authenticated
  with check (id = (select auth.uid()));

drop policy if exists typerace_profiles_update_owner_fence on public.profiles;
create policy typerace_profiles_update_owner_fence
  on public.profiles as restrictive for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Case-insensitive uniqueness is enforced by the database, not the UI.
create unique index if not exists profiles_username_normalized_unique_idx
  on public.profiles (lower(btrim(username)));

-- public.username_available(p_username) is already deployed and verified;
-- intentionally left untouched.

notify pgrst, 'reload schema';
commit;
