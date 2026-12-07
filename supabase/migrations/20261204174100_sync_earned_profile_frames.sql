begin;

do $$
begin
  if to_regclass('public.profiles') is null
    or to_regclass('public.user_frame_unlocks') is null then
    raise exception 'Expected public.profiles and public.user_frame_unlocks tables; no changes were applied.';
  end if;
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'game_data'
  ) then
    raise exception 'Apply 20261203164400_fix_game_data_and_friend_request_rpc.sql before this migration.';
  end if;
end
$$;

create or replace function public.sync_earned_profile_frames()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  current_id uuid := auth.uid();
  saved_game_data jsonb;
begin
  if current_id is null then
    raise exception 'Sign in to synchronize earned profile frames.';
  end if;

  select game_data
  into saved_game_data
  from public.profiles
  where id = current_id
  for update;

  if not found then
    raise exception 'The authenticated player profile row is missing.';
  end if;

  if jsonb_typeof(saved_game_data->'bench') <> 'object' then
    return;
  end if;

  insert into public.user_frame_unlocks (user_id, frame_id, unlocked_at)
  select current_id, earned.frame_id, now()
  from (values
    ('20', 'bronze'),
    ('40', 'silver'),
    ('60', 'gold'),
    ('80', 'diamond'),
    ('105', 'royal'),
    ('130', 'inferno')
  ) as earned(benchmark, frame_id)
  where case
    when coalesce(saved_game_data #>> array['bench', earned.benchmark], '') ~ '^[0-9]{1,9}$'
      then (saved_game_data #>> array['bench', earned.benchmark])::integer >= 3
    else false
  end
  on conflict do nothing;
end;
$function$;

revoke all on function public.sync_earned_profile_frames() from public, anon;
grant execute on function public.sync_earned_profile_frames() to authenticated;

drop policy if exists user_frame_unlocks_insert_earned_self
on public.user_frame_unlocks;

create policy user_frame_unlocks_insert_earned_self
on public.user_frame_unlocks
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and (
    (
      frame_id = 'bronze'
      and exists (
        select 1
        from public.profiles p
        where p.id = (select auth.uid())
          and coalesce(
            (p.game_data -> 'bench' ->> '20')::integer,
            0
          ) >= 3
      )
    )
    or
    (
      frame_id = 'silver'
      and exists (
        select 1
        from public.profiles p
        where p.id = (select auth.uid())
          and coalesce(
            (p.game_data -> 'bench' ->> '40')::integer,
            0
          ) >= 3
      )
    )
  )
);

grant insert on public.user_frame_unlocks to authenticated;

notify pgrst, 'reload schema';
commit;
