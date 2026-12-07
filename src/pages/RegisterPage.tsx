import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, Flag } from 'lucide-react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import { AuthError } from '../components/AuthError'
import { AuthLayout } from '../components/AuthLayout'
import { GoogleMark } from '../components/GoogleMark'
import { OtpInput } from '../components/OtpInput'
import { useAuth } from '../context/useAuth'
import { clearPendingRegistration, readPendingRegistration, savePendingRegistrationEmail } from '../lib/authState'
import { supabase } from '../lib/supabase'
import { supabaseConfigError } from '../lib/supabaseConfig'
import {
  authErrorMessage,
  checkUsernameAvailability,
  finishRegistration,
  normalizeRoomCode,
  normalizeUsername,
  sendRegistrationOtp,
  signInWithGoogle,
  validateUsername,
  verifyRegistrationOtp,
} from '../services/authService'

type RegistrationStep = 'email' | 'verification' | 'username' | 'complete'
type AvailabilityStatus = 'checking' | 'available' | 'taken' | 'unknown'

const RESEND_SECONDS = 60
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const steps: Array<{ key: RegistrationStep; label: string }> = [
  { key: 'email', label: 'Email' },
  { key: 'verification', label: 'Verification' },
  { key: 'username', label: 'Username' },
  { key: 'complete', label: 'Complete' },
]

