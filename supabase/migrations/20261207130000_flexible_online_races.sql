begin;

alter table public.race_rooms
  add column if not exists race_text text,
  add column if not exists settings jsonb not null default
    '{"limit":4,"len":25,"mode":"words","duration":60,"bots":0,"lang":"en","diff":"normal","ranked":false}'::jsonb;

alter table public.room_members
  add column if not exists ready boolean not null default false,
  add column if not exists typing_statuses text not null default '',
  add column if not exists correct_chars integer not null default 0,
  add column if not exists correct_keystrokes integer not null default 0,
  add column if not exists keystrokes integer not null default 0,
  add column if not exists mistakes integer not null default 0,
  add column if not exists wpm numeric not null default 0,
  add column if not exists accuracy numeric not null default 100,
  add column if not exists progress numeric not null default 0,
  add column if not exists finished boolean not null default false,
  add column if not exists finish_time_ms bigint;

alter table public.matches
  add column if not exists race_text text,
  add column if not exists settings jsonb not null default '{}'::jsonb;

alter table public.match_participants
  add column if not exists place integer,
  add column if not exists rating_change integer not null default 0,
  add column if not exists correct_chars integer not null default 0,
  add column if not exists keystrokes integer not null default 0,
  add column if not exists correct_keystrokes integer not null default 0;

update public.race_rooms r
set settings = jsonb_build_object(
  'limit', coalesce((r.settings ->> 'limit')::integer, r.max_players, 4),
  'len', coalesce((r.settings ->> 'len')::integer, 25),
  'mode', coalesce(r.settings ->> 'mode', 'words'),
  'duration', coalesce((r.settings ->> 'duration')::integer, 60),
  'bots', coalesce((r.settings ->> 'bots')::integer, 0),
  'lang', coalesce(r.settings ->> 'lang', 'en'),
  'diff', coalesce(r.settings ->> 'diff', 'normal'),
  'ranked', coalesce((r.settings ->> 'ranked')::boolean, false)
);

create or replace function public.create_race_room(p_settings jsonb default '{}'::jsonb)
returns public.race_rooms
language plpgsql
security definer
set search_path to ''
as $function$
declare
  current_id uuid := auth.uid();
  created_room public.race_rooms%rowtype;
  room_settings jsonb;
  human_limit integer;
  generated_code text;
  code_character integer;
begin
  if current_id is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'Sign in with an account to create an online race.';
  end if;

  room_settings := jsonb_build_object(
    'limit', coalesce((p_settings ->> 'limit')::integer, 4),
    'len', coalesce((p_settings ->> 'len')::integer, 25),
    'mode', coalesce(p_settings ->> 'mode', 'words'),
    'duration', coalesce((p_settings ->> 'duration')::integer, 60),
    'bots', coalesce((p_settings ->> 'bots')::integer, 0),
    'lang', coalesce(p_settings ->> 'lang', 'en'),
    'diff', coalesce(p_settings ->> 'diff', 'normal'),
    'ranked', coalesce((p_settings ->> 'ranked')::boolean, false)
  );
  human_limit := (room_settings ->> 'limit')::integer;
  if human_limit not between 1 and 6
    or (room_settings ->> 'bots')::integer not between 0 and 5
    or human_limit + (room_settings ->> 'bots')::integer > 6
    or (room_settings ->> 'len')::integer not in (15, 25, 40)
    or room_settings ->> 'mode' not in ('words', 'time')
    or (room_settings ->> 'duration')::integer not in (30, 60, 90)
    or room_settings ->> 'lang' not in ('en', 'uz', 'ru')
    or room_settings ->> 'diff' not in ('easy', 'normal', 'hard') then
    raise exception 'Invalid race room settings.';
  end if;
  if (room_settings ->> 'bots')::integer > 0 or human_limit = 1 then
    room_settings := jsonb_set(room_settings, '{ranked}', 'false'::jsonb);
  end if;

  loop
    generated_code := '';
    for code_character in 1..5 loop
      generated_code := generated_code || substr(
        'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
        floor(random() * 32)::integer + 1,
        1
      );
    end loop;
    begin
      insert into public.race_rooms (
        room_code, created_by, name, status, max_players, settings, expires_at
      )
      values (
        generated_code, current_id, 'Typing race', 'waiting', human_limit,
        room_settings, pg_catalog.now() + interval '30 minutes'
      )
      returning * into created_room;
      exit;
    exception when unique_violation then
      if not exists (
        select 1 from public.race_rooms r where r.room_code = generated_code
      ) then
        raise;
      end if;
    end;
  end loop;

  insert into public.room_members (room_id, user_id, ready)
  values (created_room.id, current_id, false);
  return created_room;
