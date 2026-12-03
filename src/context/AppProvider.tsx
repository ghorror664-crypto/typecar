import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { AppContext } from './AppContext'
import { useProfile } from '../hooks/useProfile'
import { useAuth } from './useAuth'

export function AppProvider({ children }: { children: ReactNode }) {
  const { user, profile, profileError, profileLoading } = useAuth()
  const userId = user?.id ?? null
  const profileReady = Boolean(userId && profile?.id === userId && !profileLoading && !profileError)
  return (
    <AppProviderContent
      key={userId ?? 'guest'}
      userId={userId}
      profileReady={profileReady}
    >
      {children}
    </AppProviderContent>
  )
}

function AppProviderContent({
  children,
  userId,
  profileReady,
}: {
  children: ReactNode
  userId: string | null
  profileReady: boolean
}) {
  const [message, setMessage] = useState('')

  const toast = useCallback((next: string) => {
    setMessage(next)
  }, [])
  const onSyncError = useCallback(() => {
    toast('Profile sync unavailable. Changes remain saved on this device.')
  }, [toast])
  const { profile: gameProfile, setProfile } = useProfile(userId, profileReady, onSyncError)

  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(''), 1800)
    return () => window.clearTimeout(timer)
  }, [message])

  const value = useMemo(
    () => ({ profile: gameProfile, setProfile, toast }),
    [gameProfile, setProfile, toast],
  )

  return (
    <AppContext.Provider value={value}>
      {children}
      <div className={`toast ${message ? 'visible' : ''}`} role="status" aria-live="polite">
        {message}
      </div>
    </AppContext.Provider>
  )
}
