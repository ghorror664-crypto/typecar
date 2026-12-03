import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AuthError } from '../components/AuthError'
import { AuthLayout } from '../components/AuthLayout'
import { useAuth } from '../context/useAuth'
import { supabase } from '../lib/supabase'
import { authErrorMessage, joinAsGuest, joinRoomByCode, normalizeRoomCode, validateGuestUsername } from '../services/authService'

export function JoinRoomPage() {
  const { code: routeCode = '' } = useParams()
  const code = normalizeRoomCode(routeCode)
  const validCode = /^[A-Z0-9]{5}$/.test(code)
  const navigate = useNavigate()
  const { user, isAuthenticated, loading: authLoading } = useAuth()
  const [username, setUsername] = useState('')
  const [error, setError] = useState('')
  const [roomJoinError, setRoomJoinError] = useState(false)
  const [pending, setPending] = useState(false)
  const [attemptedUsername, setAttemptedUsername] = useState(false)
  const autoJoinUser = useRef<string | null>(null)
  const [guestFlowActive, setGuestFlowActive] = useState(false)
  const usernameError = username ? validateGuestUsername(username) : null

  useEffect(() => {
    if (!validCode || authLoading || !isAuthenticated || guestFlowActive || !user) return
    if (autoJoinUser.current === user.id) return
    autoJoinUser.current = user.id
    setPending(true)
    setError('')
    void joinRoomByCode(code).then((joinedCode) => {
      if (sessionStorage.getItem('pendingRoom')?.toUpperCase() === joinedCode) {
        sessionStorage.removeItem('pendingRoom')
      }
      navigate(`/race?room=${joinedCode}`, { replace: true })
    }).catch((reason: unknown) => {
      setError(authErrorMessage(reason, 'Could not join this room. Please try again.'))
      setRoomJoinError(true)
    }).finally(() => {
      setPending(false)
    })
  }, [authLoading, code, guestFlowActive, isAuthenticated, navigate, user, validCode])

  const joinAsGuestSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setAttemptedUsername(true)
    setError('')
    if (usernameError) {
      setError(usernameError)
      return
    }
    if (pending || !supabase) return

    setGuestFlowActive(true)
    setPending(true)
    try {
      await joinAsGuest(username)
      let joinedCode: string
      try {
        joinedCode = await joinRoomByCode(code)
      } catch (reason) {
        setError(authErrorMessage(reason, 'Could not join this room. Please try again.'))
        setRoomJoinError(true)
        return
      }
      if (sessionStorage.getItem('pendingRoom')?.toUpperCase() === joinedCode) {
        sessionStorage.removeItem('pendingRoom')
      }
      navigate(`/race?room=${joinedCode}`, { replace: true })
    } catch (reason) {
      setError(authErrorMessage(reason, 'Could not join this room. Please try again.'))
    } finally {
      setPending(false)
    }
  }

  if (!validCode) {
    return (
      <AuthLayout title="Invalid room code" subtitle="This invite link is not valid.">
        <AuthError message="Invalid room code" />
        <Link className="button button-primary auth-submit auth-home-link" to="/race">Back to home</Link>
      </AuthLayout>
    )
  }

  if (authLoading || pending) {
    return (
      <AuthLayout title="Joining the race" subtitle={`Room ${code}`}>
        <p className="auth-loading" role="status">{pending ? 'Connecting to the room…' : 'Restoring your session…'}</p>
        {error && <AuthError message={error} />}
        {error && <Link className="button button-primary auth-submit auth-home-link" to="/race">Back to home</Link>}
      </AuthLayout>
    )
  }

  if (roomJoinError) {
    return (
      <AuthLayout title="Could not join room" subtitle={`Room ${code}`}>
        <AuthError message={error} />
        <Link className="button button-primary auth-submit auth-home-link" to="/race">Back to home</Link>
      </AuthLayout>
    )
  }

  if (error && isAuthenticated && !guestFlowActive) {
    return (
      <AuthLayout title="Could not join room" subtitle={`Room ${code}`}>
        <AuthError message={error} />
        <Link className="button button-primary auth-submit auth-home-link" to="/race">Back to home</Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="You're invited to race" subtitle="Join this room with just a username.">
      <div className="guest-room-code" aria-label={`Room code ${code}`}>{code}</div>
      {error && <AuthError message={error} />}
      <form className="auth-form" onSubmit={joinAsGuestSubmit}>
        <label className="auth-field">
          <span>Choose a username</span>
          <input
            type="text"
            autoComplete="nickname"
            autoFocus
            required
            minLength={3}
            maxLength={16}
            pattern="[a-z0-9_]{3,16}"
            spellCheck={false}
            value={username}
            onChange={(event) => {
              setUsername(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 16))
              if (error) setError('')
            }}
            aria-describedby="guest-username-validation"
          />
          <small id="guest-username-validation" className={attemptedUsername && usernameError ? 'guest-validation-error' : ''}>
            {usernameError ?? '3–16 characters: lowercase letters, numbers, and underscores.'}
          </small>
        </label>
        <button className="button button-primary auth-submit" type="submit" disabled={pending || !supabase}>
          {pending ? 'Joining…' : 'Join as guest'}
        </button>
      </form>
      {!supabase && <AuthError message="Guest rooms are unavailable until Supabase is configured." />}
      <p className="auth-switch">
        <Link to="/login" onClick={() => sessionStorage.setItem('pendingRoom', code)}>I already have an account</Link>
        <span aria-hidden="true"> · </span>
        <Link to="/register" onClick={() => sessionStorage.setItem('pendingRoom', code)}>Create an account</Link>
      </p>
    </AuthLayout>
  )
}
