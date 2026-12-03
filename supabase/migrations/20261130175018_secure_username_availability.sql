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
      and column_name = 'username'
  ) then
    raise exception 'Expected column public.profiles.username was not found; no changes were applied.';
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

  if to_regprocedure('public.is_username_available(text)') is not null then
    raise exception 'Function public.is_username_available(text) already exists. Inspect it before applying this migration.';
  end if;
end
$$;

create unique index profiles_username_normalized_unique_idx
  on public.profiles (lower(btrim(username)));

create function public.is_username_available(p_username text)
returns boolean
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $function$
declare
  normalized_username text := lower(btrim(p_username));
begin
  if normalized_username is null
    or normalized_username !~ '^[a-z0-9_]{3,20}$'
  then
    return false;
  end if;

  return not exists (
    select 1
    from public.profiles
    where lower(btrim(username)) = normalized_username
  );
end;
$function$;

revoke all on function public.is_username_available(text) from public;
grant execute on function public.is_username_available(text) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