export function RegisterPage() {
  const navigate = useNavigate()
  const { user, isAuthenticated, needsOnboarding, loading: authLoading, profileLoading, refreshProfile } = useAuth()
  const initialPendingEmail = useMemo(() => readPendingRegistration()?.email ?? '', [])
  const [step, setStep] = useState<RegistrationStep>(initialPendingEmail ? 'verification' : 'email')
  const [email, setEmail] = useState(initialPendingEmail)
  const [otp, setOtp] = useState('')
  const [verifiedUser, setVerifiedUser] = useState<User | null>(null)
  const [username, setUsername] = useState('')
  const [pending, setPending] = useState(false)
  const [googlePending, setGooglePending] = useState(false)
  const [error, setError] = useState('')
  const [resendCooldown, setResendCooldown] = useState(0)
  const [availability, setAvailability] = useState<{ username: string; status: AvailabilityStatus } | null>(null)
  const resumed = useRef(false)

  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = window.setTimeout(() => {
      setResendCooldown((remaining) => Math.max(remaining - 1, 0))
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [resendCooldown])

  // An authenticated user without a username resumes at the username step
  // (fresh OTP registration or a first-time Google sign-in).
  useEffect(() => {
    if (resumed.current || authLoading || profileLoading || !isAuthenticated || !needsOnboarding) return
    resumed.current = true
    setEmail(readPendingRegistration()?.email ?? user?.email ?? '')
    setVerifiedUser(user)
    setStep('username')
  }, [authLoading, profileLoading, isAuthenticated, needsOnboarding, user])

  const normalizedUsername = normalizeUsername(username)
  const usernameError = normalizedUsername ? validateUsername(normalizedUsername) : null
  const currentStep: RegistrationStep = isAuthenticated && needsOnboarding && step !== 'complete'
    ? 'username'
    : step
  const usernameStatus: AvailabilityStatus | null = !normalizedUsername || usernameError
    ? null
    : availability?.username === normalizedUsername
      ? availability.status
      : 'checking'
  const registrationUser = verifiedUser ?? user

  useEffect(() => {
    if (currentStep !== 'username' || !normalizedUsername || usernameError) return
    let active = true
    const timer = window.setTimeout(() => {
      setAvailability({ username: normalizedUsername, status: 'checking' })
      void checkUsernameAvailability(normalizedUsername).then((available) => {
        if (!active) return
        setAvailability({
          username: normalizedUsername,
          status: available === null ? 'unknown' : available ? 'available' : 'taken',
        })
      })
    }, 350)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [currentStep, normalizedUsername, usernameError, registrationUser?.id])

  useEffect(() => {
    if (currentStep !== 'complete') return
    const timer = window.setTimeout(() => {
      const pendingRoom = sessionStorage.getItem('pendingRoom')
      if (pendingRoom) {
        navigate(`/join/${normalizeRoomCode(pendingRoom)}`, { replace: true })
      } else {
        navigate('/race', { replace: true })
      }
    }, 1100)
    return () => window.clearTimeout(timer)
  }, [currentStep, navigate])

  if (authLoading || profileLoading) {
    return <div className="auth-loading" role="status">Checking your session…</div>
  }
  if (isAuthenticated && !needsOnboarding && currentStep !== 'complete') {
    return <Navigate to="/race" replace />
  }

  const sendCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return
    setError('')
    const normalizedEmail = email.trim().toLowerCase()
    if (!emailPattern.test(normalizedEmail)) {
      setError('Enter a valid email address.')
      return
    }
    setPending(true)
    try {
      await sendRegistrationOtp(normalizedEmail)
      setEmail(normalizedEmail)
      setOtp('')
      savePendingRegistrationEmail(normalizedEmail)
      setStep('verification')
      setResendCooldown(RESEND_SECONDS)
    } catch (reason) {
      setError(authErrorMessage(reason, 'The verification code could not be sent. Please try again.'))
    } finally {
      setPending(false)
    }
  }

  const verifyCode = async (event?: React.FormEvent<HTMLFormElement>) => {
    event?.preventDefault()
    if (pending) return
    setError('')
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit code from your email.')
      return
    }
    setPending(true)
    try {
      const verified = await verifyRegistrationOtp(email, otp)
      setVerifiedUser(verified)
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
      setResendCooldown(RESEND_SECONDS)
    } catch (reason) {
      setError(authErrorMessage(reason, 'A new code could not be sent. Please try again.'))
    } finally {
      setPending(false)
    }
  }

  const changeEmail = () => {
    clearPendingRegistration()
    setError('')
    setOtp('')
    setStep('email')
  }

  const complete = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return
    setError('')
    if (!registrationUser) {
      setError('Your verified session is missing. Request a new code and try again.')
      return
    }
    if (usernameError) {
      setError(usernameError)
      return
    }
    if (usernameStatus !== 'available') {
      setError(usernameStatus === 'taken'
        ? 'That username is already taken. Choose another.'
        : 'Wait for the username check to finish.')
      return
    }
    setPending(true)
    try {
      await finishRegistration(registrationUser, normalizedUsername)
      clearPendingRegistration()
      await refreshProfile()
      setStep('complete')
    } catch (reason) {
      setError(authErrorMessage(reason, 'Registration could not be completed. Please try again.'))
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
      setError(authErrorMessage(reason, 'Google sign-in is unavailable.'))
    } finally {
      setGooglePending(false)
      setPending(false)
    }
  }

  const stepIndex = steps.findIndex(({ key }) => key === currentStep)

  return (
    <AuthLayout
      title={currentStep === 'email'
        ? 'Create your TypeRace account'
        : currentStep === 'verification'
          ? 'Verify your email'
          : currentStep === 'username'
            ? 'Choose your username'
            : 'You’re on the grid'}
      subtitle={currentStep === 'email'
        ? 'Start your journey. Verify your email to continue.'
        : currentStep === 'verification'
          ? `We sent a 6-digit verification code to ${email}.`
          : currentStep === 'username'
            ? 'This is how other racers will recognize you.'
            : 'Spectators are warming up. Taking you to the race…'}
    >
      {supabaseConfigError && <AuthError message={supabaseConfigError} />}
      {error && <AuthError message={error} />}

      <ol className="auth-steps" aria-label="Registration progress">
        {steps.map(({ key, label }, index) => (
          <li
            key={key}
            className={index === stepIndex ? 'active' : index < stepIndex ? 'done' : ''}
            aria-current={index === stepIndex ? 'step' : undefined}
          >
            <span className="auth-step-dot">{index < stepIndex ? <Check size={11} aria-hidden="true" /> : index + 1}</span>
            <span>{label}</span>
          </li>
        ))}
      </ol>

      {currentStep === 'email' && (
        <>
          <form className="auth-form" onSubmit={sendCode} noValidate>
            <label className="auth-field">
              <span>Email address</span>
              <input
                type="email"
                autoComplete="email"
                autoFocus
                required
                maxLength={254}
                placeholder="you@example.com"
                value={email}
                onChange={(event) => { setEmail(event.target.value); setError('') }}
              />
            </label>
            <button className="button button-primary auth-submit" type="submit" disabled={pending || !supabase}>
              {pending ? 'Sending code…' : 'Continue'}
            </button>
          </form>
          <div className="auth-divider"><span>OR</span></div>
          <button className="button auth-google" type="button" onClick={() => void google()} disabled={pending || !supabase}>
            <GoogleMark /> {googlePending ? 'Connecting to Google…' : 'Continue with Google'}
          </button>
          <p className="auth-switch">Already have an account? <Link to="/login">Log in</Link></p>
        </>
      )}

      {currentStep === 'verification' && (
        <form className="auth-form" onSubmit={(event) => void verifyCode(event)} noValidate>
          <div className="auth-field">
            <span>Verification code</span>
            <OtpInput
              value={otp}
              onChange={(next) => { setOtp(next); setError('') }}
              disabled={pending}
              autoFocus
              label="Email verification code"
            />
            <small>Enter the 6-digit code from your email. Pasting works too.</small>
          </div>
          <button className="button button-primary auth-submit" type="submit" disabled={pending || otp.length !== 6 || !supabase}>
            {pending ? 'Verifying…' : 'Verify email'}
          </button>
          <div className="auth-inline-actions">
            <button className="auth-text-button" type="button" onClick={changeEmail} disabled={pending}>
              <ArrowLeft size={14} /> Change email
            </button>
            <button className="auth-text-button" type="button" onClick={() => void resendCode()} disabled={pending || resendCooldown > 0 || !supabase}>
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
            </button>
          </div>
        </form>
      )}

      {currentStep === 'username' && (
        <form className="auth-form" onSubmit={(event) => void complete(event)} noValidate>
          <label className="auth-field">
            <span>Username</span>
            <input
              type="text"
              autoComplete="username"
              autoFocus
              required
              minLength={3}
              maxLength={20}
              spellCheck={false}
              placeholder="speed_demon"
              value={username}
              onChange={(event) => { setUsername(normalizeUsername(event.target.value)); setError('') }}
              aria-describedby="username-guidance"
            />
            <small id="username-guidance">3–20 characters. Lowercase letters, numbers, and underscores.</small>
            {normalizedUsername && (
              <small
                className={`auth-availability ${usernameError ? 'invalid' : usernameStatus ?? ''}`}
                role="status"
                aria-live="polite"
              >
                {usernameError
                  ? `Invalid username — ${usernameError}`
                  : usernameStatus === 'checking'
                    ? 'Checking availability…'
                    : usernameStatus === 'available'
                      ? 'Available'
                      : usernameStatus === 'taken'
                        ? 'Already taken'
                        : 'Availability could not be checked. Try a different name.'}
              </small>
            )}
          </label>
          <button
            className="button button-primary auth-submit"
            type="submit"
            disabled={pending || !supabase || Boolean(usernameError) || usernameStatus !== 'available'}
          >
            {pending ? 'Saving your profile…' : 'Continue'}
          </button>
        </form>
      )}

      {currentStep === 'complete' && (
        <div className="auth-complete" role="status" aria-live="polite">
          <span className="auth-complete-icon"><Check size={24} aria-hidden="true" /></span>
          <p>Your account is ready. See you on the track.</p>
          <span className="auth-spinner" aria-hidden="true" />
          <span className="auth-footnote"><Flag size={11} /> ENTERING RACE</span>
        </div>
      )}

      {!supabase && <p className="auth-config-note">Configure Supabase in <code>.env</code> to enable registration.</p>}
    </AuthLayout>
  )
}
