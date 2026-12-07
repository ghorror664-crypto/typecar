begin;

create table if not exists public.typerace_friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint typerace_friend_requests_no_self check (sender_id <> recipient_id),
  constraint typerace_friend_requests_unique_pair unique (sender_id, recipient_id)
);

create table if not exists public.typerace_friendships (
  user_low uuid not null references auth.users(id) on delete cascade,
  user_high uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_low, user_high),
  constraint typerace_friendships_sorted_pair check (user_low < user_high)
);

create index if not exists typerace_friend_requests_recipient_idx
  on public.typerace_friend_requests (recipient_id, created_at desc);
create index if not exists typerace_friend_requests_sender_idx
  on public.typerace_friend_requests (sender_id, created_at desc);

alter table public.typerace_friend_requests enable row level security;
alter table public.typerace_friendships enable row level security;
revoke all on table public.typerace_friend_requests, public.typerace_friendships from public, anon, authenticated;

create or replace function public.search_players(p_username text)
returns table (id uuid, username text, display_name text)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $function$
declare
  search_term text := lower(ltrim(btrim(coalesce(p_username, '')), '@'));
begin
  if auth.uid() is null then
    raise exception 'Sign in to search for players.';
  end if;
  if length(search_term) < 3 or search_term !~ '^[a-z0-9_]{3,20}$' then
    return;
  end if;

  return query
    select p.id, p.username, p.display_name
    from public.profiles p
    where p.id <> auth.uid()
      and left(lower(p.username), length(search_term)) = search_term
    order by lower(p.username)
    limit 10;
end;
$function$;

create or replace function public.get_friend_network()
returns table (
  relation text,
  request_id uuid,
  user_id uuid,
  username text,
  display_name text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $function$
  select 'incoming'::text, r.id, p.id, p.username, p.display_name, r.created_at
  from public.typerace_friend_requests r
  join public.profiles p on p.id = r.sender_id
  where r.recipient_id = auth.uid()
  union all
  select 'outgoing'::text, r.id, p.id, p.username, p.display_name, r.created_at
  from public.typerace_friend_requests r
  join public.profiles p on p.id = r.recipient_id
  where r.sender_id = auth.uid()
  union all
  select 'friend'::text, null::uuid, p.id, p.username, p.display_name, f.created_at
  from public.typerace_friendships f
  join public.profiles p on p.id = case when f.user_low = auth.uid() then f.user_high else f.user_low end
  where f.user_low = auth.uid() or f.user_high = auth.uid();
$function$;

create or replace function public.send_player_friend_request(p_target_id uuid)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  current_id uuid := auth.uid();
  low_id uuid;
  high_id uuid;
  reverse_request_id uuid;
begin
  if current_id is null then
    raise exception 'Sign in to add friends.';
  end if;
  if p_target_id is null or p_target_id = current_id then
    raise exception 'You cannot add yourself as a friend.';
  end if;
  if not exists (select 1 from public.profiles where id = p_target_id) then
    raise exception 'That player could not be found.';
  end if;

  low_id := least(current_id, p_target_id);
  high_id := greatest(current_id, p_target_id);
  if exists (
    select 1 from public.typerace_friendships
    where user_low = low_id and user_high = high_id
  ) then
    return 'already_friends';
  end if;

  select id into reverse_request_id
  from public.typerace_friend_requests
  where sender_id = p_target_id and recipient_id = current_id;

  if reverse_request_id is not null then
    delete from public.typerace_friend_requests where id = reverse_request_id;
    insert into public.typerace_friendships (user_low, user_high)
    values (low_id, high_id)
    on conflict do nothing;
    return 'accepted';
  end if;

  insert into public.typerace_friend_requests (sender_id, recipient_id)
  values (current_id, p_target_id)
  on conflict (sender_id, recipient_id) do nothing;
  return 'sent';
end;
$function$;

create or replace function public.respond_to_friend_request(p_request_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  request_sender uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to respond to friend requests.';
  end if;

  select sender_id into request_sender
  from public.typerace_friend_requests
  where id = p_request_id and recipient_id = auth.uid()
  for update;
  if request_sender is null then
    raise exception 'That friend request no longer exists.';
  end if;

  if p_accept then
    insert into public.typerace_friendships (user_low, user_high)
    values (least(auth.uid(), request_sender), greatest(auth.uid(), request_sender))
    on conflict do nothing;
  end if;
  delete from public.typerace_friend_requests where id = p_request_id;
end;
$function$;

create or replace function public.remove_player_friend(p_friend_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  if auth.uid() is null then
    raise exception 'Sign in to remove friends.';
  end if;
  delete from public.typerace_friendships
  where (user_low = least(auth.uid(), p_friend_id) and user_high = greatest(auth.uid(), p_friend_id));
end;
$function$;

revoke all on function public.search_players(text) from public, anon;
revoke all on function public.get_friend_network() from public, anon;
revoke all on function public.send_player_friend_request(uuid) from public, anon;
revoke all on function public.respond_to_friend_request(uuid, boolean) from public, anon;
revoke all on function public.remove_player_friend(uuid) from public, anon;
grant execute on function public.search_players(text) to authenticated;
grant execute on function public.get_friend_network() to authenticated;
grant execute on function public.send_player_friend_request(uuid) to authenticated;
grant execute on function public.respond_to_friend_request(uuid, boolean) to authenticated;
grant execute on function public.remove_player_friend(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
