export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

type ExistingTable = {
  Row: Record<string, Json>
  Insert: Record<string, Json>
  Update: Record<string, Json>
  Relationships: []
}

export interface LeaderboardEntry {
  rank: number
  player_id: string
  username: string | null
  display_name: string
  avatar_url: string | null
  level: number
  xp: number
  rating: number
  best_wpm: number
  average_wpm: number
  accuracy: number
  races_count: number
  wins: number
  win_rate: number
}

export interface PublicProfileRpcRow {
  player_id: string
  unlocked_frames: (string | number)[] | null
}

export interface PublicProfileFrames {
  player_id: string
  unlocked_frames: string[]
}

export interface PublicProfileRecord {
  id: string
  username: string | null
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  level: number
  xp: number
  best_wpm: number
  average_wpm: number
  accuracy: number
  rating: number
  races_count: number
  wins: number
  losses: number
  created_at: string
  rank: number
  selected_frame: string | null
}

export interface PublicProfile extends PublicProfileRecord {
  unlocked_frames: string[]
}

/** Columns verified against the connected project on 2026-12-03. */
type ProfileTable = {
  Row: {
    id: string
    username: string | null
    display_name: string
    avatar_url: string | null
    created_at: string
    updated_at: string
    xp: number
    level: number
    best_wpm: number
    accuracy: number
    wins: number
    losses: number
    rating: number
    selected_frame: string
    bio: string | null
    /** Added by migration 20261203120000; absent before it is applied. */
    game_data: Json
    [key: string]: Json
  }
  Insert: {
    id?: string
    username?: string | null
    display_name: string
    avatar_url?: string | null
    xp?: number
    level?: number
    best_wpm?: number
    accuracy?: number
    wins?: number
    losses?: number
    rating?: number
    selected_frame?: string
    bio?: string | null
    game_data?: Json
    [key: string]: Json | undefined
  }
  Update: {
    id?: string
    username?: string | null
    display_name?: string
    avatar_url?: string | null
    xp?: number
    level?: number
    best_wpm?: number
    accuracy?: number
    wins?: number
    losses?: number
    rating?: number
    selected_frame?: string
    bio?: string | null
    game_data?: Json
    [key: string]: Json | undefined
  }
  Relationships: []
}

export interface Database {
  public: {
    Tables: {
      profiles: ProfileTable
      race_rooms: ExistingTable
      room_members: ExistingTable
      matches: ExistingTable
      match_participants: ExistingTable
      friendships: ExistingTable
      friend_requests: ExistingTable
      achievements: ExistingTable
      user_achievements: ExistingTable
      user_frame_unlocks: ExistingTable
      xp_events: ExistingTable
    }
    Views: Record<string, never>
    Functions: {
      join_room: {
        Args: { p_code: string }
        Returns: Json
      }
      username_available: {
        Args: { p_username: string }
        Returns: boolean
      }
      complete_registration: {
        Args: { p_username: string }
        Returns: boolean
      }
      search_players: {
        Args: { p_username: string }
        Returns: { id: string; username: string; display_name: string }[]
      }
      get_friend_network: {
        Args: Record<string, never>
        Returns: {
          request_id: string | null
          player_id: string
          username: string
          status: 'pending' | 'accepted' | 'rejected'
          direction: 'sent' | 'received' | 'friend'
        }[]
      }
      send_player_friend_request: {
        Args: { p_target_id: string }
        Returns: string | null
      }
      respond_to_friend_request: {
        Args: { p_request_id: string; p_accept: boolean }
        Returns: undefined
      }
      remove_player_friend: {
        Args: { p_friend_id: string }
        Returns: undefined
      }
      get_leaderboard: {
        Args: { p_scope: 'global' | 'friends'; p_limit: number; p_offset: number }
        Returns: LeaderboardEntry[]
      }
      get_public_profile_frames: {
        Args: { p_user_id: string }
        Returns: PublicProfileRpcRow[] | PublicProfileRpcRow | null
      }
      get_public_profile_record: {
        Args: { p_user_id: string }
        Returns: PublicProfileRecord[]
      }
      sync_earned_profile_frames: {
        Args: Record<string, never>
        Returns: undefined
      }
      create_race_room: {
        Args: { p_settings?: Json }
        Returns: Json
      }
      join_race_room: {
        Args: { p_room_code: string }
        Returns: Json
      }
      get_race_room_state: {
        Args: { p_room_id: string }
        Returns: Json
      }
      set_race_room_ready: {
        Args: { p_room_id: string; p_ready: boolean }
        Returns: undefined
      }
      update_race_room_settings: {
        Args: { p_room_id: string; p_settings: Json }
        Returns: undefined
      }
      start_race_room: {
        Args: { p_room_id: string; p_race_text: string }
        Returns: string
      }
      update_race_progress: {
        Args: {
          p_room_id: string
          p_typing_statuses: string
          p_correct_keystrokes: number
          p_keystrokes: number
          p_errors: number
        }
        Returns: undefined
      }
      finish_race_room: {
        Args: { p_room_id: string }
        Returns: string
      }
      finish_timed_race_player: {
        Args: { p_room_id: string }
        Returns: undefined
      }
      remove_race_room_player: {
        Args: { p_room_id: string; p_user_id: string }
        Returns: undefined
      }
      leave_race_room: {
        Args: { p_room_id: string }
        Returns: undefined
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
