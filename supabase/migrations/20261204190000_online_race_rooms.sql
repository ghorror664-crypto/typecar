begin;

do $$
begin
  if to_regclass('public.profiles') is null then
    raise exception 'Expected public.profiles; no race changes were applied.';
  end if;
  if exists (
    select required.column_name
    from (values
      ('id'), ('username'), ('display_name'), ('avatar_url'), ('selected_frame'),
      ('xp'), ('level'), ('best_wpm'), ('accuracy'), ('wins'), ('losses'),
      ('rating'), ('game_data')
    ) as required(column_name)
    where not exists (
      select 1 from information_schema.columns c
      where c.table_schema = 'public'
        and c.table_name = 'profiles'
        and c.column_name = required.column_name
    )
  ) then
    raise exception 'Apply the required profile and game_data migrations before the online race migration.';
  end if;
end
$$;

create table if not exists public.race_rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text not null,
  host_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'waiting',
  max_players integer not null default 4,
  settings jsonb not null default '{"limit":4,"len":25,"lang":"en","diff":"normal","ranked":false}'::jsonb,
  race_text text,
  start_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.race_rooms
  add column if not exists room_code text,
  add column if not exists host_id uuid references auth.users(id) on delete cascade,
  add column if not exists status text not null default 'waiting',
  add column if not exists max_players integer not null default 4,
  add column if not exists settings jsonb not null default '{"limit":4,"len":25,"lang":"en","diff":"normal","ranked":false}'::jsonb,
  add column if not exists race_text text,
  add column if not exists start_at timestamptz,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists race_rooms_room_code_unique_idx
  on public.race_rooms (room_code)
  where room_code is not null;

create table if not exists public.room_members (
  room_id uuid not null references public.race_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  is_ready boolean not null default false,
  typing_statuses text not null default '',
  keystrokes integer not null default 0,
  correct_keystrokes integer not null default 0,
  correct_chars integer not null default 0,
  errors integer not null default 0,
  wpm numeric not null default 0,
  accuracy numeric not null default 100,
  progress numeric not null default 0,
  finish_time numeric,
  joined_at timestamptz not null default now()
);

alter table public.room_members
  add column if not exists room_id uuid references public.race_rooms(id) on delete cascade,
  add column if not exists user_id uuid references auth.users(id) on delete cascade,
  add column if not exists is_ready boolean not null default false,
  add column if not exists typing_statuses text not null default '',
  add column if not exists correct_chars integer not null default 0,
  add column if not exists keystrokes integer not null default 0,
  add column if not exists correct_keystrokes integer not null default 0,
  add column if not exists errors integer not null default 0,
  add column if not exists wpm numeric not null default 0,
  add column if not exists accuracy numeric not null default 100,
  add column if not exists progress numeric not null default 0,
  add column if not exists finish_time numeric,
  add column if not exists joined_at timestamptz not null default now();

create unique index if not exists room_members_room_user_unique_idx
  on public.room_members (room_id, user_id)
  where room_id is not null and user_id is not null;
create index if not exists room_members_user_room_idx
  on public.room_members (user_id, room_id);
alter table public.room_members replica identity full;

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.race_rooms(id),
  winner_id uuid references auth.users(id),
  race_text text not null,
  settings jsonb not null,
  started_at timestamptz not null,
  finished_at timestamptz not null default now()
);

alter table public.matches
  add column if not exists room_id uuid references public.race_rooms(id),
  add column if not exists winner_id uuid references auth.users(id),
  add column if not exists race_text text,
  add column if not exists settings jsonb not null default '{}'::jsonb,
  add column if not exists started_at timestamptz,
  add column if not exists finished_at timestamptz not null default now();

create index if not exists matches_room_id_idx
  on public.matches (room_id);

