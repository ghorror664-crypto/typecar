import type { AuthError, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { supabaseConfigError } from '../lib/supabaseConfig'
import type { AuthProfile } from '../types/auth'
import type { Json } from '../types/database'
import { FRAMES } from '../types/game'
import type { Profile } from '../types/game'
import { getProfileFrameId, getProfileFrameIndex } from '../utils/game'
import { normalizeProfile } from './storage'

function requireSupabase() {
  if (!supabase) {
    throw new Error(supabaseConfigError ?? 'Supabase is not configured.')
  }
  return supabase
}

function messageFrom(error: Pick<AuthError, 'message'>): string {
  const message = error.message.toLowerCase()
  if (message.includes('invalid login credentials')) return 'That email or password is incorrect.'
  if (message.includes('email not confirmed')) return 'Verify your email address before signing in.'
  if (
    message.includes('user already registered')
    || message.includes('email') && /already|duplicate|unique|registered/.test(message)
  ) {
    return 'An account with this email already exists. Sign in instead.'
  }
  if (message.includes('database error saving new user')) {
    return 'We couldn’t finish setting up the account. This may be a temporary database issue; try again, or contact support if it continues.'
  }
  if (message.includes('password should be at least') || message.includes('weak_password')) {
    return 'Your password must be at least 8 characters.'
  }
  if (message.includes('provider is not enabled') || message.includes('unsupported provider')) {
    return 'Google sign-in is not enabled for this project. Please use email sign-in.'
  }
  if (message.includes('rate limit') || message.includes('too many requests')) {
    return 'Too many attempts. Wait a moment and try again.'
  }
  if (message.includes('otp_expired') || message.includes('token has expired') || message.includes('expired')) {
    return 'That code has expired. Request a new one and try again.'
  }
  if (
    message.includes('invalid otp')
    || message.includes('token is invalid')
    || message.includes('otp_invalid')
    || message.includes('invalid token')
  ) {
    return 'That code is incorrect. Check it and try again.'
  }
  if (message.includes('email rate limit exceeded')) {
    return 'Too many codes were requested. Wait a few minutes before trying again.'
  }
  if (
    message.includes('username') && /unique|duplicate|already/.test(message)
    || message.includes('profiles_username_normalized_unique_idx')
  ) {
    return 'That username is already taken. Choose another.'
  }
  if (message.includes('failed to fetch') || message.includes('network')) {
    return 'Connection problem. Check your internet connection and try again.'
  }
  return 'We couldn’t complete that request. Please try again.'
}

function throwFriendly(error: Pick<AuthError, 'message'>): never {
  console.error('Authentication request failed:', {
    message: error.message,
    code: 'code' in error ? error.code : undefined,
  })
  throw new Error(messageFrom(error))
}

export function authErrorMessage(reason: unknown, fallback: string): string {
  if (!(reason instanceof Error)) return fallback
  const message = reason.message.toLowerCase()
  if (message.includes('failed to fetch') || message.includes('network') || message.includes('timeout')) {
    return 'Connection problem. Check your internet connection and try again.'
  }
  return reason.message
}

const reservedUsernames = new Set([
  'admin', 'administrator', 'root', 'support', 'moderator', 'mod', 'staff',
  'typerace', 'admin1', 'anonymous', 'guest', 'system', 'null', 'undefined',
])

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase()
}

export function validateUsername(username: string): string | null {
  const normalized = normalizeUsername(username)
  if (!/^[a-z0-9_]{3,20}$/.test(normalized)) {
    return 'Use 3–20 characters: lowercase letters, numbers, and underscores only.'
  }
  if (reservedUsernames.has(normalized)) {
    return 'That username is reserved. Choose another.'
  }
  return null
}

export function isProfileComplete(profile: AuthProfile | null): boolean {
  return Boolean(profile && typeof profile.username === 'string' && !validateUsername(profile.username))
}

export function normalizeRoomCode(code: string): string {
  return code.toUpperCase()
}

