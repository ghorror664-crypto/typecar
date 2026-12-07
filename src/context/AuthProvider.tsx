import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { AuthContext } from './AuthContext'
import { supabase } from '../lib/supabase'
import type { AuthProfile } from '../types/auth'
import {
  createAuthProfileIfMissing,
  getAuthProfile,
  isProfileComplete,
  removeAuthAvatar,
  updateAuthDisplayName,
  updateAuthUsername,
  uploadAuthAvatar,
  validateUsername,
} from '../services/authService'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<AuthProfile | null>(null)
  const [profileMissing, setProfileMissing] = useState(false)
  const [loading, setLoading] = useState(Boolean(supabase))
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)
  const profileRequest = useRef(0)
  const authEventRevision = useRef(0)
  const userRef = useRef<User | null>(null)

  const loadProfile = useCallback(async (nextUser: User | null) => {
    const requestId = ++profileRequest.current
    if (!nextUser) {
      setProfile(null)
      setProfileMissing(false)
      setProfileError(null)
      setProfileLoading(false)
      return
    }

    setProfileLoading(true)
    setProfileError(null)
    setProfileMissing(false)
    try {
      const existingProfile = await getAuthProfile(nextUser)
      if (requestId !== profileRequest.current) return

      if (existingProfile) {
        setProfile(existingProfile)
        setProfileMissing(!isProfileComplete(existingProfile))
      } else if (nextUser.is_anonymous) {
        const guestProfile = await createAuthProfileIfMissing(nextUser, { allowGeneratedUsername: true })
        if (requestId !== profileRequest.current) return
        setProfile(guestProfile)
        setProfileMissing(guestProfile === null)
      } else {
        // Signup and first-time OAuth profiles are created by the database
        // trigger. Do not insert or overwrite a profile from the client.
        setProfile(null)
        setProfileMissing(true)
      }

      if (requestId !== profileRequest.current) return
      setProfileError(null)
      setProfileLoading(false)
    } catch (error) {
      if (requestId !== profileRequest.current) return
      const reason = error instanceof Error ? error : new Error('Player profile could not be loaded.')
      console.error('Could not load the authenticated user profile:', reason)
      const metadataUsername = nextUser.user_metadata.username
      const metadataDisplayName = nextUser.user_metadata.display_name
        ?? nextUser.user_metadata.full_name
        ?? nextUser.user_metadata.name
      const fallbackProfile = typeof metadataUsername === 'string' && !validateUsername(metadataUsername)
        ? {
            id: nextUser.id,
            username: metadataUsername,
            displayName: typeof metadataDisplayName === 'string' ? metadataDisplayName : metadataUsername,
            avatarUrl: null,
          }
        : null
      setProfile(fallbackProfile)
      setProfileMissing(false)
      setProfileError('Your player profile could not be synchronized. Check profile permissions or contact support.')
      setProfileLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!supabase) return

    let active = true
    const revisionAtStart = authEventRevision.current
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      // getSession() below owns initial restoration; skip the duplicate event.
      if (event === 'INITIAL_SESSION') return
      authEventRevision.current += 1
      const currentUser = nextSession?.user ?? null
      const previousUserId = userRef.current?.id
      userRef.current = currentUser
      setSession(nextSession)
      setUser(currentUser)
      setLoading(false)
      if (event === 'TOKEN_REFRESHED' && currentUser?.id === previousUserId) return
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
      const restoredUser = data.session?.user ?? null
      userRef.current = restoredUser
      setSession(data.session)
      setUser(restoredUser)
      setLoading(false)
      void loadProfile(restoredUser)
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

  const updateUsername = useCallback(async (username: string) => {
    if (!user) throw new Error('Sign in to update your username.')
    const updatedProfile = await updateAuthUsername(user, username)
    setProfile(updatedProfile)
    return updatedProfile
  }, [user])

  const updateDisplayName = useCallback(async (displayName: string) => {
    if (!user) throw new Error('Sign in to update your name.')
    const updatedProfile = await updateAuthDisplayName(user, displayName)
    setProfile(updatedProfile)
    return updatedProfile
  }, [user])

  const updateAvatar = useCallback(async (file: File) => {
    if (!user) throw new Error('Sign in to update your avatar.')
    const updatedProfile = await uploadAuthAvatar(user, file)
    setProfile(updatedProfile)
    return updatedProfile
  }, [user])

  const removeAvatar = useCallback(async () => {
    if (!user) throw new Error('Sign in to remove your avatar.')
    const updatedProfile = await removeAuthAvatar(user)
    setProfile(updatedProfile)
    return updatedProfile
  }, [user])

  const refreshProfile = useCallback(async () => loadProfile(user), [loadProfile, user])
  const signOut = useCallback(async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) {
      console.error('Supabase sign-out failed:', error)
      throw new Error('You could not be signed out. Please try again.')
    }
    userRef.current = null
    setProfile(null)
    setProfileMissing(false)
    setProfileError(null)
  }, [])

  const isAuthenticated = Boolean(user)
  const value = useMemo(
    () => ({
      user,
      session,
      profile,
      loading,
      profileLoading,
      profileError,
      profileMissing,
      needsOnboarding: isAuthenticated && !user?.is_anonymous && profileMissing && !profileLoading && !profileError && !loading,
      isAuthenticated,
      isGuest: user?.is_anonymous ?? false,
      updateUsername,
      updateDisplayName,
      updateAvatar,
      removeAvatar,
      refreshProfile,
      signOut,
    }),
    [user, session, profile, loading, profileLoading, profileError, profileMissing, updateUsername, updateDisplayName, updateAvatar, removeAvatar, refreshProfile, signOut, isAuthenticated],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
