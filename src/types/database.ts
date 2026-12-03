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

type ProfileTable = {
  Row: {
    id: string
    username: string
    display_name: string
    game_data: Json
    [key: string]: Json
  }
  Insert: {
    id?: string
    username: string
    display_name: string
    game_data?: Json
    [key: string]: Json | undefined
  }
  Update: {
    id?: string
    username?: string
    display_name?: string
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
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
