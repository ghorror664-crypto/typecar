import { useEffect, useRef, useState } from 'react'
import type { Profile } from '../types/game'
import { getAuthGameProfile, saveAuthGameProfile } from '../services/authService'
import {
  loadAccountProfile,
  loadProfile,
  markAccountProfileMigrated,
  saveProfile,
  userProfileStorageKey,
} from '../services/storage'

export function useProfile(userId: string | null, canSync: boolean, onSyncError: () => void) {
  const [profile, setProfile] = useState<Profile>(() =>
    userId ? loadAccountProfile(userId) : loadProfile())
  const [profileOwnerId] = useState(userId)
  const [hydratedUserId, setHydratedUserId] = useState<string | null>(null)
  const initialProfile = useRef(profile)
  const syncErrorReported = useRef(false)

  useEffect(() => {
    syncErrorReported.current = false
    const localProfile = initialProfile.current

    if (!userId || !canSync) return

    let active = true
    void (async () => {
      try {
        const remoteProfile = await getAuthGameProfile(userId)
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
      void saveAuthGameProfile(userId, profile).then(() => {
        syncErrorReported.current = false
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