end;
$function$;

create or replace function public.get_race_room_state(p_room_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  result jsonb;
begin
  if auth.uid() is null or not exists (
    select 1 from public.room_members rm
    where rm.room_id = p_room_id and rm.user_id = auth.uid()
  ) then
    raise exception 'You are not a member of this race room.';
  end if;

  select jsonb_build_object(
    'room', to_jsonb(r) || jsonb_build_object(
      'host_id', r.created_by,
      'start_at', r.started_at,
      'server_now', pg_catalog.statement_timestamp(),
      'match_id', (
        select m.id from public.matches m where m.room_id = r.id
        order by m.created_at desc limit 1
      )
    ),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', rm.user_id,
        'user_id', rm.user_id,
        'username', p.username,
        'display_name', p.username,
        'avatar_url', to_jsonb(p) -> 'avatar_url',
        'selected_frame', to_jsonb(p) -> 'selected_frame',
        'ready', rm.ready,
        'is_ready', rm.ready,
        'typing_statuses', rm.typing_statuses,
        'correct_keystrokes', rm.correct_keystrokes,
        'correct_chars', rm.correct_chars,
        'keystrokes', rm.keystrokes,
        'errors', rm.mistakes,
        'wpm', rm.wpm,
        'accuracy', rm.accuracy,
        'progress', rm.progress,
        'finish_time', case when rm.finish_time_ms is null
          then null else rm.finish_time_ms::numeric / 1000 end,
        'finish_time_ms', rm.finish_time_ms,
        'finished', rm.finished,
        'place', mp.place,
        'xp_earned', coalesce(mp.xp_awarded, 0),
        'rating_change', coalesce(mp.rating_change, 0)
      ) order by rm.joined_at)
      from public.room_members rm
      join public.profiles p on p.id = rm.user_id
      left join lateral (
        select m.id from public.matches m
        where m.room_id = r.id
        order by m.created_at desc limit 1
      ) latest_match on true
      left join public.match_participants mp
        on mp.match_id = latest_match.id and mp.user_id = rm.user_id
      where rm.room_id = r.id
    ), '[]'::jsonb)
  ) into result
  from public.race_rooms r
  where r.id = p_room_id;

  if result is null then raise exception 'Race room not found.'; end if;
  return result;
end;
$function$;

create or replace function public.join_race_room(p_room_code text)
returns jsonb
language plpgsql
security definer
set search_path to ''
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

  select * into target from public.race_rooms r
  where r.room_code = upper(btrim(p_room_code))
  for update;
  if not found then raise exception 'Room not found.'; end if;

  if exists (
    select 1 from public.room_members rm
    where rm.room_id = target.id and rm.user_id = current_id
  ) then
    return public.get_race_room_state(target.id);
  end if;
  if target.status is distinct from 'waiting' then raise exception 'Race already started.'; end if;

  select count(*) into member_count
  from public.room_members rm where rm.room_id = target.id;
  if member_count >= target.max_players then raise exception 'Room full.'; end if;

  insert into public.room_members (room_id, user_id, ready)
  values (target.id, current_id, false);
  return public.get_race_room_state(target.id);
end;
$function$;

create or replace function public.set_race_room_ready(p_room_id uuid, p_ready boolean)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  affected_rows integer;
begin
  if auth.uid() is null then raise exception 'Sign in to ready up.'; end if;
  update public.room_members rm
  set ready = p_ready
  from public.race_rooms r
  where rm.room_id = p_room_id
    and rm.user_id = auth.uid()
    and r.id = rm.room_id
    and r.status = 'waiting';
  get diagnostics affected_rows = row_count;
  if affected_rows = 0 then
    raise exception 'You are not a member of a waiting race room.';
  end if;
end;
$function$;

create or replace function public.update_race_room_settings(p_room_id uuid, p_settings jsonb)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  target public.race_rooms%rowtype;
  next_settings jsonb;
  next_limit integer;