create table if not exists public.match_participants (
  match_id uuid not null references public.matches(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  place integer not null,
  correct_chars integer not null,
  keystrokes integer not null,
  errors integer not null,
  wpm numeric not null,
  accuracy numeric not null,
  finish_time numeric not null,
  xp_earned integer not null,
  rating_change integer not null default 0
);

alter table public.match_participants
  add column if not exists match_id uuid references public.matches(id) on delete cascade,
  add column if not exists user_id uuid references auth.users(id) on delete cascade,
  add column if not exists place integer,
  add column if not exists correct_chars integer not null default 0,
  add column if not exists keystrokes integer not null default 0,
  add column if not exists errors integer not null default 0,
  add column if not exists wpm numeric not null default 0,
  add column if not exists accuracy numeric not null default 100,
  add column if not exists finish_time numeric not null default 0,
  add column if not exists xp_earned integer not null default 0,
  add column if not exists rating_change integer not null default 0;

create unique index if not exists match_participants_match_user_unique_idx
  on public.match_participants (match_id, user_id)
  where match_id is not null and user_id is not null;

do $$
declare
  target_table text;
  supplied_columns text[];
  missing_columns text;
  required_without_default text;
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'race_rooms' and column_name = 'id'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'matches' and column_name = 'id'
  ) then
    raise exception 'Existing race_rooms and matches tables must have UUID id columns. Inspect the deployed schema before applying.';
  end if;

  for target_table, supplied_columns in
    select * from (values
      ('race_rooms', array['room_code', 'host_id', 'status', 'max_players', 'settings']),
      ('room_members', array['room_id', 'user_id']),
      ('matches', array['room_id', 'winner_id', 'race_text', 'settings', 'started_at', 'finished_at']),
      ('match_participants', array[
        'match_id', 'user_id', 'place', 'correct_chars', 'keystrokes',
        'errors', 'wpm', 'accuracy', 'finish_time', 'xp_earned', 'rating_change'
      ])
    ) as expected(name, insert_columns)
  loop
    select string_agg(expected.column_name, ', ')
    into missing_columns
    from unnest(supplied_columns) as expected(column_name)
    where not exists (
      select 1 from information_schema.columns c
      where c.table_schema = 'public'
        and c.table_name = target_table
        and c.column_name = expected.column_name
    );
    if missing_columns is not null then
      raise exception 'Existing public.% is missing required race columns: %. No room or player rows were changed.',
        target_table, missing_columns;
    end if;

    select string_agg(c.column_name, ', ')
    into required_without_default
    from information_schema.columns c
    where c.table_schema = 'public'
      and c.table_name = target_table
      and c.is_nullable = 'NO'
      and c.column_default is null
      and c.is_identity = 'NO'
      and c.is_generated = 'NEVER'
      and not (c.column_name = any(supplied_columns));
    if required_without_default is not null then
      raise exception 'Existing public.% has required columns without defaults that the race RPC cannot supply: %. Inspect this table before applying.',
        target_table, required_without_default;
    end if;
  end loop;
end
$$;

alter table public.profiles
  add column if not exists races_count integer not null default 0,
  add column if not exists average_wpm numeric not null default 0;

alter table public.race_rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.matches enable row level security;
alter table public.match_participants enable row level security;

revoke all on public.race_rooms, public.room_members, public.matches, public.match_participants
  from public, anon, authenticated;
grant select on public.race_rooms, public.room_members, public.matches, public.match_participants
  to authenticated;

create schema if not exists private;

create or replace function private.is_race_room_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select
    (select auth.uid()) is not null
    and exists (
      select 1
      from public.room_members rm
      where rm.room_id = p_room_id
        and rm.user_id = (select auth.uid())
    );
$function$;
alter function private.is_race_room_member(uuid) owner to postgres;
grant usage on schema private to authenticated;
revoke usage on schema private from anon;
revoke all on function private.is_race_room_member(uuid) from public, anon;
grant execute on function private.is_race_room_member(uuid) to authenticated;

drop policy if exists typerace_race_rooms_member_read on public.race_rooms;
drop policy if exists typerace_race_rooms_member_read_fence on public.race_rooms;
drop policy if exists rooms_read_members on public.race_rooms;
create policy rooms_read_members
  on public.race_rooms
  for select
  to authenticated
  using (
    host_id = (select auth.uid())
    or (select private.is_race_room_member(race_rooms.id))
  );

drop policy if exists typerace_room_members_member_read on public.room_members;
drop policy if exists typerace_room_members_member_read_fence on public.room_members;
drop policy if exists room_members_read_room on public.room_members;
create policy room_members_read_room
  on public.room_members
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.is_race_room_member(room_members.room_id))
  );

