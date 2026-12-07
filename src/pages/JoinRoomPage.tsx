import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AuthError } from '../components/AuthError'
import { AuthLayout } from '../components/AuthLayout'
import { useAuth } from '../context/useAuth'
import { authErrorMessage, joinRoomByCode, normalizeRoomCode } from '../services/authService'

export function JoinRoomPage() {
  const { code: routeCode = '' } = useParams()
  const code = normalizeRoomCode(routeCode)
  const validCode = /^[A-Z0-9]{5}$/.test(code)
  const navigate = useNavigate()
  const { user, loading: authLoading, isGuest, signOut } = useAuth()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const autoJoinUser = useRef<string | null>(null)

  useEffect(() => {
    if (!validCode || authLoading || !user || isGuest) return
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
      const message = authErrorMessage(reason, 'Could not join this room. Please try again.')
      console.error('Online race invite could not be joined:', reason)
      setError(message)
    }).finally(() => {
      setPending(false)
    })
  }, [authLoading, code, isGuest, navigate, user, validCode])

  const switchToAccount = async () => {
    sessionStorage.setItem('pendingRoom', code)
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch (reason) {
      setError(authErrorMessage(reason, 'Could not switch accounts. Please try again.'))
    }
  }

  if (!validCode) {
    return (
      <AuthLayout title="Invalid room code" subtitle="This invite link is not valid.">
        <AuthError message="Invalid room code" />
        <Link className="button button-primary auth-submit auth-home-link" to="/race">Back to race</Link>
      </AuthLayout>
    )
  }

  if (authLoading || pending) {
    return (
      <AuthLayout title="Joining the race" subtitle={`Room ${code}`}>
        <p className="auth-loading" role="status">{pending ? 'Connecting to the online room…' : 'Restoring your session…'}</p>
        {error && <AuthError message={error} />}
      </AuthLayout>
    )
  }

  if (error) {
    return (
      <AuthLayout title="Could not join room" subtitle={`Room ${code}`}>
        <AuthError message={error} />
        <Link className="button button-primary auth-submit auth-home-link" to="/race">Back to race</Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="You're invited to race" subtitle={`Join online room ${code} with your account.`}>
      <div className="guest-room-code" aria-label={`Room code ${code}`}>{code}</div>
      {isGuest ? (
        <>
          <AuthError message="Guest sessions cannot join online races. Switch to a registered account to continue." />
          <button className="button button-primary auth-submit" type="button" onClick={() => void switchToAccount()}>
            Switch to account
          </button>
        </>
      ) : (
        <p className="auth-loading">Sign in or create an account to join this online race.</p>
      )}
      {!isGuest && (
        <p className="auth-switch">
          <Link to="/login" onClick={() => sessionStorage.setItem('pendingRoom', code)}>Sign in</Link>
          <span aria-hidden="true"> · </span>
          <Link to="/register" onClick={() => sessionStorage.setItem('pendingRoom', code)}>Create an account</Link>
        </p>
      )}
    </AuthLayout>
  )
}
