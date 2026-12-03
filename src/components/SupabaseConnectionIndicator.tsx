import { useState } from 'react'
import { isSupabaseConfigured, supabaseConfigError } from '../lib/supabaseConfig'

type CheckState =
  | { status: 'idle'; message: string }
  | { status: 'loading'; message: string }
  | { status: 'success'; message: string }
  | { status: 'error'; message: string }

export function SupabaseConnectionIndicator() {
  const [check, setCheck] = useState<CheckState>({
    status: 'idle',
    message: isSupabaseConfigured ? 'Not tested yet' : 'Not configured',
  })

  if (!import.meta.env.DEV) return null

  const testConnection = async () => {
    setCheck({ status: 'loading', message: 'Checking profiles table…' })
    try {
      const { testProfilesConnection } = await import('../services/profileService')
      const { rows } = await testProfilesConnection()
      setCheck({
        status: 'success',
        message: `Connected — profiles query succeeded (${rows} row${rows === 1 ? '' : 's'} returned).`,
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown Supabase connection error.'
      setCheck({ status: 'error', message })
    }
  }

  return (
    <section className="supabase-dev-check" aria-label="Development Supabase connection check">
      <div>
        <strong>Supabase dev check</strong>
        <span className={`supabase-check-status ${check.status}`} role="status" aria-live="polite">
          {check.message}
        </span>
        {check.status === 'idle' && supabaseConfigError && (
          <span className="supabase-check-hint">{supabaseConfigError}</span>
        )}
      </div>
      <button
        type="button"
        className="button"
        onClick={testConnection}
        disabled={check.status === 'loading'}
      >
        {check.status === 'loading' ? 'Checking…' : 'Test connection'}
      </button>
    </section>
  )
}