drop policy if exists typerace_matches_member_read on public.matches;
create policy typerace_matches_member_read
  on public.matches
  for select
  to authenticated
  using ((select private.is_race_room_member(matches.room_id)));

drop policy if exists typerace_match_participants_member_read on public.match_participants;
create policy typerace_match_participants_member_read
  on public.match_participants
  for select
  to authenticated
  using (
    exists (
      select 1 from public.matches m
      where m.id = match_participants.match_id
        and (select private.is_race_room_member(m.room_id))
    )
  );

drop policy if exists typerace_matches_member_read_fence on public.matches;
create policy typerace_matches_member_read_fence
  on public.matches
  as restrictive
  for select
  to authenticated
  using ((select private.is_race_room_member(matches.room_id)));

drop policy if exists typerace_match_participants_member_read_fence on public.match_participants;
create policy typerace_match_participants_member_read_fence
  on public.match_participants
  as restrictive
  for select
  to authenticated
  using (
    exists (
      select 1 from public.matches m
      where m.id = match_participants.match_id
        and (select private.is_race_room_member(m.room_id))
    )
  );

drop function if exists public.is_race_room_member(uuid);

create or replace function public.create_race_room(p_settings jsonb default '{}'::jsonb)
returns public.race_rooms
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  current_id uuid := auth.uid();
  created_room public.race_rooms%rowtype;
  generated_room_code text;
  settings_value jsonb;
  max_players_value integer;
  code_character integer;
begin
  if current_id is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'Sign in with an account to create an online race.';
  end if;

  settings_value := jsonb_build_object(
    'limit', coalesce((p_settings ->> 'limit')::integer, 4),
    'len', coalesce((p_settings ->> 'len')::integer, 25),
    'mode', coalesce(p_settings ->> 'mode', 'words'),
    'duration', coalesce((p_settings ->> 'duration')::integer, 60),
    'bots', coalesce((p_settings ->> 'bots')::integer, 0),
    'lang', coalesce(p_settings ->> 'lang', 'en'),
    'diff', coalesce(p_settings ->> 'diff', 'normal'),
    'ranked', coalesce((p_settings ->> 'ranked')::boolean, false)
  );
  max_players_value := (settings_value ->> 'limit')::integer;
  if max_players_value not between 1 and 6
    or (settings_value ->> 'bots')::integer not between 0 and 5
    or max_players_value + (settings_value ->> 'bots')::integer > 6
    or (settings_value ->> 'len')::integer not in (15, 25, 40)
    or settings_value ->> 'mode' not in ('words', 'time')
    or (settings_value ->> 'duration')::integer not in (30, 60, 90)
    or settings_value ->> 'lang' not in ('en', 'uz', 'ru')
    or settings_value ->> 'diff' not in ('easy', 'normal', 'hard') then
    raise exception 'Invalid race room settings.';
  end if;
  if (settings_value ->> 'bots')::integer > 0 or max_players_value = 1 then
    settings_value := jsonb_set(settings_value, '{ranked}', 'false'::jsonb);
  end if;

  loop
    generated_room_code := '';
    for code_character in 1..5 loop
      generated_room_code := generated_room_code || substr(
        'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
        floor(random() * 32)::integer + 1,
        1
      );
    end loop;
    begin
      insert into public.race_rooms (room_code, host_id, status, max_players, settings)
      values (generated_room_code, current_id, 'waiting', max_players_value, settings_value)
      returning * into created_room;
      exit;
    exception when unique_violation then
      if not exists (
        select 1 from public.race_rooms r where r.room_code = generated_room_code
      ) then
        raise;
      end if;
    end;
  end loop;
  insert into public.room_members (room_id, user_id) values (created_room.id, current_id);

  return created_room;
end;
$function$;

