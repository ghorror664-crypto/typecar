begin;

do $$
begin
  if to_regclass('public.profiles') is null then
    raise exception 'Expected table public.profiles was not found; no changes were applied.';
  end if;

  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'id'
  ) or not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'username'
  ) or not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'display_name'
  ) then
    raise exception 'Expected profiles columns id, username, and display_name were not found; no changes were applied.';
  end if;

  if exists (
    select 1
    from public.profiles
    where username is not null
    group by lower(btrim(username))
    having count(*) > 1
  ) then
    raise exception 'Duplicate usernames found after normalization. Resolve them before applying this migration.';
  end if;
end
$$;

create unique index if not exists profiles_username_normalized_unique_idx
  on public.profiles (lower(btrim(username)));

alter table public.profiles
  add column if not exists game_data jsonb not null default '{}'::jsonb;

alter table public.profiles enable row level security;

revoke all on table public.profiles from public, anon;
grant select, insert, update on table public.profiles to authenticated;

drop policy if exists typerace_profiles_select_own on public.profiles;
create policy typerace_profiles_select_own
  on public.profiles
  as permissive
  for select
  to authenticated
  using (id = (select auth.uid()));

drop policy if exists typerace_profiles_insert_own on public.profiles;
create policy typerace_profiles_insert_own
  on public.profiles
  as permissive
  for insert
  to authenticated
  with check (id = (select auth.uid()));

drop policy if exists typerace_profiles_update_own on public.profiles;
create policy typerace_profiles_update_own
  on public.profiles
  as permissive
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists typerace_profiles_select_owner_fence on public.profiles;
create policy typerace_profiles_select_owner_fence
  on public.profiles
  as restrictive
  for select
  to authenticated
  using (id = (select auth.uid()));

drop policy if exists typerace_profiles_insert_owner_fence on public.profiles;
create policy typerace_profiles_insert_owner_fence
  on public.profiles
  as restrictive
  for insert
  to authenticated
  with check (id = (select auth.uid()));

drop policy if exists typerace_profiles_update_owner_fence on public.profiles;
create policy typerace_profiles_update_owner_fence
  on public.profiles
  as restrictive
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create or replace function public.username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $function$
  select case
    when p_username is null
      or lower(btrim(p_username)) !~ '^[a-z0-9_]{3,20}$'
    then false
    else not exists (
      select 1
      from public.profiles
      where lower(btrim(username)) = lower(btrim(p_username))
    )
  end;
$function$;

revoke all on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