begin
  select * into target from public.race_rooms r where r.id = p_room_id for update;
  if not found or auth.uid() is null or target.created_by <> auth.uid() then
    raise exception 'Only the room host can change settings.';
  end if;
  if target.status is distinct from 'waiting' then
    raise exception 'Room settings are locked after the race starts.';
  end if;

  next_settings := jsonb_build_object(
    'limit', coalesce((p_settings ->> 'limit')::integer, (target.settings ->> 'limit')::integer, target.max_players),
    'len', coalesce((p_settings ->> 'len')::integer, (target.settings ->> 'len')::integer, 25),
    'mode', coalesce(p_settings ->> 'mode', target.settings ->> 'mode', 'words'),
    'duration', coalesce((p_settings ->> 'duration')::integer, (target.settings ->> 'duration')::integer, 60),
    'bots', coalesce((p_settings ->> 'bots')::integer, (target.settings ->> 'bots')::integer, 0),
    'lang', coalesce(p_settings ->> 'lang', target.settings ->> 'lang', 'en'),
    'diff', coalesce(p_settings ->> 'diff', target.settings ->> 'diff', 'normal'),
    'ranked', coalesce((p_settings ->> 'ranked')::boolean, (target.settings ->> 'ranked')::boolean, false)
  );
  next_limit := (next_settings ->> 'limit')::integer;
  if next_limit not between 1 and 6
    or (next_settings ->> 'bots')::integer not between 0 and 5
    or next_limit + (next_settings ->> 'bots')::integer > 6
    or (next_settings ->> 'len')::integer not in (15, 25, 40)
    or next_settings ->> 'mode' not in ('words', 'time')
    or (next_settings ->> 'duration')::integer not in (30, 60, 90)
    or next_settings ->> 'lang' not in ('en', 'uz', 'ru')
    or next_settings ->> 'diff' not in ('easy', 'normal', 'hard') then
    raise exception 'Invalid race room settings.';
  end if;
  if (next_settings ->> 'bots')::integer > 0 or next_limit = 1 then
    next_settings := jsonb_set(next_settings, '{ranked}', 'false'::jsonb);
  end if;
  if (select count(*) from public.room_members rm where rm.room_id = p_room_id) > next_limit then
    raise exception 'Player limit cannot be lower than the current room size.';
  end if;

  update public.race_rooms
  set settings = next_settings, max_players = next_limit
  where id = p_room_id;
end;
$function$;

create or replace function public.start_race_room(p_room_id uuid, p_race_text text)
returns timestamptz
language plpgsql
security definer
set search_path to ''
as $function$
declare
  target public.race_rooms%rowtype;
  member_count integer;
  ready_count integer;
  race_start timestamptz := pg_catalog.now() + interval '4 seconds';
begin
  select * into target from public.race_rooms r where r.id = p_room_id for update;
  if not found or auth.uid() is null or target.created_by <> auth.uid() then
    raise exception 'Only the room host can start the race.';
  end if;
  if target.status is distinct from 'waiting' then
    raise exception 'This race has already started.';
  end if;
  if p_race_text is null or length(p_race_text) < 10 or length(p_race_text) > 5000 then
    raise exception 'The race text is invalid.';
  end if;

  select count(*), count(*) filter (where rm.ready)
  into member_count, ready_count
  from public.room_members rm where rm.room_id = p_room_id;
  if member_count < 2
    and target.max_players <> 1
    and coalesce((target.settings ->> 'bots')::integer, 0) = 0 then
    raise exception 'Choose solo, add bots, or wait for another player.';
  end if;
  if ready_count <> member_count then
    raise exception 'Every player must be ready before the race starts.';
  end if;

  update public.race_rooms
  set status = 'racing', race_text = p_race_text, started_at = race_start
  where id = p_room_id;
  update public.room_members
  set typing_statuses = '', correct_chars = 0, correct_keystrokes = 0,
      keystrokes = 0, mistakes = 0, wpm = 0, accuracy = 100,
      progress = 0, finished = false, finish_time_ms = null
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
set search_path to ''
as $function$
declare
  target public.race_rooms%rowtype;
  expected_length integer;
  computed_correct_chars integer;
  elapsed_seconds numeric;
