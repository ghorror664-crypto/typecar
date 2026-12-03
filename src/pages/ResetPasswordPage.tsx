import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthError } from '../components/AuthError'
import { AuthLayout } from '../components/AuthLayout'
import { useAuth } from '../context/useAuth'
import { supabase } from '../lib/supabase'
import { authErrorMessage, updatePassword } from '../services/authService'

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const { session, loading } = useAuth()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return
    setError('')
    if (!session) return setError('Recovery session is missing or expired. Request a new reset link.')
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    if (password !== confirmPassword) return setError('Passwords do not match.')
    setPending(true)
    try {
      await updatePassword(password)
      if (!supabase) throw new Error('Supabase is not configured.')
      const { error: signOutError } = await supabase.auth.signOut()
      if (signOutError) throw new Error(`Password changed, but sign-out failed: ${signOutError.message}`)
      setDone(true)
    } catch (reason) {
      setError(authErrorMessage(reason, 'Password could not be updated.'))
    } finally {
      setPending(false)
    }
  }

  if (loading) {
    return <AuthLayout title="Secure your account" subtitle="Checking the recovery session…"><p className="auth-loading">One moment…</p></AuthLayout>
  }

  return (
    <AuthLayout title="Choose a new password" subtitle="Use at least 8 characters for your new password.">
      {error && <AuthError message={error} />}
      {done ? (
        <div className="auth-success" role="status">
          Password updated. You can now sign in with your new password.
          <button className="button button-primary auth-submit" type="button" onClick={() => navigate('/login', { replace: true })}>Go to sign in</button>
        </div>
      ) : !session ? (
        <div className="auth-error" role="alert">
          This recovery link is invalid or expired.
          <p><Link to="/forgot-password">Request another reset link</Link></p>
        </div>
      ) : (
        <form className="auth-form" onSubmit={submit}>
          <label className="auth-field">
            <span>New password</span>
            <span className="auth-password-wrap">
              <input type={showPassword ? 'text' : 'password'} autoComplete="new-password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} />
              <button type="button" className="auth-password-toggle" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </span>
          </label>
          <label className="auth-field">
            <span>Confirm new password</span>
            <input type={showPassword ? 'text' : 'password'} autoComplete="new-password" required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
          </label>
          <button className="button button-primary auth-submit" type="submit" disabled={pending}>
            {pending ? 'Updating password…' : 'Update password'}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