export function validateGuestUsername(username: string): string | null {
  if (!/^[a-z0-9_]{3,16}$/.test(username)) {
    return 'Use 3–16 characters: lowercase letters, numbers, and underscores.'
  }
  if (reservedUsernames.has(username)) {
    return 'That username is reserved. Choose another.'
  }
  return null
}

export async function joinRoomByCode(codeInput: string): Promise<string> {
  const code = normalizeRoomCode(codeInput)
  if (!/^[A-Z0-9]{5}$/.test(code)) throw new Error('Invalid room code')
  const client = requireSupabase()
  const { data, error } = await client.rpc('join_race_room', { p_room_code: code })
  if (!error) {
    if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
      const roomCode = data.room_code
      if (typeof roomCode === 'string') return roomCode
    }
    throw new Error('The race server returned an invalid room response.')
  }

  console.error('Joining room failed:', {
    message: error.message,
    code: error.code,
    details: error.details,
    hint: error.hint,
  })
  const message = error.message.toLowerCase()
  if (message.includes('room not found') || message.includes('room_not_found')) {
    throw new Error('Room not found. Check the invite link or go back home.')
  }
  if (message.includes('room full') || message.includes('room_full')) {
    throw new Error('This room is full. Go back home and try another room.')
  }
  if (message.includes('race already started') || message.includes('race_already_started') || message.includes('already started')) {
    throw new Error('This race has already started. Please wait for the next race.')
  }
  throw new Error(authErrorMessage(error, 'Could not join this room. Please try again.'))
}

export async function joinAsGuest(usernameInput: string): Promise<User> {
  const username = usernameInput.toLowerCase()
  const usernameError = validateGuestUsername(username)
  if (usernameError) throw new Error(usernameError)
  const client = requireSupabase()
  const { data: sessionData, error: sessionError } = await client.auth.getSession()
  if (sessionError) throwFriendly(sessionError)

  let user = sessionData.session?.user
  if (!user) {
    const { data, error } = await client.auth.signInAnonymously()
    if (error) throwFriendly(error)
    if (!data.user) throw new Error('Guest sign-in did not return a user. Please try again.')
    user = data.user
  } else if (!user.is_anonymous) {
    throw new Error('You are already signed in. Continue to your account.')
  }

  await createAuthProfileIfMissing(user, { allowGeneratedUsername: true })
  const { data: updatedProfile, error: profileError } = await client
    .from('profiles')
    .update({ username, display_name: username })
    .eq('id', user.id)
    .select('id')
    .maybeSingle()
  if (profileError) {
    console.error('Could not update the guest profile:', profileError)
    if (profileError.code === '23505') {
      throw new Error('That username is taken, try another')
    }
    throw new Error('Your guest profile could not be saved. Check your connection and try again.')
  }
  if (!updatedProfile) throw new Error('Your guest profile could not be found. Please try again.')
  return user
}

export async function upgradeGuest(email: string): Promise<void> {
  const normalizedEmail = email.trim()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('Enter a valid email address.')
  }
  const client = requireSupabase()
  const { data, error } = await client.auth.updateUser({ email: normalizedEmail })
  if (error) throwFriendly(error)
  if (!data.user) throw new Error('The account upgrade could not be started. Please try again.')
}

export async function verifyGuestUpgradeOtp(email: string, token: string): Promise<void> {
  const client = requireSupabase()
  const { data, error } = await client.auth.verifyOtp({
    email: email.trim(),
    token: token.trim(),
    type: 'email_change',
  })
  if (error) throwFriendly(error)
  if (!data.user || data.user.is_anonymous) {
    throw new Error('The email could not be verified. Check the code or request a new one.')
  }
}

/**
 * The database RPC is the source of truth. It normalises case and whitespace and
 * returns a boolean without exposing other users' profile data.
 */
