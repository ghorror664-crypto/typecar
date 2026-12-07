/** Pending email helps resume registration; auth state still comes from Supabase. */
const PENDING_REGISTRATION_KEY = 'tr:registration-pending'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export interface PendingRegistration {
  email: string
}

export function readPendingRegistration(): PendingRegistration | null {
  try {
    const raw = localStorage.getItem(PENDING_REGISTRATION_KEY)
      ?? sessionStorage.getItem(PENDING_REGISTRATION_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || !('email' in parsed)) return null
    const email = (parsed as { email: unknown }).email
    return typeof email === 'string' && EMAIL_PATTERN.test(email) ? { email } : null
  } catch {
    return null
  }
}

export function savePendingRegistrationEmail(email: string): void {
  if (!EMAIL_PATTERN.test(email)) return
  try {
    localStorage.setItem(PENDING_REGISTRATION_KEY, JSON.stringify({ email }))
  } catch {
    try {
      sessionStorage.setItem(PENDING_REGISTRATION_KEY, JSON.stringify({ email }))
    } catch {
      // Storage can be unavailable; the user can still enter the email again.
    }
  }
}

export function clearPendingRegistration(): void {
  try {
    localStorage.removeItem(PENDING_REGISTRATION_KEY)
  } catch {
    // Continue clearing the legacy session-scoped value if local storage is unavailable.
  }
  try {
    sessionStorage.removeItem(PENDING_REGISTRATION_KEY)
  } catch {
    // Session storage is optional.
  }
}
