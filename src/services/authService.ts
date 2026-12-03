import type { AuthError, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { supabaseConfigError } from '../lib/supabaseConfig'
import type { AuthProfile } from '../types/auth'
import type { Profile } from '../types/game'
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
    return 'An account with this email already exists.'
  }
  if (message.includes('database error saving new user')) {
    return 'We couldn’t finish setting up the account. This may be a temporary database issue; try again, or contact support if it continues.'
  }
  if (message.includes('password should be at least')) return 'Your password must be at least 8 characters.'
  if (message.includes('provider is not enabled') || message.includes('unsupported provider')) {
    return 'Google sign-in is not enabled yet. Please try another sign-in method.'
  }
  if (message.includes('rate limit') || message.includes('too many requests')) {
    return 'Too many attempts. Wait a moment and try again.'
  }
  if (
    message.includes('invalid otp')
    || message.includes('token has expired')
    || message.includes('otp_expired')
    || message.includes('token is invalid')
  ) {
    return 'That code is incorrect or has expired. Check the code or request a new one.'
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
  console.error('Authentication request failed:', error)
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

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase()
}

export function validateUsername(username: string): string | null {
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    return 'Use 3–20 characters: lowercase letters, numbers, and underscores only.'
  }
  return null
}

export function normalizeRoomCode(code: string): string {
  return code.toUpperCase()
}

export function validateGuestUsername(username: string): string | null {
  if (!/^[a-z0-9_]{3,16}$/.test(username)) {
    return 'Use 3–16 characters: lowercase letters, numbers, and underscores.'
  }
  return null
}

export async function joinRoomByCode(codeInput: string): Promise<string> {
  const code = normalizeRoomCode(codeInput)
  if (!/^[A-Z0-9]{5}$/.test(code)) throw new Error('Invalid room code')
  const client = requireSupabase()
  const { error } = await client.rpc('join_room', { p_code: code })
  if (!error) return code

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

  await createAuthProfileIfMissing(user)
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

export async function checkUsernameAvailability(username: string, userId?: string): Promise<boolean | null> {
  if (!supabase) return null
  try {
    const { data, error } = await supabase.rpc('username_available', {
      p_username: normalizeUsername(username),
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
    if (!data && userId) {
      const { data: ownProfile, error: profileError } = await supabase
        .from('profiles')
        .select('username')
        .eq('id', userId)
        .maybeSingle()
      if (profileError) {
        console.error('Current user profile lookup failed during username availability check:', profileError)
        return null
      }
      return ownProfile !== null && normalizeUsername(ownProfile.username) === normalizeUsername(username)
    }
    return data
  } catch (reason) {
    console.error('Username availability request could not be completed:', reason)
    return null
  }
}

export async function sendRegistrationOtp(email: string): Promise<void> {
  const client = requireSupabase()
  const normalizedEmail = email.trim()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('Enter a valid email address.')
  }

  const { error } = await client.auth.signInWithOtp({
    email: normalizedEmail,
    options: {
      shouldCreateUser: true,
      data: { registration_pending: true },
    },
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

export async function finishRegistration(user: User, usernameInput: string, password: string): Promise<void> {
  const client = requireSupabase()
  const username = normalizeUsername(usernameInput)
  const usernameError = validateUsername(username)
  if (usernameError) throw new Error(usernameError)
  if (password.length < 8) throw new Error('Your password must be at least 8 characters.')

  const { data: sessionData, error: sessionError } = await client.auth.getSession()
  if (sessionError) throwFriendly(sessionError)
  const sessionUser = sessionData.session?.user
  if (!sessionUser || sessionUser.id !== user.id) {
    throw new Error('Your verification session has expired. Request a new code and try again.')
  }
  if (!sessionUser.email_confirmed_at) {
    throw new Error('Verify your email address before finishing registration.')
  }

  const { error: profileError } = await client
    .from('profiles')
    .upsert(
      { id: user.id, username, display_name: username },
      { onConflict: 'id' },
    )
  if (profileError) throwFriendly(profileError)

  const { error: userError } = await client.auth.updateUser({
    password,
    data: { username, display_name: username, registration_pending: false },
  })
  if (userError) throwFriendly(userError)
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
      throw new Error('Google sign-in is not enabled for this Supabase project. Please try email sign-in or ask the administrator to enable Google.')
    }
    if (responseMessage.includes('redirect') && responseMessage.includes('not allowed')) {
      throw new Error('Google sign-in redirect is not allowed. Add this app URL to the Supabase redirect URL allow list.')
    }
    throw new Error('Google sign-in could not be started. Check the Supabase Google provider setup and try again.')
  }

  window.location.assign(data.url)
}

export async function getAuthProfile(user: User): Promise<AuthProfile | null> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('profiles')
    .select('id, username, display_name')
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
    }
  }

  return null
}

export async function createAuthProfileIfMissing(user: User): Promise<AuthProfile> {
  const client = requireSupabase()
  const emailName = user.email?.split('@')[0] ?? ''
  const metadataUsername = user.user_metadata.username
  const candidate = typeof metadataUsername === 'string' ? normalizeUsername(metadataUsername) : ''
  const username = candidate && !validateUsername(candidate)
    ? candidate
    : `racer_${user.id.replace(/-/g, '').slice(0, 14).toLowerCase()}`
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

export async function getAuthGameProfile(userId: string): Promise<Profile | null> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('profiles')
    .select('game_data')
    .eq('id', userId)
    .maybeSingle()

  if (error) throw new Error(`Player profile could not be loaded: ${error.message}`)
  if (!data?.game_data || typeof data.game_data !== 'object' || Array.isArray(data.game_data)) return null
  if (Object.keys(data.game_data).length === 0) return null
  return normalizeProfile(data.game_data)
}

export async function saveAuthGameProfile(userId: string, profile: Profile): Promise<void> {
  const client = requireSupabase()
  const gameData = JSON.parse(JSON.stringify(profile))
  const { data, error } = await client
    .from('profiles')
    .update({ game_data: gameData })
    .eq('id', userId)
    .select('id')
    .maybeSingle()

  if (error) {
    console.error('Could not save the authenticated player profile:', error)
    throw new Error('Player profile changes could not be synchronized.')
  }
  if (!data) throw new Error('The authenticated player profile row is missing.')
}