begin
  select * into target from public.race_rooms r where r.id = p_room_id;
  if not found or not exists (
    select 1 from public.room_members rm
    where rm.room_id = p_room_id and rm.user_id = auth.uid()
  ) then raise exception 'You are not a member of this race room.'; end if;
  if exists (
    select 1 from public.room_members rm
    where rm.room_id = p_room_id and rm.user_id = auth.uid() and rm.finished
  ) then return; end if;
  if target.status is distinct from 'racing' or target.started_at is null
    or pg_catalog.now() < target.started_at then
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
  computed_correct_chars := length(translate(p_typing_statuses, '02', ''));
  if p_correct_keystrokes < computed_correct_chars then
    raise exception 'Race progress contains more correct characters than correct keystrokes.';
  end if;
  elapsed_seconds := greatest(
    extract(epoch from (pg_catalog.now() - target.started_at)),
    0.1
  );
  if (computed_correct_chars::numeric / 5) / (elapsed_seconds / 60) > 400 then
    raise exception 'Race progress exceeds the allowed typing speed.';
  end if;

  update public.room_members
  set typing_statuses = p_typing_statuses,
      correct_chars = computed_correct_chars,
      correct_keystrokes = p_correct_keystrokes,
      keystrokes = p_keystrokes,
      mistakes = p_errors,
      progress = computed_correct_chars::numeric / greatest(expected_length, 1),
      wpm = round((computed_correct_chars::numeric / 5) / (elapsed_seconds / 60), 1),
      accuracy = case when p_keystrokes = 0 then 100
        else round((p_correct_keystrokes::numeric / p_keystrokes) * 100, 1) end,
      finished = (
        length(p_typing_statuses) = expected_length
        and computed_correct_chars = expected_length
        and p_correct_keystrokes >= expected_length
      ),
      finish_time_ms = case
        when length(p_typing_statuses) = expected_length
          and computed_correct_chars = expected_length
          and p_correct_keystrokes >= expected_length
          then coalesce(finish_time_ms, (elapsed_seconds * 1000)::bigint)
        else null
      end
  where room_id = p_room_id and user_id = auth.uid();

  if not exists (
    select 1 from public.room_members rm
    where rm.room_id = p_room_id and not rm.finished
  ) then
    perform public.finish_race_room(p_room_id);
  end if;
end;
$function$;

create or replace function public.finish_race_room(p_room_id uuid)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  target public.race_rooms%rowtype;
  match_id uuid;
  player record;
  player_count integer;
  bot_count_value integer;
  bot_base_wpm integer;
  award integer;
  rating_delta integer;
  current_xp integer;
  total_xp integer;
  next_xp integer;
  next_level integer;
  winner_user_id uuid;
