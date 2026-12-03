const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? ''

function isSecretKey(key: string): boolean {
  if (/^(sb_secret_|service_role|sk_)/i.test(key) || /service_role/i.test(key)) {
    return true
  }

  const parts = key.split('.')
  if (parts.length !== 3) return false

  try {
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))) as {
      role?: unknown
    }
    return payload.role === 'service_role'
  } catch {
    return false
  }
}

function getConfigurationError(): string | null {
  if (!supabaseUrl) return 'VITE_SUPABASE_URL is missing. Add it to TypeRaceApp/.env.'
  if (!publishableKey) {
    return 'VITE_SUPABASE_PUBLISHABLE_KEY is missing. Add your publishable key to TypeRaceApp/.env.'
  }
  if (isSecretKey(publishableKey)) {
    return 'A secret/service_role key cannot be used in the browser. Use a Supabase publishable key.'
  }
  try {
    const parsedUrl = new URL(supabaseUrl)
    if (parsedUrl.protocol !== 'https:' && parsedUrl.hostname !== 'localhost') {
      return 'VITE_SUPABASE_URL must use HTTPS (or localhost during development).'
    }
  } catch {
    return 'VITE_SUPABASE_URL must be a valid URL.'
  }
  return null
}

export const supabaseConfigError = getConfigurationError()
export const isSupabaseConfigured = supabaseConfigError === null
export { publishableKey, supabaseUrl }