export async function checkUsernameAvailability(username: string): Promise<boolean | null> {
  if (!supabase) return null
  const normalized = normalizeUsername(username)
  if (validateUsername(normalized)) return false
  try {
    const { data, error } = await supabase.rpc('username_available', {
      p_username: normalized,
    })

    if (error) {
      console.error('Username availability check failed:', {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      })
      return null
    }
    if (typeof data !== 'boolean') {
      console.error('Username availability check returned an unexpected response:', data)
      return null
    }
    return data
  } catch (reason) {
    console.error('Username availability request could not be completed:', reason)
    return null
  }
}

/** Starts email registration; the Supabase email template controls OTP delivery. */
export async function sendRegistrationOtp(email: string): Promise<void> {
  const client = requireSupabase()
  const normalizedEmail = email.trim()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('Enter a valid email address.')
  }

  const { error } = await client.auth.signInWithOtp({
    email: normalizedEmail,
    options: { shouldCreateUser: true },
  })
  if (error) throwFriendly(error)
}

/** Passwordless sign-in for accounts created with the OTP registration flow. */
export async function sendLoginOtp(email: string): Promise<void> {
  const client = requireSupabase()
  const normalizedEmail = email.trim()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('Enter a valid email address.')
  }
  const { error } = await client.auth.signInWithOtp({
    email: normalizedEmail,
    options: { shouldCreateUser: false },
  })
  if (error) throwFriendly(error)
}

export async function verifyRegistrationOtp(email: string, token: string): Promise<User> {
  const client = requireSupabase()
  const { data, error } = await client.auth.verifyOtp({
    email: email.trim(),
    token: token.trim(),
    type: 'email',
  })
  if (error) throwFriendly(error)
  if (!data.user || !data.session) {
    throw new Error('Your email could not be verified. Request a new code and try again.')
  }
  return data.user
}

/**
 * Completes registration through the database function and verifies the
 * resulting profile before allowing the UI to continue.
 */
export async function finishRegistration(user: User, usernameInput: string): Promise<AuthProfile> {
  const client = requireSupabase()
  const username = normalizeUsername(usernameInput)
  const usernameError = validateUsername(username)
  if (usernameError) throw new Error(usernameError)

  const { data: sessionData, error: sessionError } = await client.auth.getSession()
  if (sessionError) throwFriendly(sessionError)
  const sessionUser = sessionData.session?.user
  if (!sessionUser || sessionUser.id !== user.id) {
    throw new Error('Your verification session has expired. Request a new code and try again.')
  }

  const available = await checkUsernameAvailability(username)
  if (available === null) {
    throw new Error('Username availability could not be confirmed. Check your connection and try again.')
  }
  if (!available) {
    throw new Error('That username is already taken. Choose another.')
  }

  const { data: completed, error } = await client.rpc('complete_registration', {
    p_username: username,
  })
  if (error) throwFriendly(error)
  if (completed !== true) {
    throw new Error('That username could not be assigned. It may have just been taken; choose another and try again.')
  }

  const savedProfile = await getAuthProfile(user)
  if (!savedProfile || savedProfile.username !== username) {
    throw new Error('Registration was not confirmed. Your profile does not have the selected username yet.')
  }
  return savedProfile
}

export async function loginWithEmail(email: string, password: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.auth.signInWithPassword({ email: email.trim(), password })
  if (error) throwFriendly(error)
}

