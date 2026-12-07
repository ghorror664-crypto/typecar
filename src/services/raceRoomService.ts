import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { supabaseConfigError } from '../lib/supabaseConfig'
import type { Difficulty, Language, RacePlayer, RaceSettings } from '../types/game'
import { getProfileFrameIndex } from '../utils/game'

export type OnlineRaceStatus = 'waiting' | 'countdown' | 'racing' | 'finished'

export interface OnlineRaceParticipant extends RacePlayer {
  place: number | null
  xpEarned: number
  ratingChange: number
  typingStatuses: number[]
  keystrokes: number
  correctKeystrokes: number
}

export interface OnlineRaceRoom {
  id: string
  roomCode: string
  hostId: string
  status: OnlineRaceStatus
  maxPlayers: number
  settings: RaceSettings
  text: string | null
  startAt: string | null
  serverNow: string
  players: OnlineRaceParticipant[]
  matchId: string | null
}

interface RoomIdentity {
  room_id: string
  room_code: string
}

function requireSupabase() {
  if (!supabase) throw new Error(supabaseConfigError ?? 'Supabase is not configured.')
  return supabase
}

function roomRpcError(action: string, functionName: string, error: { code?: string; message: string }): Error {
  if (error.code === 'PGRST202') {
    return new Error(
      `Online race setup is missing in Supabase. The ${functionName} RPC is unavailable. Apply the online race migrations, including 20261204190000_online_race_rooms.sql and 20261207130000_flexible_online_races.sql, then reload the API schema cache. (${error.message})`,
    )
  }
  return new Error(`${action}: ${error.message}`)
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('The race server returned an invalid response.')
  }
  return value as Record<string, unknown>
}

function asString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`The race server returned an invalid ${field}.`)
  }
  return value
}

function asUuid(value: unknown, field: string): string {
  const uuid = asString(value, field)
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uuid)) {
    throw new Error(`The race server returned an invalid ${field}.`)
  }
  return uuid
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function normalizeSettings(value: unknown): RaceSettings {
  const raw = asRecord(value)
  const limit = asNumber(raw.limit)
  const len = asNumber(raw.len)
  const duration = asNumber(raw.duration, 60)
  const bots = asNumber(raw.bots)
  const mode = raw.mode ?? 'words'
  const lang = raw.lang
  const diff = raw.diff
  if (
    ![1, 2, 3, 4, 5, 6].includes(limit)
    || ![0, 1, 2, 3, 4, 5].includes(bots)
    || limit + bots > 6
    || ![15, 25, 40].includes(len)
    || (mode !== 'words' && mode !== 'time')
    || ![30, 60, 90].includes(duration)
    || (lang !== 'en' && lang !== 'uz' && lang !== 'ru')
    || (diff !== 'easy' && diff !== 'normal' && diff !== 'hard')
  ) {
    throw new Error('The race server returned invalid room settings.')
  }
  return {
    limit,
    len,
    mode,
    duration: duration as RaceSettings['duration'],
    bots,
    lang: lang as Language,
    diff: diff as Difficulty,
    ranked: raw.ranked === true,
  }
}

function normalizeIdentity(value: unknown): RoomIdentity {
  const row = asRecord(value)
  return {
    room_id: asString(row.id ?? row.room_id, 'room ID'),
    room_code: asString(row.room_code, 'room code'),
  }
}

