import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { AuthContext } from './AuthContext'
import { supabase } from '../lib/supabase'
import type { AuthProfile } from '../types/auth'
import { createAuthProfileIfMissing, getAuthProfile } from '../services/authService'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<AuthProfile | null>(null)
  const [loading, setLoading] = useState(Boolean(supabase))
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)
  const profileRequest = useRef(0)
  const authEventRevision = useRef(0)

  const loadProfile = useCallback(async (nextUser: User | null) => {
    const requestId = ++profileRequest.current
    if (!nextUser) {
      setProfile(null)
      setProfileError(null)
      setProfileLoading(false)
      return
    }

    setProfileLoading(true)
    setProfileError(null)
    try {
      const existingProfile = await getAuthProfile(nextUser)
      if (requestId !== profileRequest.current) return
      if (existingProfile) {
        setProfile(existingProfile)
      } else if (nextUser.user_metadata.registration_pending === true) {
        setProfile(null)
      } else {
        const createdProfile = await createAuthProfileIfMissing(nextUser)
        if (requestId !== profileRequest.current) return
        setProfile(createdProfile)
      }
      if (requestId !== profileRequest.current) return
      setProfileError(null)
      setProfileLoading(false)
      return
    } catch (error) {
      if (requestId !== profileRequest.current) return
      const profileError = error instanceof Error ? error : new Error('Player profile could not be loaded.')
      console.error('Could not load the authenticated user profile:', profileError)
      const metadataUsername = nextUser.user_metadata.username
      const metadataDisplayName = nextUser.user_metadata.display_name
        ?? nextUser.user_metadata.full_name
        ?? nextUser.user_metadata.name
      if (typeof metadataUsername === 'string') {
        setProfile({
          id: nextUser.id,
          username: metadataUsername,
          displayName: typeof metadataDisplayName === 'string' ? metadataDisplayName : metadataUsername,
        })
      } else {
        setProfile(null)
      }
      setProfileError('Your player profile could not be synchronized. Check profile permissions or contact support.')
      setProfileLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!supabase) return

    let active = true
    const revisionAtStart = authEventRevision.current
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authEventRevision.current += 1
      const currentUser = nextSession?.user ?? null
      setSession(nextSession)
      setUser(currentUser)
      setLoading(false)
      queueMicrotask(() => {
        if (active) void loadProfile(currentUser)
      })
    })

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active || authEventRevision.current !== revisionAtStart) return
      if (error) {
        console.error('Supabase session restoration failed:', error)
        setProfileError('Your sign-in session could not be restored. Please sign in again.')
        setLoading(false)
        return
      }
      setSession(data.session)
      setUser(data.session?.user ?? null)
      setLoading(false)
      void loadProfile(data.session?.user ?? null)
    }).catch((error: unknown) => {
      if (!active) return
      console.error('Supabase session restoration failed:', error)
      setProfileError('Your sign-in session could not be restored. Please sign in again.')
      setLoading(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
      profileRequest.current += 1
    }
  }, [loadProfile])

  const refreshProfile = useCallback(async () => loadProfile(user), [loadProfile, user])
  const signOut = useCallback(async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) {
      console.error('Supabase sign-out failed:', error)
      throw new Error('You could not be signed out. Please try again.')
    }
  }, [])

  const value = useMemo(
    () => ({
      user,
      session,
      profile,
      loading,
      profileLoading,
      profileError,
      isAuthenticated: Boolean(user),
      isGuest: user?.is_anonymous ?? false,
      refreshProfile,
      signOut,
    }),
    [user, session, profile, loading, profileLoading, profileError, refreshProfile, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
