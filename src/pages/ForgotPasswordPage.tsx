import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AuthError } from '../components/AuthError'
import { AuthLayout } from '../components/AuthLayout'
import { supabase } from '../lib/supabase'
import { supabaseConfigError } from '../lib/supabaseConfig'
import { authErrorMessage, sendPasswordReset } from '../services/authService'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return
    setError('')
    setPending(true)
    try {
      await sendPasswordReset(email)
      setSent(true)
    } catch (reason) {
      setError(authErrorMessage(reason, 'Reset email could not be sent.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthLayout title="Reset your password" subtitle="We’ll send a secure recovery link to your email.">
      {supabaseConfigError && <AuthError message={supabaseConfigError} />}
      {error && <AuthError message={error} />}
      {sent ? (
        <p className="auth-success" role="status">If an account exists for that address, a password reset email is on its way. Check your inbox.</p>
      ) : (
        <form className="auth-form" onSubmit={submit}>
          <label className="auth-field">
            <span>Email</span>
            <input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <button className="button button-primary auth-submit" type="submit" disabled={pending || !supabase}>
            {pending ? 'Sending link…' : 'Send reset link'}
          </button>
        </form>
      )}
      <p className="auth-switch"><Link to="/login">Back to sign in</Link></p>
    </AuthLayout>
  )
}