function normalizeRoom(value: unknown, currentUserId: string): OnlineRaceRoom {
  const response = asRecord(value)
  const row = asRecord(response.room)
  if (!Array.isArray(response.members)) {
    throw new Error('The race server returned an invalid participant list.')
  }
  const status = row.status
  if (status !== 'waiting' && status !== 'countdown' && status !== 'racing' && status !== 'finished') {
    throw new Error('The race server returned an unknown room status.')
  }

  const players = response.members.map((rawParticipant): OnlineRaceParticipant => {
    const participant = asRecord(rawParticipant)
    const id = asUuid(participant.id ?? participant.user_id, 'participant ID')
    const username = typeof participant.username === 'string' ? participant.username : null
    const displayName = typeof participant.display_name === 'string' ? participant.display_name : null
    const name = displayName || username || 'Player'
    const frameId = typeof participant.selected_frame === 'string' ? participant.selected_frame : null
    return {
      id,
      n: name,
      me: id === currentUserId,
      bot: false,
      avatarUrl: typeof participant.avatar_url === 'string' ? participant.avatar_url : null,
      ready: participant.ready === true || participant.is_ready === true,
      frame: getProfileFrameIndex(frameId) ?? 0,
      progress: Math.max(0, Math.min(1, asNumber(participant.progress))),
      wpm: asNumber(participant.wpm),
      accuracy: asNumber(participant.accuracy, 100),
      errors: asNumber(participant.errors),
      finishTime: participant.finish_time_ms !== null && participant.finish_time_ms !== undefined
        ? asNumber(participant.finish_time_ms) / 1000
        : participant.finish_time === null || participant.finish_time === undefined
          ? null
          : asNumber(participant.finish_time),
      targetWpm: 0,
      place: typeof participant.place === 'number' ? participant.place : null,
      xpEarned: asNumber(participant.xp_earned),
      ratingChange: asNumber(participant.rating_change),
      typingStatuses: typeof participant.typing_statuses === 'string'
        ? [...participant.typing_statuses].map((status) => Number(status))
        : [],
      keystrokes: asNumber(participant.keystrokes),
      correctKeystrokes: asNumber(participant.correct_keystrokes),
    }
  })

  const startAt = typeof row.start_at === 'string' ? row.start_at : null
  if (startAt && !Number.isFinite(Date.parse(startAt))) {
    throw new Error('The race server returned an invalid start time.')
  }
  const serverNowValue = row.server_now ?? row.serverNow ?? response.server_now
  const serverNow = typeof serverNowValue === 'string'
    ? serverNowValue
    : new Date().toISOString()
  if (!Number.isFinite(Date.parse(serverNow))) {
    throw new Error('The race server returned an invalid server time.')
  }

  return {
    id: asUuid(row.id, 'room ID'),
    roomCode: asString(row.room_code, 'room code'),
    hostId: asUuid(row.host_id ?? row.created_by, 'room host'),
    status,
    maxPlayers: asNumber(row.max_players),
    settings: normalizeSettings(row.settings),
    text: typeof row.race_text === 'string' ? row.race_text : null,
    startAt,
    serverNow,
    players,
    matchId: typeof row.match_id === 'string' ? row.match_id : null,
  }
}

export async function createOnlineRaceRoom(settings: RaceSettings): Promise<RoomIdentity> {
  const { data, error } = await requireSupabase().rpc('create_race_room', {
    p_settings: { ...settings },
  })
  if (error) throw roomRpcError('Could not create race room', 'create_race_room', error)
  return normalizeIdentity(data)
}

export async function joinOnlineRaceRoom(code: string, userId: string): Promise<OnlineRaceRoom> {
  const { data, error } = await requireSupabase().rpc('join_race_room', {
    p_room_code: code.trim().toUpperCase(),
  })
  if (error) {
    if (error.code === 'PGRST202') {
      throw roomRpcError('Could not join race room', 'join_race_room', error)
    }
    const message = error.message.toLowerCase()
    if (message.includes('room not found')) throw new Error('Room not found. Check the code and try again.')
    if (message.includes('room full')) throw new Error('This race room is full.')
    if (message.includes('already started')) throw new Error('This race has already started.')
    throw new Error(`Could not join race room: ${error.message}`)
  }
  try {
    return normalizeRoom(data, userId)
  } catch (parseError) {
    throw new Error(
      `The room was joined, but its lobby data could not be read: ${parseError instanceof Error ? parseError.message : 'Invalid server response.'}`,
    )
  }
}

