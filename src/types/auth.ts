import type { Session, User } from '@supabase/supabase-js'

export interface AuthProfile {
  id: string
  username: string | null
  displayName: string
  avatarUrl: string | null
}

export interface AuthContextValue {
  user: User | null
  session: Session | null
  profile: AuthProfile | null
  loading: boolean
  profileLoading: boolean
  profileError: string | null
  /** Authenticated, but no profile row exists yet — username setup is required. */
  profileMissing: boolean
  /** Authenticated non-guest user who still needs to finish onboarding. */
  needsOnboarding: boolean
  isAuthenticated: boolean
  isGuest: boolean
  updateUsername: (username: string) => Promise<AuthProfile>
  updateDisplayName: (displayName: string) => Promise<AuthProfile>
  updateAvatar: (file: File) => Promise<AuthProfile>
  removeAvatar: () => Promise<AuthProfile>
  refreshProfile: () => Promise<void>
  signOut: () => Promise<void>
}