begin
  select * into target from public.race_rooms r where r.id = p_room_id for update;
  if not found or auth.uid() is null or not exists (
    select 1 from public.room_members rm
    where rm.room_id = p_room_id and rm.user_id = auth.uid()
  ) then raise exception 'You are not a member of this race room.'; end if;
  if target.status = 'finished' then
    select m.id into match_id from public.matches m
    where m.room_id = p_room_id order by m.created_at desc limit 1;
    return match_id;
  end if;
  if target.status is distinct from 'racing' or target.started_at is null then
    raise exception 'This race has not started.';
  end if;
  if exists (
    select 1 from public.room_members rm
    where rm.room_id = p_room_id and not rm.finished
  ) and pg_catalog.now() < target.started_at + interval '180 seconds' then
    raise exception 'The race is not finished for every player yet.';
  end if;

  bot_count_value := coalesce((target.settings ->> 'bots')::integer, 0);
  bot_base_wpm := case target.settings ->> 'diff'
    when 'easy' then 32 when 'hard' then 62 else 46 end;
  select count(*) + bot_count_value into player_count
  from public.room_members rm where rm.room_id = p_room_id;

  update public.room_members
  set finished = true,
      finish_time_ms = coalesce(finish_time_ms, 180000)
  where room_id = p_room_id and not finished;

  select ranked.user_id into winner_user_id
  from (
    select rm.user_id, rm.wpm, rm.finish_time_ms, rm.joined_at, false as is_bot
    from public.room_members rm where rm.room_id = p_room_id
    union all
    select null::uuid,
      (bot_base_wpm + bot.bot_index * 9)::numeric,
      case when target.settings ->> 'mode' = 'time'
        then (target.settings ->> 'duration')::bigint * 1000
        else ((length(target.race_text)::numeric * 60 * 1000)
          / ((bot_base_wpm + bot.bot_index * 9) * 5))::bigint end,
      target.created_at + pg_catalog.make_interval(secs => bot.bot_index),
      true
    from pg_catalog.generate_series(0, bot_count_value - 1) as bot(bot_index)
  ) ranked
  order by
    case when target.settings ->> 'mode' = 'time' then -ranked.wpm
      else ranked.finish_time_ms end,
    ranked.joined_at,
    ranked.is_bot
  limit 1;

  insert into public.matches (
    room_id, created_by, mode, status, race_text, settings,
    started_at, ended_at, winner_id
  )
  values (
    p_room_id, target.created_by, target.settings ->> 'mode', 'finished',
    target.race_text, target.settings, target.started_at, pg_catalog.now(), winner_user_id
  )
  returning id into match_id;

  for player in
    select ranked_humans.*,
      (ranked_humans.human_place + (
        select count(*)
        from pg_catalog.generate_series(0, bot_count_value - 1) as bot(bot_index)
        where case when target.settings ->> 'mode' = 'time'
          then (bot_base_wpm + bot.bot_index * 9) > ranked_humans.wpm
          else (((length(target.race_text)::numeric * 60 * 1000)
            / ((bot_base_wpm + bot.bot_index * 9) * 5)) < ranked_humans.finish_time_ms)
        end
      ))::integer as player_place
    from (
      select rm.*,
        row_number() over (
          order by
            case when target.settings ->> 'mode' = 'time' then -rm.wpm
              else rm.finish_time_ms end,
            rm.joined_at
        )::integer as human_place
      from public.room_members rm where rm.room_id = p_room_id
    ) ranked_humans
    order by ranked_humans.human_place
  loop
    award := 20 + (player_count - player.player_place + 1) * 10
      + case when winner_user_id = player.user_id then 30 else 0 end;
    rating_delta := case
      when bot_count_value > 0
        or target.max_players = 1
        or not coalesce((target.settings ->> 'ranked')::boolean, false) then 0
      else (array[24, 8, -8, -16, -22, -28])[least(player.player_place, 6)]
    end;

    insert into public.match_participants (
      match_id, user_id, place, progress, wpm, accuracy, mistakes,
      finished, finish_time_ms, xp_awarded, joined_at,
      correct_chars, keystrokes, correct_keystrokes, rating_change
    )
    values (
      match_id, player.user_id, player.player_place, player.progress,
      player.wpm, player.accuracy, player.mistakes, player.finished,
      player.finish_time_ms, award, player.joined_at,
      player.correct_chars, player.keystrokes, player.correct_keystrokes, rating_delta
    );

    select p.xp into current_xp from public.profiles p
    where p.id = player.user_id for update;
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
        wins = coalesce(p.wins, 0) + case when winner_user_id = player.user_id then 1 else 0 end,
        losses = coalesce(p.losses, 0) + case when winner_user_id = player.user_id then 0 else 1 end,
        rating = greatest(0, coalesce(p.rating, 800) + rating_delta),
        game_data = jsonb_set(
          jsonb_set(
            jsonb_set(
              jsonb_set(
                jsonb_set(coalesce(p.game_data, '{}'::jsonb), '{xp}', to_jsonb(total_xp), true),
                '{races}', to_jsonb(coalesce((p.game_data ->> 'races')::integer, 0) + 1), true
              ),
              '{wins}', to_jsonb(coalesce((p.game_data ->> 'wins')::integer, 0)
                + case when winner_user_id = player.user_id then 1 else 0 end), true
            ),
            '{best}', to_jsonb(greatest(coalesce(p.best_wpm, 0), player.wpm)), true
          ),
          '{rating}', to_jsonb(greatest(0, coalesce(p.rating, 800) + rating_delta)), true
        )
    where p.id = player.user_id;
  end loop;

  update public.race_rooms set status = 'finished' where id = p_room_id;
  return match_id;
end;
$function$;

