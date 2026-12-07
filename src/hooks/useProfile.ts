import { useEffect, useRef, useState } from 'react'
import type { Profile } from '../types/game'
import { FRAMES } from '../types/game'
import {
  getAuthGameProfile,
  saveAuthGameProfile,
  syncAuthEarnedProfileFrames,
} from '../services/authService'
import { LEADERBOARD_UPDATED_EVENT } from '../services/leaderboardService'
import {
  loadAccountProfile,
  loadProfile,
  markAccountProfileMigrated,
  saveProfile,
  userProfileStorageKey,
} from '../services/storage'

export function useProfile(userId: string | null, canSync: boolean, onSyncError: () => void) {
  const [profile, setProfile] = useState<Profile>(() => {
    if (!userId) return loadProfile()
    return { ...loadAccountProfile(userId), selectedFrame: 0 }
  })
  const [profileOwnerId] = useState(userId)
  const [hydratedUserId, setHydratedUserId] = useState<string | null>(null)
  const initialProfile = useRef(profile)
  const syncErrorReported = useRef(false)
  const lastAttemptedFrameSync = useRef<string | null>(null)

  useEffect(() => {
    syncErrorReported.current = false
    lastAttemptedFrameSync.current = null
    const localProfile = initialProfile.current

    if (!userId || !canSync) return

    let active = true
    void (async () => {
      try {
        const remoteProfile = await getAuthGameProfile(userId, localProfile)
        if (!active) return
        if (remoteProfile) {
          setProfile(remoteProfile)
          saveProfile(remoteProfile, userProfileStorageKey(userId))
        } else {
          await saveAuthGameProfile(userId, localProfile)
          if (!active) return
        }
        markAccountProfileMigrated(userId)
        syncErrorReported.current = false
        setHydratedUserId(userId)
      } catch (error) {
        if (!active) return
        console.error('Authenticated game profile could not be synchronized:', error)
        if (!syncErrorReported.current) {
          syncErrorReported.current = true
          onSyncError()
        }
      }
    })()

    return () => {
      active = false
    }
  }, [canSync, onSyncError, userId])

  useEffect(() => {
    if (profileOwnerId !== userId) return
    const storageKey = userId ? userProfileStorageKey(userId) : undefined
    saveProfile(profile, storageKey)
    document.body.classList.toggle('reduced-motion', profile.rm)
    if (!userId || hydratedUserId !== userId) return

    const timer = window.setTimeout(() => {
      const earnedFrameProgress = FRAMES.slice(1).map(({ benchmark }) => [
        benchmark,
        profile.bench[benchmark] ?? 0,
      ] as const)
      const hasEarnedFrames = earnedFrameProgress.some(([, completed]) => completed >= 3)
      const frameProgressKey = JSON.stringify(earnedFrameProgress)

      void saveAuthGameProfile(userId, profile).then(async () => {
        try {
          if (hasEarnedFrames && lastAttemptedFrameSync.current !== frameProgressKey) {
            lastAttemptedFrameSync.current = frameProgressKey
            await syncAuthEarnedProfileFrames(userId)
          }
          syncErrorReported.current = false
        } finally {
          window.dispatchEvent(new Event(LEADERBOARD_UPDATED_EVENT))
        }
      }).catch((error: unknown) => {
        console.error('Authenticated game profile could not be synchronized:', error)
        if (!syncErrorReported.current) {
          syncErrorReported.current = true
          onSyncError()
        }
      })
    }, 500)

    return () => window.clearTimeout(timer)
  }, [onSyncError, profile, profileOwnerId, userId, hydratedUserId])

  return { profile, setProfile }
}