export async function getOnlineRaceRoom(roomId: string, userId: string): Promise<OnlineRaceRoom> {
  const { data, error } = await requireSupabase().rpc('get_race_room_state', {
    p_room_id: roomId,
  })
  if (error) throw roomRpcError('Could not load race room', 'get_race_room_state', error)
  try {
    return normalizeRoom(data, userId)
  } catch (parseError) {
    throw new Error(
      `Could not read the race room lobby data: ${parseError instanceof Error ? parseError.message : 'Invalid server response.'}`,
    )
  }
}

export async function setOnlineRaceReady(roomId: string, ready: boolean): Promise<void> {
  const { error } = await requireSupabase().rpc('set_race_room_ready', {
    p_room_id: roomId,
    p_ready: ready,
  })
  if (error) throw new Error(`Could not update ready status: ${error.message}`)
}

export async function updateOnlineRaceSettings(roomId: string, settings: RaceSettings): Promise<void> {
  const { error } = await requireSupabase().rpc('update_race_room_settings', {
    p_room_id: roomId,
    p_settings: {
      limit: settings.limit,
      len: settings.len,
      mode: settings.mode,
      duration: settings.duration,
      bots: settings.bots,
      lang: settings.lang,
      diff: settings.diff,
      ranked: settings.ranked,
    },
  })
  if (error) throw new Error(`Could not update race settings: ${error.message}`)
}

export async function removeOnlineRacePlayer(roomId: string, playerId: string): Promise<void> {
  const { error } = await requireSupabase().rpc('remove_race_room_player', {
    p_room_id: roomId,
    p_user_id: playerId,
  })
  if (error) throw new Error(`Could not remove player from race room: ${error.message}`)
}

export async function finishTimedRacePlayer(roomId: string): Promise<void> {
  const { error } = await requireSupabase().rpc('finish_timed_race_player', {
    p_room_id: roomId,
  })
  if (error) throw new Error(`Could not finish timed race: ${error.message}`)
}

export async function startOnlineRace(roomId: string, text: string): Promise<void> {
  const { error } = await requireSupabase().rpc('start_race_room', {
    p_room_id: roomId,
    p_race_text: text,
  })
  if (error) throw new Error(`Could not start race: ${error.message}`)
}

export async function publishOnlineRaceProgress(
  roomId: string,
  statuses: number[],
  correctKeystrokes: number,
  keystrokes: number,
  errors: number,
): Promise<void> {
  const { error } = await requireSupabase().rpc('update_race_progress', {
    p_room_id: roomId,
    p_typing_statuses: statuses.map((status) => String(status)).join(''),
    p_correct_keystrokes: correctKeystrokes,
    p_keystrokes: keystrokes,
    p_errors: errors,
  })
  if (error) throw new Error(`Race progress could not be synchronized: ${error.message}`)
}

export async function leaveOnlineRaceRoom(roomId: string): Promise<void> {
  const { error } = await requireSupabase().rpc('leave_race_room', {
    p_room_id: roomId,
  })
  if (error) throw new Error(`Could not leave race room: ${error.message}`)
}

export async function finalizeOnlineRace(roomId: string): Promise<void> {
  const { error } = await requireSupabase().rpc('finish_race_room', {
    p_room_id: roomId,
  })
  if (error) throw new Error(`Race results could not be finalized: ${error.message}`)
}

export function subscribeToOnlineRaceRoom(
  roomId: string,
  onChange: () => void,
  onStatus: (status: string) => void,
): RealtimeChannel {
  return requireSupabase()
    .channel(`race-room:${roomId}`)
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'race_rooms',
      filter: `id=eq.${roomId}`,
    }, onChange)
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'room_members',
      filter: `room_id=eq.${roomId}`,
    }, onChange)
    .subscribe((status) => onStatus(status))
}

export async function removeRaceRoomSubscription(channel: RealtimeChannel): Promise<void> {
  const status = await requireSupabase().removeChannel(channel)
  if (status !== 'ok') console.error('Could not clean up race realtime subscription:', status)
}
