import { useState } from 'react'
import { Eye, EyeOff, KeyRound } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AuthError } from '../components/AuthError'
import { GoogleMark } from '../components/GoogleMark'
import { AuthLayout } from '../components/AuthLayout'
import { supabase } from '../lib/supabase'
import { supabaseConfigError } from '../lib/supabaseConfig'
import { authErrorMessage, loginWithEmail, normalizeRoomCode, signInWithGoogle } from '../services/authService'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const [googlePending, setGooglePending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(typeof location.state?.notice === 'string' ? location.state.notice : '')
  const requestedReturn = location.state?.from
  const returnTo = typeof requestedReturn === 'string' && requestedReturn.startsWith('/') && !requestedReturn.startsWith('//')
    ? requestedReturn
    : '/race'

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return
    setError('')
    setNotice('')
    setPending(true)
    try {
      await loginWithEmail(email, password)
      const pendingRoom = sessionStorage.getItem('pendingRoom')
      if (pendingRoom) {
        navigate(`/join/${normalizeRoomCode(pendingRoom)}`, { replace: true })
        return
      }
      navigate(returnTo, { replace: true })
    } catch (reason) {
      setError(authErrorMessage(reason, 'Sign-in failed. Please try again.'))
    } finally {
      setPending(false)
    }
  }

  const google = async () => {
    setError('')
    if (pending) return
    setGooglePending(true)
    setPending(true)
    try {
      await signInWithGoogle()
    } catch (reason) {
      setError(authErrorMessage(reason, 'Google sign-in could not start. Please try again.'))
    } finally {
      setGooglePending(false)
      setPending(false)
    }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Ready for another race?">
      {supabaseConfigError && <AuthError message={supabaseConfigError} />}
      {notice && <p className="auth-success" role="status">{notice}</p>}
      {error && <AuthError message={error} />}
      <form className="auth-form" onSubmit={submit}>
        <label className="auth-field">
          <span>Email</span>
          <input type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className="auth-field">
          <span>Password</span>
          <span className="auth-password-wrap">
            <input type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
            <button type="button" className="auth-password-toggle" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </span>
        </label>
        <div className="auth-form-meta"><Link to="/forgot-password">Forgot password?</Link></div>
        <button className="button button-primary auth-submit" type="submit" disabled={pending || !supabase}>
          {pending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <div className="auth-divider"><span>OR</span></div>
      <button className="button auth-google" type="button" onClick={google} disabled={pending || !supabase}>
        <GoogleMark /> {googlePending ? 'Connecting to Google…' : 'Continue with Google'}
      </button>
      <p className="auth-switch">New to TypeRace? <Link to="/register">Create an account</Link></p>
      {!supabase && <p className="auth-config-note"><KeyRound size={14} /> Configure Supabase in `.env` to enable sign-in.</p>}
    </AuthLayout>
  )
}
