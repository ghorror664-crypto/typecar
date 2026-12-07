begin;

do $$
begin
  if to_regclass('public.profiles') is null then
    raise exception 'Expected table public.profiles was not found; no changes were applied.';
  end if;
  if to_regclass('public.typerace_friend_requests') is null
    or to_regclass('public.typerace_friendships') is null then
    raise exception 'Apply 20261203162000_username_friend_search.sql before this migration.';
  end if;
end
$$;

alter table public.profiles
  add column if not exists game_data jsonb not null default '{}'::jsonb;

drop function if exists public.send_player_friend_request(uuid);
create function public.send_player_friend_request(p_target_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  current_id uuid := auth.uid();
  low_id uuid;
  high_id uuid;
  request_id uuid;
begin
  if current_id is null then
    raise exception 'Sign in to add friends.';
  end if;
  if p_target_id is null or p_target_id = current_id then
    raise exception 'You cannot add yourself as a friend.';
  end if;

  perform 1
  from public.profiles
  where id in (current_id, p_target_id)
  order by id
  for update;
  if not exists (select 1 from public.profiles where id = p_target_id) then
    raise exception 'That player could not be found.';
  end if;

  low_id := least(current_id, p_target_id);
  high_id := greatest(current_id, p_target_id);
  if exists (
    select 1 from public.typerace_friendships
    where user_low = low_id and user_high = high_id
  ) then
    return null;
  end if;

  select id into request_id
  from public.typerace_friend_requests
  where sender_id = p_target_id and recipient_id = current_id
  for update;

  if request_id is not null then
    delete from public.typerace_friend_requests where id = request_id;
    insert into public.typerace_friendships (user_low, user_high)
    values (low_id, high_id)
    on conflict do nothing;
    return null;
  end if;

  insert into public.typerace_friend_requests (sender_id, recipient_id)
  values (current_id, p_target_id)
  on conflict (sender_id, recipient_id) do nothing
  returning id into request_id;

  if request_id is null then
    select id into request_id
    from public.typerace_friend_requests
    where sender_id = current_id and recipient_id = p_target_id;
  end if;
  if request_id is null then
    raise exception 'The friend request could not be saved.';
  end if;
  return request_id;
end;
$function$;

revoke all on function public.send_player_friend_request(uuid) from public, anon;
grant execute on function public.send_player_friend_request(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
