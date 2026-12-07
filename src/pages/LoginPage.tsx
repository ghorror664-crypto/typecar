import { useState } from 'react'
import { ArrowLeft, Eye, EyeOff, KeyRound, Mail } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AuthError } from '../components/AuthError'
import { AuthLayout } from '../components/AuthLayout'
import { GoogleMark } from '../components/GoogleMark'
import { OtpInput } from '../components/OtpInput'
import { supabase } from '../lib/supabase'
import { supabaseConfigError } from '../lib/supabaseConfig'
import {
  authErrorMessage,
  loginWithEmail,
  normalizeRoomCode,
  sendLoginOtp,
  signInWithGoogle,
  verifyRegistrationOtp,
} from '../services/authService'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [mode, setMode] = useState<'password' | 'code'>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [otp, setOtp] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [pending, setPending] = useState(false)
  const [googlePending, setGooglePending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(typeof location.state?.notice === 'string' ? location.state.notice : '')
  const requestedReturn = location.state?.from
  const returnTo = typeof requestedReturn === 'string' && requestedReturn.startsWith('/') && !requestedReturn.startsWith('//')
    ? requestedReturn
    : '/race'

  const finishSignIn = () => {
    const pendingRoom = sessionStorage.getItem('pendingRoom')
    if (pendingRoom) {
      navigate(`/join/${normalizeRoomCode(pendingRoom)}`, { replace: true })
      return
    }
    navigate(returnTo, { replace: true })
  }

  const submitPassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return
    setError('')
    setNotice('')
    setPending(true)
    try {
      await loginWithEmail(email, password)
      finishSignIn()
    } catch (reason) {
      setError(authErrorMessage(reason, 'Sign-in failed. Please try again.'))
    } finally {
      setPending(false)
    }
  }

  const requestCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return
    setError('')
    setNotice('')
    setPending(true)
    try {
      await sendLoginOtp(email)
      setCodeSent(true)
      setOtp('')
      setNotice('If this email has an account, a 6-digit code is on its way.')
    } catch (reason) {
      setError(authErrorMessage(reason, 'The code could not be sent. Please try again.'))
    } finally {
      setPending(false)
    }
  }

  const verifyCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return
    setError('')
    if (otp.length !== 6) {
      setError('Enter the 6-digit code from your email.')
      return
    }
    setPending(true)
    try {
      await verifyRegistrationOtp(email, otp)
      finishSignIn()
    } catch (reason) {
      setError(authErrorMessage(reason, 'That code could not be verified. Check it and try again.'))
    } finally {
      setPending(false)
    }
  }

  const google = async () => {
    if (pending) return
    setError('')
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
    <AuthLayout
      title="Welcome back"
      subtitle={mode === 'password' ? 'Ready for another race?' : 'Sign in with a code from your email.'}
    >
      {supabaseConfigError && <AuthError message={supabaseConfigError} />}
      {notice && <p className="auth-success" role="status">{notice}</p>}
      {error && <AuthError message={error} />}

      {mode === 'password' ? (
        <form className="auth-form" onSubmit={(event) => void submitPassword(event)}>
          <label className="auth-field">
            <span>Email</span>
            <input type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" value={email} onChange={(event) => { setEmail(event.target.value); setError('') }} />
          </label>
          <label className="auth-field">
            <span>Password</span>
            <span className="auth-password-wrap">
              <input type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(event) => { setPassword(event.target.value); setError('') }} />
              <button type="button" className="auth-password-toggle" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </span>
          </label>
          <div className="auth-form-meta"><Link to="/forgot-password">Forgot password?</Link></div>
          <button className="button button-primary auth-submit" type="submit" disabled={pending || !supabase}>
            {pending ? 'Signing in…' : 'Sign in'}
          </button>
          <button className="auth-text-button auth-code-link" type="button" onClick={() => { setMode('code'); setError(''); setNotice('') }}>
            <Mail size={14} /> Sign in with an email code
          </button>
        </form>
      ) : (
        <form className="auth-form" onSubmit={(event) => void (codeSent ? verifyCode(event) : requestCode(event))}>
          <label className="auth-field">
            <span>Email</span>
            <input
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              placeholder="you@example.com"
              value={email}
              disabled={codeSent}
              onChange={(event) => { setEmail(event.target.value); setError('') }}
            />
          </label>
          {codeSent && (
            <div className="auth-field">
              <span>6-digit code</span>
              <OtpInput value={otp} onChange={(next) => { setOtp(next); setError('') }} autoFocus disabled={pending} label="Email sign-in code" />
            </div>
          )}
          <button className="button button-primary auth-submit" type="submit" disabled={pending || !supabase || (codeSent && otp.length !== 6)}>
            {pending ? 'Checking…' : codeSent ? 'Verify and sign in' : 'Send code'}
          </button>
          <div className="auth-inline-actions">
            <button className="auth-text-button" type="button" onClick={() => { setMode('password'); setError(''); setNotice(''); setCodeSent(false) }} disabled={pending}>
              <ArrowLeft size={14} /> Use password
            </button>
            {codeSent && (
              <button className="auth-text-button" type="button" onClick={() => { setCodeSent(false); setOtp(''); setError('') }} disabled={pending}>
                Different email
              </button>
            )}
          </div>
        </form>
      )}

      <div className="auth-divider"><span>OR</span></div>
      <button className="button auth-google" type="button" onClick={() => void google()} disabled={pending || !supabase}>
        <GoogleMark /> {googlePending ? 'Connecting to Google…' : 'Continue with Google'}
      </button>
      <p className="auth-switch">New to TypeRace? <Link to="/register">Create an account</Link></p>
      {!supabase && <p className="auth-config-note"><KeyRound size={14} /> Configure Supabase in <code>.env</code> to enable sign-in.</p>}
    </AuthLayout>
  )
}
