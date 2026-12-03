import type { Session, User } from '@supabase/supabase-js'

export interface AuthProfile {
  id: string
  username: string
  displayName: string
}

export interface AuthContextValue {
  user: User | null
  session: Session | null
  profile: AuthProfile | null
  loading: boolean
  profileLoading: boolean
  profileError: string | null
  isAuthenticated: boolean
  isGuest: boolean
  refreshProfile: () => Promise<void>
  signOut: () => Promise<void>
}