export async function sendPasswordReset(email: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${window.location.origin}/reset-password`,
  })
  if (error) throwFriendly(error)
}

export async function updatePassword(password: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.auth.updateUser({ password })
  if (error) throwFriendly(error)
}

export async function signInWithGoogle(): Promise<void> {
  const client = requireSupabase()
  const { data, error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
      skipBrowserRedirect: true,
    },
  })
  if (error) throwFriendly(error)
  if (!data.url) throw new Error('Google sign-in did not return an authorization URL.')

  // Lightweight provider preflight so a disabled provider produces a readable
  // error on this page instead of a dead redirect. A successful preflight is an
  // opaque redirect and still leaves the real navigation to window.location.
  let response: Response
  try {
    response = await fetch(data.url, { redirect: 'manual' })
  } catch (reason) {
    console.error('Google OAuth provider preflight failed:', reason)
    throw new Error('Connection problem. Check your internet connection and try again.')
  }
  if (response.status >= 400) {
    let responseBody: unknown
    try {
      responseBody = await response.json()
    } catch (reason) {
      console.error('Google OAuth provider returned an unreadable error response:', reason)
    }

    const responseMessage = typeof responseBody === 'object' && responseBody !== null
      && 'msg' in responseBody && typeof responseBody.msg === 'string'
      ? responseBody.msg.toLowerCase()
      : ''
    const errorCode = typeof responseBody === 'object' && responseBody !== null
      && 'error_code' in responseBody && typeof responseBody.error_code === 'string'
      ? responseBody.error_code
      : ''

    if (errorCode === 'validation_failed' && responseMessage.includes('provider is not enabled')) {
      throw new Error('Google sign-in is not enabled for this Supabase project. Please use email sign-in or ask the administrator to enable Google.')
    }
    if (responseMessage.includes('redirect') && responseMessage.includes('not allowed')) {
      throw new Error('Google sign-in redirect is not allowed. Add this app URL to the Supabase redirect URL allow list.')
    }
    throw new Error('Google sign-in could not be started. Check the Supabase Google provider setup and try again.')
  }

  window.location.assign(data.url)
}

export async function getAuthProfile(user: Pick<User, 'id'>): Promise<AuthProfile | null> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('profiles')
    .select('id, username, display_name, avatar_url')
    .eq('id', user.id)
    .maybeSingle()

  if (error) {
    console.error('Authenticated profile lookup failed:', {
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
    })
    throw new Error('Your account profile could not be loaded. Check profile permissions or contact support.')
  }
  if (data) {
    return {
      id: data.id,
      username: data.username,
      displayName: data.display_name,
      avatarUrl: data.avatar_url,
    }
  }
  return null
}

function getAvatarExtension(contentType: string): string | null {
  if (contentType === 'image/jpeg') return 'jpg'
  if (contentType === 'image/png') return 'png'
  if (contentType === 'image/webp') return 'webp'
  return null
}

function getAvatarObjectPath(url: string | null, userId: string): string | null {
  if (!url) return null
  try {
    const path = decodeURIComponent(new URL(url).pathname.split('/storage/v1/object/public/avatars/')[1] ?? '')
    return path.startsWith(`${userId}/`) && /^avatar\.(jpg|png|webp)$/.test(path.slice(userId.length + 1))
      ? path
      : null
  } catch {
    return null
  }
}

export async function uploadAuthAvatar(user: Pick<User, 'id'>, file: File): Promise<AuthProfile> {
  const extension = getAvatarExtension(file.type)
  if (!extension) throw new Error('Choose a JPEG, PNG, or WebP image.')
  if (file.size > 5 * 1024 * 1024) throw new Error('Avatar image must be 5 MB or smaller.')

  const client = requireSupabase()
  const currentProfile = await getAuthProfile(user)
  if (!currentProfile) throw new Error('Your account profile could not be found.')

  const objectPath = `${user.id}/avatar.${extension}`
  const previousObjectPath = getAvatarObjectPath(currentProfile.avatarUrl, user.id)
  let previousFile: Blob | null = null
  if (previousObjectPath === objectPath) {
    const { data, error } = await client.storage.from('avatars').download(objectPath)
    if (error) {
      console.error('Could not preserve the current avatar before replacement:', error)
      throw new Error(`The current avatar could not be preserved: ${error.message}`)
    }
    previousFile = data
  }

  const { error: uploadError } = await client.storage
    .from('avatars')
    .upload(objectPath, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: true,
    })
  if (uploadError) {
    console.error('Avatar upload failed:', uploadError)
    throw new Error(`Avatar upload failed: ${uploadError.message}`)
  }

  const publicUrl = client.storage.from('avatars').getPublicUrl(objectPath).data.publicUrl
  const avatarUrl = `${publicUrl}?v=${Date.now()}`
  const { data, error: profileError } = await client
    .from('profiles')
    .update({ avatar_url: avatarUrl })
    .eq('id', user.id)
    .select('avatar_url')
    .single()

  if (profileError || data.avatar_url !== avatarUrl) {
    if (previousFile) {
      const { error: restoreError } = await client.storage.from('avatars').upload(objectPath, previousFile, {
        cacheControl: '3600',
        contentType: previousFile.type || `image/${extension}`,
        upsert: true,
      })
      if (restoreError) console.error('Could not restore the previous avatar after profile update failed:', restoreError)
    } else if (previousObjectPath !== objectPath) {
      const { error: cleanupError } = await client.storage.from('avatars').remove([objectPath])
      if (cleanupError) console.error('Could not clean up an unreferenced uploaded avatar:', cleanupError)
    }
    if (profileError) {
      console.error('Could not save the avatar URL to the authenticated profile:', profileError)
      throw new Error(`Avatar uploaded but profile could not be updated: ${profileError.message}`)
    }
    throw new Error('Avatar URL was not saved to the authenticated profile.')
  }

  if (previousObjectPath && previousObjectPath !== objectPath) {
    const { error: removeError } = await client.storage.from('avatars').remove([previousObjectPath])
    if (removeError) console.error('Could not remove the previous avatar after replacement:', removeError)
  }

  return { ...currentProfile, avatarUrl }
}

export async function removeAuthAvatar(user: Pick<User, 'id'>): Promise<AuthProfile> {
  const client = requireSupabase()
  const currentProfile = await getAuthProfile(user)
  if (!currentProfile) throw new Error('Your account profile could not be found.')

  const { error } = await client
    .from('profiles')
    .update({ avatar_url: null })
    .eq('id', user.id)
    .select('avatar_url')
    .single()
  if (error) {
    console.error('Could not remove the avatar URL from the authenticated profile:', error)
    throw new Error(`Avatar could not be removed: ${error.message}`)
  }

  const objectPath = getAvatarObjectPath(currentProfile.avatarUrl, user.id)
  if (objectPath) {
    const { error: removeError } = await client.storage.from('avatars').remove([objectPath])
    if (removeError) {
      console.error('Avatar URL was cleared but its storage object could not be deleted:', removeError)
      throw new Error(`Avatar was removed from your profile, but its file could not be deleted: ${removeError.message}`)
    }
  }
  return { ...currentProfile, avatarUrl: null }
}

export async function updateAuthUsername(
  user: Pick<User, 'id'>,
  usernameInput: string,
): Promise<AuthProfile> {
  const username = normalizeUsername(usernameInput)
  const usernameError = validateUsername(username)
  if (usernameError) throw new Error(usernameError)

  const existingProfile = await getAuthProfile(user)
  if (!existingProfile) {
    throw new Error('Your account profile could not be found. Please try again.')
  }
  if (existingProfile.username === username) return existingProfile

  const client = requireSupabase()
  const { data, error } = await client
    .from('profiles')
    .update({ username })
    .eq('id', user.id)
    .select('id')
    .maybeSingle()

  if (error) throwFriendly(error)
  if (!data) {
    throw new Error('Your username could not be saved. Check your connection and try again.')
  }

  const updatedProfile = await getAuthProfile(user)
  if (!updatedProfile) {
    throw new Error('Your username was saved, but your profile could not be refreshed.')
  }
  return updatedProfile
}

export async function updateAuthDisplayName(
  user: Pick<User, 'id'>,
  displayNameInput: string,
): Promise<AuthProfile> {
  const displayName = displayNameInput.trim()
  if (!displayName) throw new Error('Name is required.')
  if (displayName.length > 40) throw new Error('Name must be 40 characters or fewer.')

  const existingProfile = await getAuthProfile(user)
  if (!existingProfile) {
    throw new Error('Your account profile could not be found. Please try again.')
  }
  if (existingProfile.displayName === displayName) return existingProfile

  const client = requireSupabase()
  const { data, error } = await client
    .from('profiles')
    .update({ display_name: displayName })
    .eq('id', user.id)
    .select('id')
    .maybeSingle()

  if (error) throwFriendly(error)
  if (!data) {
    throw new Error('Your name could not be saved. Check your connection and try again.')
  }

  const updatedProfile = await getAuthProfile(user)
  if (!updatedProfile) {
    throw new Error('Your name was saved, but your profile could not be refreshed.')
  }
  return updatedProfile
}

/**
 * Creates at most one profile row for an authenticated user. Existing rows are
 * never overwritten. Returns null when no usable username exists and generated
 * usernames are not allowed (so the username-setup step can take over).
 */
export async function createAuthProfileIfMissing(
  user: User,
  options: { allowGeneratedUsername?: boolean } = {},
): Promise<AuthProfile | null> {
  const existing = await getAuthProfile(user)
  if (existing) return existing

  const client = requireSupabase()
  const emailName = user.email?.split('@')[0] ?? ''
  const metadataUsername = user.user_metadata.username
  const candidate = typeof metadataUsername === 'string' ? normalizeUsername(metadataUsername) : ''
  let username = candidate
  if (validateUsername(username)) {
    if (!options.allowGeneratedUsername) return null
    username = `racer_${user.id.replace(/-/g, '').slice(0, 14).toLowerCase()}`
  }
  const metadataDisplayName = user.user_metadata.display_name
    ?? user.user_metadata.full_name
    ?? user.user_metadata.name
  const displayName = typeof metadataDisplayName === 'string' && metadataDisplayName.trim()
    ? metadataDisplayName.trim()
    : emailName || username

  const { error } = await client
    .from('profiles')
    .upsert(
      { id: user.id, username, display_name: displayName },
      { onConflict: 'id', ignoreDuplicates: true },
    )

  if (error) {
    console.error('Could not create the authenticated user profile:', error)
    throw new Error('You’re signed in, but your player profile could not be loaded. Check your connection or contact support.')
  }

  const persistedProfile = await getAuthProfile(user)
  if (!persistedProfile) {
    throw new Error('Your account is active, but its player profile could not be found. Please contact support.')
  }
  return persistedProfile
}

export async function getAuthGameProfile(userId: string, fallbackProfile?: Profile): Promise<Profile | null> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('profiles')
    .select('game_data, selected_frame')
    .eq('id', userId)
    .maybeSingle()

  if (error) {
    if (error.code === '42703' || error.code === 'PGRST204') {
      throw new Error('The profiles.game_data column is missing. Apply migration 20261203164400_fix_game_data_and_friend_request_rpc.sql in Supabase.')
    }
    throw new Error(`Player profile could not be loaded: ${error.message}`)
  }
  if (!data) throw new Error('The authenticated player profile row is missing.')
  const hasGameData = Boolean(
    data?.game_data
    && typeof data.game_data === 'object'
    && !Array.isArray(data.game_data)
    && Object.keys(data.game_data).length > 0,
  )
  let gameProfile: Profile
  if (hasGameData) {
    gameProfile = normalizeProfile(data.game_data)
  } else {
    if (!fallbackProfile) return null
    gameProfile = { ...fallbackProfile }
    await saveAuthGameProfile(userId, fallbackProfile)
  }

  const databaseFrameId = typeof data.selected_frame === 'string' ? data.selected_frame : null
  gameProfile.selectedFrame = getProfileFrameIndex(databaseFrameId) ?? 0
  return gameProfile
}

export async function saveAuthGameProfile(userId: string, profile: Profile): Promise<void> {
  const client = requireSupabase()
  const gameData = JSON.parse(JSON.stringify(profile)) as Json
  const { data, error } = await client
    .from('profiles')
    .update({ game_data: gameData })
    .eq('id', userId)
    .select('id')
    .maybeSingle()

  if (error) {
    console.error('Could not save the authenticated player profile:', error)
    if (error.code === '42703' || error.code === 'PGRST204') {
      throw new Error('The profiles.game_data column is missing. Apply migration 20261203164400_fix_game_data_and_friend_request_rpc.sql in Supabase.')
    }
    throw new Error('Player profile changes could not be synchronized.')
  }
  if (!data) throw new Error('The authenticated player profile row is missing.')
}

export async function syncAuthEarnedProfileFrames(userId?: string): Promise<void> {
  const client = requireSupabase()
  const { error: syncError } = await client.rpc('sync_earned_profile_frames')
  if (syncError) {
    console.error('Could not synchronize earned profile frames:', {
      userId,
      message: syncError.message,
      code: syncError.code,
      details: syncError.details,
      hint: syncError.hint,
    })
    if (syncError.code === 'PGRST202' || ('status' in syncError && syncError.status === 404)) {
      throw new Error('Earned profile frames need a database update. Apply migration 20261204174100_sync_earned_profile_frames.sql in the Supabase SQL Editor.')
    }
    throw new Error(`Earned profile frames could not be synchronized: ${syncError.message}`)
  }
}

export async function getAuthUnlockedProfileFrames(userId: string): Promise<string[]> {
  const client = requireSupabase()
  await syncAuthEarnedProfileFrames(userId)
  const { data, error } = await client
    .from('user_frame_unlocks')
    .select('frame_id')
    .eq('user_id', userId)

  if (error) {
    console.error('Could not load unlocked authenticated profile frames:', {
      userId,
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
    })
    throw new Error(`Unlocked profile frames could not be loaded: ${error.message}`)
  }

  return data.flatMap(({ frame_id: frameId }) => {
    if (typeof frameId !== 'string') return []
    const frameIndex = getProfileFrameIndex(frameId)
    const canonicalId = frameIndex === null ? null : getProfileFrameId(frameIndex)
    return canonicalId ? [canonicalId] : []
  })
}

export async function selectAuthProfileFrame(userId: string, frameId: string): Promise<boolean> {
  const client = requireSupabase()
  if (frameId !== 'default') {
    const { data: unlockedFrame, error: unlockError } = await client
      .from('user_frame_unlocks')
      .select('frame_id')
      .eq('user_id', userId)
      .eq('frame_id', frameId)
      .maybeSingle()

    if (unlockError) {
      console.error('Could not verify the authenticated profile frame unlock:', {
        userId,
        frameId,
        message: unlockError.message,
        code: unlockError.code,
        details: unlockError.details,
        hint: unlockError.hint,
      })
      throw new Error(`Profile frame unlock could not be verified: ${unlockError.message}`)
    }
    if (!unlockedFrame) {
      const frameIndex = getProfileFrameIndex(frameId)
      const benchmark = frameIndex === null ? undefined : FRAMES[frameIndex]?.benchmark
      if (benchmark === undefined || benchmark === 0) return false

      const { data: profileData, error: profileError } = await client
        .from('profiles')
        .select('game_data')
        .eq('id', userId)
        .single()

      if (profileError) {
        console.error('Could not verify qualifying profile frame progress:', {
          userId,
          frameId,
          message: profileError.message,
          code: profileError.code,
          details: profileError.details,
          hint: profileError.hint,
        })
        throw new Error(`Profile frame progress could not be verified: ${profileError.message}`)
      }

      const gameData = profileData.game_data
      const bench = typeof gameData === 'object' && gameData !== null && !Array.isArray(gameData)
        ? gameData.bench
        : null
      const completedRuns = typeof bench === 'object' && bench !== null && !Array.isArray(bench)
        ? bench[String(benchmark)]
        : null
      if (typeof completedRuns !== 'number' || completedRuns < 3) return false
    }
  }

  const { data, error } = await client
    .from('profiles')
    .update({ selected_frame: frameId })
    .eq('id', userId)
    .select('selected_frame')
    .single()

  if (error) {
    console.error('Could not select the authenticated profile frame:', {
      userId,
      frameId,
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
    })
    throw new Error(`Profile frame could not be selected: ${error.message}`)
  }
  if (data.selected_frame !== frameId) {
    throw new Error('Profile frame selection was not saved.')
  }
  return true
}
