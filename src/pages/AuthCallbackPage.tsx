import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { AuthError } from '../components/AuthError'
import { AuthLayout } from '../components/AuthLayout'
import { useAuth } from '../context/useAuth'
import { authErrorMessage, joinRoomByCode, normalizeRoomCode } from '../services/authService'

export function AuthCallbackPage() {
  const { isAuthenticated, loading } = useAuth()
  const location = useLocation()
  const [roomError, setRoomError] = useState('')
  const roomJoinStarted = useRef(false)
  const query = new URLSearchParams(location.search)
  const hash = new URLSearchParams(location.hash.replace(/^#/, ''))
  const failed = query.has('error') || query.has('error_description') || hash.has('error')
  const errorCode = query.get('error') ?? hash.get('error') ?? ''
  const errorDescription = query.get('error_description') ?? hash.get('error_description') ?? ''
  const failureDetails = `${errorCode} ${errorDescription}`.toLowerCase()
  const providerDisabled = failureDetails.includes('provider')
    && (failureDetails.includes('enable') || failureDetails.includes('unsupported'))
  const redirectMismatch = failureDetails.includes('redirect_uri')
    || failureDetails.includes('redirect url')
  const failureMessage = providerDisabled
    ? 'Google sign-in is not enabled for this Supabase project. Please try email sign-in or ask the administrator to enable Google.'
    : redirectMismatch
      ? 'Google sign-in redirect is not allowed. Add this app URL to the Supabase redirect URL allow list.'
    : errorCode === 'access_denied'
      ? 'Google sign-in was cancelled. You can try again whenever you’re ready.'
      : 'Google sign-in could not be completed. Check the Google provider setup and try again.'
  const signupVerification = query.get('type') === 'signup'
  const pendingRoom = isAuthenticated ? sessionStorage.getItem('pendingRoom') : null
  const normalizedPendingRoom = pendingRoom ? normalizeRoomCode(pendingRoom) : ''
  const invalidPendingRoom = Boolean(pendingRoom && !/^[A-Z0-9]{5}$/.test(normalizedPendingRoom))

  useEffect(() => {
    if (loading || !isAuthenticated || !pendingRoom || roomJoinStarted.current) return
    roomJoinStarted.current = true
    if (invalidPendingRoom) return
    const code = normalizedPendingRoom
    void joinRoomByCode(code).then((joinedCode) => {
      sessionStorage.removeItem('pendingRoom')
      window.location.replace(`/race?room=${joinedCode}`)
    }).catch((reason: unknown) => {
      setRoomError(authErrorMessage(reason, 'Could not join this room. Please try again.'))
    })
  }, [invalidPendingRoom, isAuthenticated, loading, normalizedPendingRoom, pendingRoom])

  if (!loading && isAuthenticated && pendingRoom && !roomError && !invalidPendingRoom) {
    return <AuthLayout title="Joining your room" subtitle={`Room ${normalizeRoomCode(pendingRoom)}`}>
      <p className="auth-loading" role="status">Connecting to your room…</p>
    </AuthLayout>
  }
  if (!loading && isAuthenticated && !pendingRoom) return <Navigate to="/race" replace />
  if (!loading && signupVerification && !failed) {
    return <Navigate to="/login" replace state={{ notice: 'Email verified. You can now sign in.' }} />
  }

  return (
    <AuthLayout
      title={failed ? 'Sign-in not completed' : 'Finishing sign-in'}
      subtitle={failed ? 'You can try again whenever you’re ready.' : 'Restoring your secure session.'}
    >
      {loading && !failed ? (
        <p className="auth-loading" role="status">Connecting your account…</p>
      ) : (
        <>
          <AuthError message={invalidPendingRoom ? 'Invalid room code' : roomError || (failed
            ? failureMessage
            : 'We couldn’t verify the sign-in response. Please try again.')} />
          <p className="auth-switch">
            <Link to="/login">Back to sign in</Link>
            <span aria-hidden="true"> · </span>
            <Link to="/register">Create an account</Link>
          </p>
        </>
      )}
    </AuthLayout>
  )
}