create or replace function public.join_race_room(p_room_code text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  current_id uuid := auth.uid();
  target public.race_rooms%rowtype;
  member_count integer;
begin
  if current_id is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'Sign in with an account to join an online race.';
  end if;
  if p_room_code is null or upper(btrim(p_room_code)) !~ '^[A-Z0-9]{5}$' then
    raise exception 'Enter a valid five-character room code.';
  end if;

  select * into target from public.race_rooms
  where room_code = upper(btrim(p_room_code))
  for update;
  if not found then raise exception 'Room not found.'; end if;

  if exists (
    select 1 from public.room_members
    where room_id = target.id and user_id = current_id
  ) then
    return public.get_race_room_state(target.id);
  end if;
  if target.status is distinct from 'waiting' then raise exception 'Race already started.'; end if;

  select count(*) into member_count from public.room_members where room_id = target.id;
  if member_count >= target.max_players then raise exception 'Room full.'; end if;

  insert into public.room_members (room_id, user_id) values (target.id, current_id);
  return public.get_race_room_state(target.id);
end;
$function$;

create or replace function public.get_race_room_state(p_room_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $function$
declare
  result jsonb;
begin
  if auth.uid() is null or not exists (
    select 1 from public.room_members
    where room_id = p_room_id and user_id = auth.uid()
  ) then
    raise exception 'You are not a member of this race room.';
  end if;

  select jsonb_build_object(
    'room', to_jsonb(r) || jsonb_build_object(
      'host_id', coalesce(
        to_jsonb(r) ->> 'host_id',
        to_jsonb(r) ->> 'created_by'
      ),
      'server_now', statement_timestamp(),
      'match_id', (select m.id from public.matches m where m.room_id = r.id limit 1)
    ),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', rm.user_id,
        'username', p.username,
        'display_name', p.display_name,
        'avatar_url', p.avatar_url,
        'selected_frame', p.selected_frame,
        'is_ready', rm.is_ready,
        'typing_statuses', rm.typing_statuses,
        'correct_keystrokes', rm.correct_keystrokes,
        'correct_chars', rm.correct_chars,
        'keystrokes', rm.keystrokes,
        'errors', rm.errors,
        'wpm', rm.wpm,
        'accuracy', rm.accuracy,
        'progress', rm.progress,
        'finish_time', rm.finish_time,
        'place', mp.place,
        'xp_earned', mp.xp_earned,
        'rating_change', mp.rating_change
      ) order by rm.joined_at)
      from public.room_members rm
      join public.profiles p on p.id = rm.user_id
      left join public.matches m on m.room_id = r.id
      left join public.match_participants mp on mp.match_id = m.id and mp.user_id = rm.user_id
      where rm.room_id = r.id
    ), '[]'::jsonb)
  ) into result
  from public.race_rooms r where r.id = p_room_id;

  if result is null then raise exception 'Race room not found.'; end if;
  return result;
end;
$function$;

create or replace function public.set_race_room_ready(p_room_id uuid, p_ready boolean)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  if auth.uid() is null then raise exception 'Sign in to ready up.'; end if;
  update public.room_members rm
  set is_ready = p_ready
  from public.race_rooms r
  where rm.room_id = p_room_id
    and rm.user_id = auth.uid()
    and rm.room_id = r.id
    and r.status = 'waiting';
  if not found then raise exception 'This race room is no longer waiting.'; end if;
end;
$function$;

create or replace function public.update_race_room_settings(p_room_id uuid, p_settings jsonb)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  target public.race_rooms%rowtype;
  next_settings jsonb;
  next_max integer;
begin
  select * into target from public.race_rooms where id = p_room_id for update;
  if not found or target.host_id <> auth.uid() then raise exception 'Only the room host can change settings.'; end if;
  if target.status is distinct from 'waiting' then raise exception 'Room settings are locked after the race starts.'; end if;

  next_settings := jsonb_build_object(
    'limit', coalesce((p_settings ->> 'limit')::integer, (target.settings ->> 'limit')::integer, target.max_players),
    'len', coalesce((p_settings ->> 'len')::integer, (target.settings ->> 'len')::integer, 25),
    'lang', coalesce(p_settings ->> 'lang', target.settings ->> 'lang', 'en'),
    'diff', coalesce(p_settings ->> 'diff', target.settings ->> 'diff', 'normal'),
    'ranked', coalesce((p_settings ->> 'ranked')::boolean, (target.settings ->> 'ranked')::boolean, false)
  );
  next_max := (next_settings ->> 'limit')::integer;
  if next_max not between 2 and 6
    or (next_settings ->> 'len')::integer not in (15, 25, 40)
    or next_settings ->> 'lang' not in ('en', 'uz', 'ru')
    or next_settings ->> 'diff' not in ('easy', 'normal', 'hard') then
    raise exception 'Invalid race room settings.';
  end if;
  if (select count(*) from public.room_members where room_id = p_room_id) > next_max then
    raise exception 'Player limit cannot be lower than the current room size.';
  end if;
  update public.race_rooms set settings = next_settings, max_players = next_max, updated_at = now()
  where id = p_room_id;
