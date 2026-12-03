import { useEffect, useState } from 'react'
import { ArrowLeft, Eye, EyeOff, Mail } from 'lucide-react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import { AuthError } from '../components/AuthError'
import { GoogleMark } from '../components/GoogleMark'
import { AuthLayout } from '../components/AuthLayout'
import { useAuth } from '../context/useAuth'
import { supabase } from '../lib/supabase'
import { supabaseConfigError } from '../lib/supabaseConfig'
import {
  authErrorMessage,
  checkUsernameAvailability,
  finishRegistration,
  normalizeUsername,
  normalizeRoomCode,
  sendRegistrationOtp,
  signInWithGoogle,
  validateUsername,
  verifyRegistrationOtp,
} from '../services/authService'

type RegistrationStep = 'email' | 'verification' | 'username'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function RegisterPage() {
  const navigate = useNavigate()
  const { user, isAuthenticated, loading: authLoading, profileLoading } = useAuth()
  const [step, setStep] = useState<RegistrationStep>('email')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [verifiedUser, setVerifiedUser] = useState<User | null>(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const [googlePending, setGooglePending] = useState(false)
  const [error, setError] = useState('')
  const [resendCooldown, setResendCooldown] = useState(0)
  const [usernameAvailability, setUsernameAvailability] = useState<{
    username: string
    status: 'checking' | 'available' | 'taken' | 'unknown'
  } | null>(null)
  const registrationPending = isAuthenticated && user?.user_metadata.registration_pending === true
  const currentStep = registrationPending ? 'username' : step
  const usernameValue = normalizeUsername(username)
  const usernameError = usernameValue ? validateUsername(usernameValue) : null
  const registrationUser = verifiedUser ?? (
    user?.user_metadata.registration_pending === true ? user : null
  )

  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = window.setTimeout(() => {
      setResendCooldown((remaining) => Math.max(remaining - 1, 0))
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [resendCooldown])

  useEffect(() => {
    if (currentStep !== 'username' || !usernameValue || usernameError) {
      return
    }

    let active = true
    const timer = window.setTimeout(() => {
      setUsernameAvailability({ username: usernameValue, status: 'checking' })
      void checkUsernameAvailability(usernameValue, registrationUser?.id).then((available) => {
        if (!active) return
        setUsernameAvailability({
          username: usernameValue,
          status: available === null ? 'unknown' : available ? 'available' : 'taken',
        })
      })
    }, 350)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [currentStep, usernameValue, usernameError, registrationUser?.id])

  if (authLoading || (isAuthenticated && profileLoading)) {
    return <div className="auth-loading" role="status">Sessiya tekshirilmoqda…</div>
  }
  if (isAuthenticated && !registrationPending && !pending) return <Navigate to="/race" replace />

  const sendCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return
    setError('')
    const normalizedEmail = email.trim()
    if (!emailPattern.test(normalizedEmail)) {
      setError('Enter a valid email address.')
      return
    }

    setPending(true)
    try {
      await sendRegistrationOtp(normalizedEmail)
      setEmail(normalizedEmail)
      setOtp('')
      setStep('verification')
      setResendCooldown(60)
    } catch (reason) {
      setError(authErrorMessage(reason, 'The verification code could not be sent. Please try again.'))
    } finally {
      setPending(false)
    }
  }

  const verifyCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return
    setError('')
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit code from your email.')
      return
    }

    setPending(true)
    try {
      const verifiedUser = await verifyRegistrationOtp(email, otp)
      if (verifiedUser.user_metadata.registration_pending !== true) {
        navigate('/race', { replace: true })
        return
      }
      setVerifiedUser(verifiedUser)
      setStep('username')
    } catch (reason) {
      setError(authErrorMessage(reason, 'That code could not be verified. Check it and try again.'))
    } finally {
      setPending(false)
    }
  }

  const resendCode = async () => {
    if (pending || resendCooldown > 0) return
    setError('')
    setPending(true)
    try {
      await sendRegistrationOtp(email)
      setOtp('')
      setResendCooldown(60)
    } catch (reason) {
      setError(authErrorMessage(reason, 'A new code could not be sent. Please try again.'))
    } finally {
      setPending(false)
    }
  }

  const complete = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return
    setError('')
    if (!registrationUser) {
      setError('Your verified session is missing. Sign in again to finish registration.')
      return
    }
    if (usernameError) {
      setError(usernameError)
      return
    }
    if (password.length < 8) {
      setError('Your password must be at least 8 characters.')
      return
    }

    setPending(true)
    try {
      const available = await checkUsernameAvailability(usernameValue, registrationUser.id)
      if (available === null) {
        throw new Error('Username availability could not be checked. Check your connection and try again.')
      }
      if (!available) throw new Error('That username is already taken. Choose another.')
      await finishRegistration(registrationUser, usernameValue, password)
      const pendingRoom = sessionStorage.getItem('pendingRoom')
      if (pendingRoom) {
        navigate(`/join/${normalizeRoomCode(pendingRoom)}`, { replace: true })
        return
      }
      navigate('/race', { replace: true })
    } catch (reason) {
      setError(authErrorMessage(reason, 'Registration could not be completed. Please try again.'))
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
      setError(authErrorMessage(reason, 'Google sign-in is unavailable.'))
    } finally {
      setGooglePending(false)
      setPending(false)
    }
  }

  return (
    <AuthLayout
      title={currentStep === 'email' ? 'Join the grid' : currentStep === 'verification' ? 'Check your inbox' : 'Choose your racer name'}
      subtitle={currentStep === 'email'
        ? 'Start with your email. We’ll verify it before setting up your account.'
        : currentStep === 'verification'
          ? 'Enter the 6-digit code to verify your email and continue.'
          : 'Your email is verified. Set a username and password to finish.'}
    >
      {supabaseConfigError && <AuthError message={supabaseConfigError} />}
      {error && <AuthError message={error} />}

      <div className="auth-step-indicator" aria-label={`Registration step ${currentStep === 'email' ? 1 : currentStep === 'verification' ? 2 : 3} of 3`}>
        {(['email', 'verification', 'username'] as const).map((registrationStep, index) => (
          <span
            key={registrationStep}
            className={index <= (currentStep === 'email' ? 0 : currentStep === 'verification' ? 1 : 2) ? 'active' : ''}
          />
        ))}
      </div>

      {currentStep === 'email' && (
        <>
          <form className="auth-form" onSubmit={sendCode}>
            <label className="auth-field">
              <span>Email</span>
              <input
                type="email"
                autoComplete="email"
                autoFocus
                required
                maxLength={254}
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <button className="button button-primary auth-submit" type="submit" disabled={pending || !supabase}>
              {pending ? 'Sending code…' : 'Continue'}
            </button>
          </form>
          <div className="auth-divider"><span>OR</span></div>
          <button className="button auth-google" type="button" onClick={google} disabled={pending || !supabase}>
            <GoogleMark /> {googlePending ? 'Connecting to Google…' : 'Continue with Google'}
          </button>
          <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
        </>
      )}

      {currentStep === 'verification' && (
        <form className="auth-form" onSubmit={verifyCode}>
          <div className="auth-step-note">
            <Mail size={17} aria-hidden="true" />
            <span>We sent a code to <strong>{email}</strong></span>
          </div>
          <label className="auth-field">
            <span>6-digit verification code</span>
            <input
              className="auth-otp-input"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              aria-label="6-digit email verification code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </label>
          <button className="button button-primary auth-submit" type="submit" disabled={pending || otp.length !== 6 || !supabase}>
            {pending ? 'Verifying…' : 'Verify email'}
          </button>
          <div className="auth-inline-actions">
            <button className="auth-text-button" type="button" onClick={() => { setError(''); setStep('email') }} disabled={pending}>
              <ArrowLeft size={14} /> Change email
            </button>
            <button className="auth-text-button" type="button" onClick={resendCode} disabled={pending || resendCooldown > 0 || !supabase}>
              {pending ? 'Sending…' : resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
            </button>
          </div>
        </form>
      )}

      {currentStep === 'username' && (
        <form className="auth-form" onSubmit={complete}>
          <label className="auth-field">
            <span>Username</span>
            <input
              type="text"
              autoComplete="username"
              autoFocus
              required
              minLength={3}
              maxLength={20}
              pattern="[a-z0-9_]{3,20}"
              title="Use 3–20 lowercase letters, numbers, or underscores."
              spellCheck={false}
              value={username}
              onChange={(event) => setUsername(event.target.value.toLowerCase())}
              aria-describedby="username-guidance"
            />
            <small id="username-guidance">3–20 characters. Letters, numbers, and underscores.</small>
            {usernameValue && !usernameError && (
              <small
                className={`auth-availability ${usernameAvailability?.username === usernameValue ? usernameAvailability.status : ''}`}
                role="status"
              >
                {usernameAvailability?.username !== usernameValue
                  ? 'Availability is checked as you type.'
                  : usernameAvailability.status === 'checking'
                    ? 'Checking…'
                    : usernameAvailability.status === 'available'
                      ? 'Username available'
                      : usernameAvailability.status === 'taken'
                        ? 'Username already taken'
                        : 'Couldn’t check availability. Try again before continuing.'}
              </small>
            )}
          </label>
          <label className="auth-field">
            <span>Password</span>
            <span className="auth-password-wrap">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                type="button"
                className="auth-password-toggle"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </span>
            <small>At least 8 characters. Use this password for future sign-ins.</small>
          </label>
          <button className="button button-primary auth-submit" type="submit" disabled={pending || !supabase}>
            {pending ? 'Finishing setup…' : 'Finish and enter Race'}
          </button>
        </form>
      )}
      {!supabase && <p className="auth-config-note">Configure Supabase in <code>.env</code> to enable registration.</p>}
    </AuthLayout>
  )
}