create or replace function public.remove_race_room_player(p_room_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  target public.race_rooms%rowtype;
begin
  select * into target from public.race_rooms r where r.id = p_room_id for update;
  if not found or auth.uid() is null or target.created_by <> auth.uid() then
    raise exception 'Only the room host can remove players.';
  end if;
  if target.status is distinct from 'waiting' then
    raise exception 'Players cannot be removed after the race starts.';
  end if;
  if p_user_id = target.created_by then
    raise exception 'The host cannot remove themselves from the room.';
  end if;
  delete from public.room_members rm
  where rm.room_id = p_room_id and rm.user_id = p_user_id;
  if not found then raise exception 'Player is not in this room.'; end if;
end;
$function$;

create or replace function public.finish_timed_race_player(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  target public.race_rooms%rowtype;
  duration_seconds integer;
begin
  select * into target from public.race_rooms r where r.id = p_room_id for update;
  if not found or auth.uid() is null or not exists (
    select 1 from public.room_members rm
    where rm.room_id = p_room_id and rm.user_id = auth.uid()
  ) then raise exception 'You are not a member of this race room.'; end if;
  if target.status is distinct from 'racing' or target.started_at is null then
    raise exception 'This race is not running.';
  end if;
  if target.settings ->> 'mode' is distinct from 'time' then
    raise exception 'This room is not using a time trial.';
  end if;

  duration_seconds := (target.settings ->> 'duration')::integer;
  if pg_catalog.now() < target.started_at + pg_catalog.make_interval(secs => duration_seconds) then
    raise exception 'The time limit has not expired.';
  end if;

  update public.room_members
  set finished = true,
      finish_time_ms = coalesce(finish_time_ms, duration_seconds::bigint * 1000)
  where room_id = p_room_id;
  perform public.finish_race_room(p_room_id);
end;
$function$;

create or replace function public.leave_race_room(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  target public.race_rooms%rowtype;
begin
  select * into target from public.race_rooms r where r.id = p_room_id for update;
  if not found or auth.uid() is null then return; end if;

  if target.status = 'racing' then
    update public.room_members
    set finished = true,
        finish_time_ms = coalesce(finish_time_ms, 180000)
    where room_id = p_room_id and user_id = auth.uid() and not finished;
    if not found then return; end if;
    if not exists (
      select 1 from public.room_members rm
      where rm.room_id = p_room_id and not rm.finished
    ) then
      perform public.finish_race_room(p_room_id);
    end if;
    return;
  end if;

  delete from public.room_members rm
  where rm.room_id = p_room_id and rm.user_id = auth.uid();
  if not found then return; end if;

  if target.created_by = auth.uid() and target.status = 'waiting' then
    update public.race_rooms r
    set created_by = (
      select rm.user_id from public.room_members rm
      where rm.room_id = p_room_id order by rm.joined_at limit 1
    )
    where r.id = p_room_id
      and exists (select 1 from public.room_members rm where rm.room_id = p_room_id);
    if not found then
      update public.race_rooms r set status = 'finished'
      where r.id = p_room_id;
    end if;
    update public.room_members set ready = false where room_id = p_room_id;
  end if;
end;
$function$;

revoke all on function public.create_race_room(jsonb) from public, anon;
revoke all on function public.get_race_room_state(uuid) from public, anon;
revoke all on function public.join_race_room(text) from public, anon;
revoke all on function public.set_race_room_ready(uuid, boolean) from public, anon;
revoke all on function public.update_race_room_settings(uuid, jsonb) from public, anon;
revoke all on function public.start_race_room(uuid, text) from public, anon;
revoke all on function public.update_race_progress(uuid, text, integer, integer, integer) from public, anon;
revoke all on function public.finish_race_room(uuid) from public, anon;
revoke all on function public.remove_race_room_player(uuid, uuid) from public, anon;
revoke all on function public.finish_timed_race_player(uuid) from public, anon;
revoke all on function public.leave_race_room(uuid) from public, anon;

grant execute on function public.create_race_room(jsonb) to authenticated;
grant execute on function public.get_race_room_state(uuid) to authenticated;
grant execute on function public.join_race_room(text) to authenticated;
grant execute on function public.set_race_room_ready(uuid, boolean) to authenticated;
grant execute on function public.update_race_room_settings(uuid, jsonb) to authenticated;
grant execute on function public.start_race_room(uuid, text) to authenticated;
grant execute on function public.update_race_progress(uuid, text, integer, integer, integer) to authenticated;
grant execute on function public.finish_race_room(uuid) to authenticated;
grant execute on function public.remove_race_room_player(uuid, uuid) to authenticated;
grant execute on function public.finish_timed_race_player(uuid) to authenticated;
grant execute on function public.leave_race_room(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