end;
$function$;

create or replace function public.start_race_room(p_room_id uuid, p_race_text text)
returns timestamptz
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  target public.race_rooms%rowtype;
  member_count integer;
  ready_count integer;
  race_start timestamptz := now() + interval '4 seconds';
begin
  select * into target from public.race_rooms where id = p_room_id for update;
  if not found or target.host_id <> auth.uid() then raise exception 'Only the room host can start the race.'; end if;
  if target.status is distinct from 'waiting' then raise exception 'This race has already started.'; end if;
  if p_race_text is null or length(p_race_text) < 10 or length(p_race_text) > 2000 then
    raise exception 'The race text is invalid.';
  end if;

  select count(*), count(*) filter (where is_ready)
  into member_count, ready_count
  from public.room_members where room_id = p_room_id;
  if member_count < 2 then raise exception 'At least two players are required to start an online race.'; end if;
  if ready_count <> member_count then raise exception 'Every player must be ready before the race starts.'; end if;

  update public.race_rooms
  set status = 'racing', race_text = p_race_text, start_at = race_start, updated_at = now()
  where id = p_room_id;
  update public.room_members
  set typing_statuses = '', correct_chars = 0, keystrokes = 0,
      correct_keystrokes = 0, errors = 0, wpm = 0, accuracy = 100,
      progress = 0, finish_time = null
  where room_id = p_room_id;
  return race_start;
end;
$function$;

