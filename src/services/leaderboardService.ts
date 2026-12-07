import { supabase } from '../lib/supabase'
import { supabaseConfigError } from '../lib/supabaseConfig'
import type {
  LeaderboardEntry,
  PublicProfile,
  PublicProfileFrames,
  PublicProfileRecord,
} from '../types/database'

export type LeaderboardScope = 'global' | 'friends'

export const LEADERBOARD_UPDATED_EVENT = 'typerace:leaderboard-updated'
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function getLeaderboard(
  scope: LeaderboardScope,
  limit: number,
  offset: number,
): Promise<LeaderboardEntry[]> {
  if (!supabase) {
    throw new Error(supabaseConfigError ?? 'Supabase is not configured.')
  }

  const { data, error } = await supabase.rpc('get_leaderboard', {
    p_scope: scope,
    p_limit: limit,
    p_offset: offset,
  })

  if (error) {
    throw new Error(`Could not load the leaderboard: ${error.message}`)
  }

  return data
}

export async function getPublicProfileRecord(profileId: string): Promise<PublicProfileRecord | null> {
  if (!UUID_PATTERN.test(profileId)) {
    throw new Error('Cannot load public profile: the requested player ID is not a valid UUID.')
  }
  if (!supabase) {
    throw new Error(supabaseConfigError ?? 'Supabase is not configured.')
  }

  const { data, error } = await supabase.rpc('get_public_profile_record', {
    p_user_id: profileId,
  })
  if (error) {
    throw new Error(`Could not load public profile record: ${error.message}`)
  }

  const response: unknown = data
  if (!Array.isArray(response) || response.length > 1) {
    throw new Error('Public profile record returned an invalid response.')
  }
  const row: unknown = response[0]
  if (row === undefined) return null
  if (!isPublicProfileRow(row)) {
    throw new Error('Public profile record returned an invalid response.')
  }
  const {
    id,
    username,
    display_name: displayName,
    avatar_url: avatarUrl,
    bio,
    level,
    xp,
    best_wpm: bestWpm,
    average_wpm: averageWpm,
    accuracy,
    rating,
    races_count: racesCount,
    wins,
    losses,
    selected_frame: selectedFrameValue,
    created_at: createdAt,
    rank,
  } = row
  if (typeof id !== 'string' || !UUID_PATTERN.test(id) || id.toLowerCase() !== profileId.toLowerCase()) {
    throw new Error('Public profile record did not contain the requested player UUID.')
  }
  if (username !== null && typeof username !== 'string') {
    throw new Error('Public profile record returned an invalid username.')
  }
  if (displayName !== null && typeof displayName !== 'string') {
    throw new Error('Public profile record returned an invalid display name.')
  }
  if (avatarUrl !== null && typeof avatarUrl !== 'string') {
    throw new Error('Public profile record returned an invalid avatar URL.')
  }
  if (bio !== null && typeof bio !== 'string') {
    throw new Error('Public profile record returned an invalid bio.')
  }
  if (
    typeof level !== 'number' || !Number.isInteger(level) || level < 0
    || typeof xp !== 'number' || !Number.isFinite(xp) || xp < 0
    || typeof bestWpm !== 'number' || !Number.isFinite(bestWpm) || bestWpm < 0
    || typeof averageWpm !== 'number' || !Number.isFinite(averageWpm) || averageWpm < 0
    || typeof accuracy !== 'number' || !Number.isFinite(accuracy) || accuracy < 0
    || typeof rating !== 'number' || !Number.isFinite(rating) || rating < 0
    || typeof racesCount !== 'number' || !Number.isInteger(racesCount) || racesCount < 0
    || typeof wins !== 'number' || !Number.isInteger(wins) || wins < 0
    || typeof losses !== 'number' || !Number.isInteger(losses) || losses < 0
    || typeof rank !== 'number' || !Number.isInteger(rank) || rank < 1
    || typeof createdAt !== 'string'
    || !Number.isFinite(Date.parse(createdAt))
  ) {
    throw new Error('Public profile record returned invalid statistics or creation date.')
  }
  return {
    id,
    username,
    display_name: displayName,
    avatar_url: avatarUrl,
    bio,
    level,
    xp,
    best_wpm: bestWpm,
    average_wpm: averageWpm,
    accuracy,
    rating,
    races_count: racesCount,
    wins,
    losses,
    selected_frame: normalizeFrameId(selectedFrameValue, 'selected_frame'),
    created_at: createdAt,
    rank,
  }
}

function normalizeFrameId(value: unknown, field: string): string | null {
  if (value === null) return null
  if (typeof value === 'string' && value.trim()) return value.trim()
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0) return String(value)
  throw new Error(`Public profile returned invalid ${field}.`)
}

function isPublicProfileRow(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizePublicProfileFrames(value: unknown, requestedId: string): PublicProfileFrames {
  if (!isPublicProfileRow(value)) {
    throw new Error('Public profile frames returned an invalid response.')
  }
  const { player_id: playerId } = value
  if (typeof playerId !== 'string' || !UUID_PATTERN.test(playerId) || playerId.toLowerCase() !== requestedId.toLowerCase()) {
    throw new Error('Public profile frames did not contain the requested player UUID.')
  }

  const rawUnlockedFrames = value.unlocked_frames
  if (rawUnlockedFrames !== null && !Array.isArray(rawUnlockedFrames)) {
    throw new Error('Public profile frames returned invalid unlocked_frames.')
  }
  const unlockedFrames = (rawUnlockedFrames ?? []).map((frame: unknown) => {
    const frameValue = isPublicProfileRow(frame) ? frame.frame_id : frame
    const frameId = normalizeFrameId(frameValue, 'unlocked_frames')
    if (frameId === null) throw new Error('Public profile frames returned a null unlocked frame ID.')
    return frameId
  })

  return {
    player_id: playerId,
    unlocked_frames: unlockedFrames,
  }
}

export async function getPublicProfileFrames(profileId: string): Promise<PublicProfileFrames | null> {
  if (!UUID_PATTERN.test(profileId)) {
    throw new Error('Cannot load public profile: the requested player ID is not a valid UUID.')
  }
  if (!supabase) {
    throw new Error(supabaseConfigError ?? 'Supabase is not configured.')
  }

  const { data, error } = await supabase.rpc('get_public_profile_frames', {
    p_user_id: profileId,
  })

  if (error) {
    if (error.code === 'PGRST202' || ('status' in error && error.status === 404)) {
      throw new Error('Public profile details are unavailable: get_public_profile_frames returned 404/PGRST202.')
    }
    throw new Error(`Could not load public profile details: ${error.message}`)
  }

  const response: unknown = data
  if (Array.isArray(response) && response.length > 1) {
    throw new Error('Public profile frames returned more than one profile for the requested UUID.')
  }
  const row = Array.isArray(response) ? response[0] : response
  return row === null || row === undefined ? null : normalizePublicProfileFrames(row, profileId)
}

export async function getPublicProfile(profileId: string): Promise<PublicProfile | null> {
  const [record, frames] = await Promise.all([
    getPublicProfileRecord(profileId),
    getPublicProfileFrames(profileId),
  ])
  if (!record || !frames) return null
  return { ...record, unlocked_frames: frames.unlocked_frames }
}
