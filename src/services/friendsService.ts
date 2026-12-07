import { supabase } from '../lib/supabase'
import { supabaseConfigError } from '../lib/supabaseConfig'
import { getProfileFrameIndex } from '../utils/game'
import { getPublicProfileRecord } from './leaderboardService'

export interface PlayerSearchResult {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
  frame: number
}

export type FriendRelation = 'incoming' | 'outgoing' | 'friend'

export interface FriendNetworkEntry extends PlayerSearchResult {
  relation: FriendRelation
  requestId: string | null
}

export type FriendRequestResult =
  | { type: 'request'; requestId: string }
  | { type: 'accepted' | 'already_friends' | 'sent' | 'updated' }

function requireSupabase() {
  if (!supabase) throw new Error(supabaseConfigError ?? 'Supabase is not configured.')
  return supabase
}

function getFriendRpcErrorMessage(code: string, message: string, action: string): string {
  if (code === 'PGRST202') {
    return 'Supabase is connected, but its friend-search functions are missing. Apply migration 20261203162000_username_friend_search.sql in the Supabase SQL Editor, then try again.'
  }
  console.error(`${action} failed in Supabase:`, { code, message })
  return `${action} failed: ${message}`
}

export async function searchPlayers(query: string): Promise<PlayerSearchResult[]> {
  const username = query.trim().replace(/^@+/, '').toLowerCase()
  if (username.length < 3) return []

  const { data, error } = await requireSupabase().rpc('search_players', { p_username: username })
  if (error) {
    throw new Error(getFriendRpcErrorMessage(error.code, error.message, 'Player search'))
  }
  return Promise.all(data.map(async ({ id, username: resultUsername, display_name }) => {
    const profile = await getPublicProfileRecord(id)
    return {
      id,
      username: resultUsername,
      displayName: display_name,
      avatarUrl: profile?.avatar_url ?? null,
      frame: getProfileFrameIndex(profile?.selected_frame ?? null) ?? 0,
    }
  }))
}

export async function getFriendNetwork(): Promise<FriendNetworkEntry[]> {
  const { data, error } = await requireSupabase().rpc('get_friend_network')
  if (error) {
    throw new Error(getFriendRpcErrorMessage(error.code, error.message, 'Friend list loading'))
  }
  const entries = data.flatMap((entry) => {
    if (entry.direction !== 'sent' && entry.direction !== 'received' && entry.direction !== 'friend') {
      throw new Error('The server returned an unknown friend relationship.')
    }
    if (entry.status !== 'pending' && entry.status !== 'accepted' && entry.status !== 'rejected') {
      throw new Error('The server returned an unknown friend request status.')
    }
    if (entry.status === 'rejected') return []

    const relation: FriendRelation = entry.direction === 'sent'
      ? 'outgoing'
      : entry.direction === 'received'
        ? 'incoming'
        : 'friend'

    return {
      id: entry.player_id,
      username: entry.username,
      displayName: entry.username,
      avatarUrl: null,
      frame: 0,
      relation,
      requestId: entry.request_id,
    } satisfies FriendNetworkEntry
  })
  return Promise.all(entries.map(async (entry) => {
    const profile = await getPublicProfileRecord(entry.id)
    return {
      ...entry,
      avatarUrl: profile?.avatar_url ?? null,
      frame: getProfileFrameIndex(profile?.selected_frame ?? null) ?? 0,
    }
  }))
}

export async function sendPlayerFriendRequest(targetId: string): Promise<FriendRequestResult> {
  const { data, error } = await requireSupabase().rpc('send_player_friend_request', {
    p_target_id: targetId,
  })
  if (error) {
    throw new Error(getFriendRpcErrorMessage(error.code, error.message, 'Sending friend request'))
  }
  if (data === null) return { type: 'updated' }
  if (typeof data === 'string') {
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data)) {
      return { type: 'request', requestId: data }
    }
    if (data === 'sent' || data === 'accepted' || data === 'already_friends') {
      return { type: data }
    }
  }
  console.error('Friend request returned an unexpected response:', data)
  throw new Error('The friend request could not be confirmed. Refresh and try again.')
}

export async function respondToFriendRequest(requestId: string, accept: boolean): Promise<void> {
  const { error } = await requireSupabase().rpc('respond_to_friend_request', {
    p_request_id: requestId,
    p_accept: accept,
  })
  if (error) {
    throw new Error(getFriendRpcErrorMessage(error.code, error.message, 'Updating friend request'))
  }
}

export async function removePlayerFriend(friendId: string): Promise<void> {
  const { error } = await requireSupabase().rpc('remove_player_friend', {
    p_friend_id: friendId,
  })
  if (error) {
    throw new Error(getFriendRpcErrorMessage(error.code, error.message, 'Removing friend'))
  }
}