create or replace function public.update_race_progress(
  p_room_id uuid,
  p_typing_statuses text,
  p_correct_keystrokes integer,
  p_keystrokes integer,
  p_errors integer
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  target public.race_rooms%rowtype;
  expected_length integer;
  computed_correct_chars integer;
  current_cursor integer;
  elapsed_seconds numeric;
begin
  select * into target from public.race_rooms where id = p_room_id;
  if not found or not exists (
    select 1 from public.room_members where room_id = p_room_id and user_id = auth.uid()
  ) then raise exception 'You are not a member of this race room.'; end if;
  if exists (
    select 1 from public.room_members
    where room_id = p_room_id and user_id = auth.uid() and finish_time is not null
  ) then
    return;
  end if;
  if target.status is distinct from 'racing' or target.start_at is null or now() < target.start_at then
    raise exception 'The race has not started yet.';
  end if;

  expected_length := length(target.race_text);
  if p_typing_statuses is null
    or p_correct_keystrokes is null
    or p_keystrokes is null
    or p_errors is null
    or p_typing_statuses !~ '^[012]*$'
    or length(p_typing_statuses) > expected_length
    or p_keystrokes < p_correct_keystrokes
    or p_correct_keystrokes < 0
    or p_errors <> p_keystrokes - p_correct_keystrokes then
    raise exception 'Invalid race progress.';
  end if;
  current_cursor := length(p_typing_statuses);
  computed_correct_chars := length(translate(p_typing_statuses, '02', ''));
  if p_correct_keystrokes < computed_correct_chars then
    raise exception 'Race progress contains more correct characters than correct keystrokes.';
  end if;
  elapsed_seconds := greatest(extract(epoch from (now() - target.start_at)), 0.1);
  if (computed_correct_chars::numeric / 5) / (elapsed_seconds / 60) > 400 then
    raise exception 'Race progress exceeds the allowed typing speed.';
  end if;

  update public.room_members
  set typing_statuses = p_typing_statuses,
      correct_chars = computed_correct_chars,
      keystrokes = p_keystrokes,
      correct_keystrokes = p_correct_keystrokes,
      errors = p_errors,
      progress = computed_correct_chars::numeric / expected_length,
      wpm = round((computed_correct_chars::numeric / 5) / (elapsed_seconds / 60), 1),
      accuracy = case when p_keystrokes = 0 then 100
        else round((p_correct_keystrokes::numeric / p_keystrokes) * 100, 1) end,
      finish_time = case
        when current_cursor = expected_length
          and computed_correct_chars = expected_length
          and p_correct_keystrokes >= expected_length then coalesce(finish_time, elapsed_seconds)
        else null
      end
  where room_id = p_room_id and user_id = auth.uid();

  if not exists (
    select 1 from public.room_members where room_id = p_room_id and finish_time is null
  ) then
    perform public.finish_race_room(p_room_id);
  end if;
end;
$function$;

create or replace function public.finish_race_room(p_room_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  target public.race_rooms%rowtype;
  match_id uuid;
  player record;
  player_count integer;
  award integer;
  rating_delta integer;
  current_xp integer;
  total_xp integer;
  next_xp integer;
  next_level integer;
begin
  select * into target from public.race_rooms where id = p_room_id for update;
  if not found or auth.uid() is null or not exists (
    select 1 from public.room_members where room_id = p_room_id and user_id = auth.uid()
  ) then raise exception 'You are not a member of this race room.'; end if;
  if target.status = 'finished' then
    select id into match_id from public.matches where room_id = p_room_id;
    return match_id;
  end if;
  if target.status is distinct from 'racing' or target.start_at is null then
    raise exception 'This race has not started.';
  end if;
  if exists (
    select 1 from public.room_members where room_id = p_room_id and finish_time is null
  ) and now() < target.start_at + interval '180 seconds' then
    raise exception 'The race is not finished for every player yet.';
  end if;

  select count(*) into player_count from public.room_members where room_id = p_room_id;
  update public.room_members
  set finish_time = 180, progress = greatest(progress, 0)
  where room_id = p_room_id and finish_time is null;
  insert into public.matches (room_id, winner_id, race_text, settings, started_at, finished_at)
  select p_room_id,
    (select user_id from public.room_members where room_id = p_room_id order by finish_time, joined_at limit 1),
    target.race_text, target.settings, target.start_at, now()
  returning id into match_id;

  for player in
    select rm.*,
      row_number() over (order by rm.finish_time, rm.joined_at)::integer as player_place
    from public.room_members rm
    where rm.room_id = p_room_id
    order by rm.finish_time, rm.joined_at
  loop
    award := 20 + (player_count - player.player_place + 1) * 10
      + case when player.player_place = 1 then 30 else 0 end;
    rating_delta := case
      when not coalesce((target.settings ->> 'ranked')::boolean, false) then 0
      else (array[24, 8, -8, -16, -22, -28])[least(player.player_place, 6)]
    end;

    insert into public.match_participants (
      match_id, user_id, place, correct_chars, keystrokes, errors,
      wpm, accuracy, finish_time, xp_earned, rating_change
    ) values (
      match_id, player.user_id, player.player_place, player.correct_chars,
      player.keystrokes, player.errors, player.wpm, player.accuracy,
      player.finish_time, award, rating_delta
    );

    select xp into current_xp from public.profiles where id = player.user_id for update;
    total_xp := coalesce(current_xp, 0) + award;
    next_xp := total_xp;
    next_level := 1;
    while next_xp >= round(100 * power(next_level::numeric, 1.4)) loop
      next_xp := next_xp - round(100 * power(next_level::numeric, 1.4));
      next_level := next_level + 1;
    end loop;

    update public.profiles p
    set xp = coalesce(p.xp, 0) + award,
        level = greatest(coalesce(p.level, 1), next_level),
        best_wpm = greatest(coalesce(p.best_wpm, 0), player.wpm),
        average_wpm = case when coalesce(p.races_count, 0) = 0 then player.wpm
          else ((p.average_wpm * p.races_count) + player.wpm) / (p.races_count + 1) end,
        accuracy = case when coalesce(p.races_count, 0) = 0 then player.accuracy
          else ((p.accuracy * p.races_count) + player.accuracy) / (p.races_count + 1) end,
        races_count = coalesce(p.races_count, 0) + 1,
        wins = coalesce(p.wins, 0) + case when player.player_place = 1 then 1 else 0 end,
        losses = coalesce(p.losses, 0) + case when player.player_place = 1 then 0 else 1 end,
        rating = greatest(0, coalesce(p.rating, 800) + rating_delta),
        game_data = jsonb_set(
          jsonb_set(
            jsonb_set(
              jsonb_set(
                jsonb_set(coalesce(p.game_data, '{}'::jsonb), '{xp}', to_jsonb(total_xp), true),
                '{races}', to_jsonb(coalesce((p.game_data ->> 'races')::integer, 0) + 1), true
              ),
              '{wins}', to_jsonb(coalesce((p.game_data ->> 'wins')::integer, 0)
                + case when player.player_place = 1 then 1 else 0 end), true
            ),
            '{best}', to_jsonb(greatest(coalesce(p.best_wpm, 0), player.wpm)), true
          ),
          '{rating}', to_jsonb(greatest(0, coalesce(p.rating, 800) + rating_delta)), true
        )
    where p.id = player.user_id;
  end loop;

  update public.race_rooms set status = 'finished', updated_at = now()
  where id = p_room_id;
  return match_id;
end;
$function$;

create or replace function public.leave_race_room(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  target public.race_rooms%rowtype;
begin
  select * into target from public.race_rooms where id = p_room_id for update;
  if not found or auth.uid() is null then return; end if;

  if target.status = 'racing' then
    update public.room_members
    set finish_time = 180, progress = 0
    where room_id = p_room_id
      and user_id = auth.uid()
      and finish_time is null;
    if not found then return; end if;
    if not exists (
      select 1 from public.room_members
      where room_id = p_room_id and finish_time is null
    ) then
      perform public.finish_race_room(p_room_id);
    end if;
    return;
  end if;

  delete from public.room_members where room_id = p_room_id and user_id = auth.uid();

  if target.host_id = auth.uid() and target.status = 'waiting' then
    if exists (select 1 from public.room_members where room_id = p_room_id) then
      update public.race_rooms
      set host_id = (
        select user_id from public.room_members
        where room_id = p_room_id
        order by joined_at
        limit 1
      ), updated_at = now()
      where id = p_room_id;
    else
      update public.race_rooms set status = 'finished', updated_at = now()
      where id = p_room_id;
    end if;
    update public.room_members set is_ready = false where room_id = p_room_id;
  end if;
end;
$function$;

revoke all on function public.create_race_room(jsonb) from public, anon;
revoke all on function public.join_race_room(text) from public, anon;
revoke all on function public.get_race_room_state(uuid) from public, anon;
revoke all on function public.set_race_room_ready(uuid, boolean) from public, anon;
revoke all on function public.update_race_room_settings(uuid, jsonb) from public, anon;
revoke all on function public.start_race_room(uuid, text) from public, anon;
revoke all on function public.update_race_progress(uuid, text, integer, integer, integer) from public, anon;
revoke all on function public.finish_race_room(uuid) from public, anon;
revoke all on function public.leave_race_room(uuid) from public, anon;
grant execute on function public.create_race_room(jsonb) to authenticated;
grant execute on function public.join_race_room(text) to authenticated;
grant execute on function public.get_race_room_state(uuid) to authenticated;
grant execute on function public.set_race_room_ready(uuid, boolean) to authenticated;
grant execute on function public.update_race_room_settings(uuid, jsonb) to authenticated;
grant execute on function public.start_race_room(uuid, text) to authenticated;
grant execute on function public.update_race_progress(uuid, text, integer, integer, integer) to authenticated;
grant execute on function public.finish_race_room(uuid) to authenticated;
grant execute on function public.leave_race_room(uuid) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'race_rooms'
    ) then alter publication supabase_realtime add table public.race_rooms; end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'room_members'
    ) then alter publication supabase_realtime add table public.room_members; end if;
  end if;
end
$$;

notify pgrst, 'reload schema';
commit;
