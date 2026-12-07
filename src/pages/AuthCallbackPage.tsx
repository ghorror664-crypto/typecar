import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AuthError } from '../components/AuthError'
import { AuthLayout } from '../components/AuthLayout'
import { useAuth } from '../context/useAuth'
import { savePendingRegistrationEmail } from '../lib/authState'
import { authErrorMessage, joinRoomByCode, normalizeRoomCode } from '../services/authService'

export function AuthCallbackPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, isAuthenticated, loading, profileLoading, needsOnboarding } = useAuth()
  const [roomError, setRoomError] = useState('')
  const handled = useRef(false)

  const query = new URLSearchParams(location.search)
  const hash = new URLSearchParams(location.hash.replace(/^#/, ''))
  const failed = query.has('error') || query.has('error_description') || hash.has('error')
  const errorCode = query.get('error') ?? hash.get('error') ?? ''
  const errorDescription = query.get('error_description') ?? hash.get('error_description') ?? ''
  const failureDetails = `${errorCode} ${errorDescription}`.toLowerCase()
  const providerDisabled = failureDetails.includes('provider')
    && (failureDetails.includes('enable') || failureDetails.includes('unsupported'))
  const redirectMismatch = failureDetails.includes('redirect_uri') || failureDetails.includes('redirect url')
  const signupVerification = query.get('type') === 'signup'

  const failureMessage = providerDisabled
    ? 'Google sign-in is not enabled for this Supabase project. Please use email sign-in.'
    : redirectMismatch
      ? 'Google sign-in redirect is not allowed. Add this app URL to the Supabase redirect URL allow list.'
      : errorCode === 'access_denied'
        ? 'Google sign-in was cancelled. You can try again whenever you’re ready.'
        : signupVerification
          ? 'Your email is verified. Sign in to continue.'
          : 'We couldn’t complete the sign-in. Check your connection and try again.'

  const pendingRoom = sessionStorage.getItem('pendingRoom')
  const normalizedRoom = pendingRoom ? normalizeRoomCode(pendingRoom) : ''
  const invalidRoom = Boolean(pendingRoom && !/^[A-Z0-9]{5}$/.test(normalizedRoom))

  useEffect(() => {
    if (failed || handled.current) return
    if (loading || profileLoading) return
    if (!isAuthenticated) return

    handled.current = true
    if (needsOnboarding) {
      savePendingRegistrationEmail(user?.email ?? '')
      navigate('/register', { replace: true })
      return
    }
    if (!pendingRoom) {
      navigate('/race', { replace: true })
      return
    }
    if (invalidRoom) return
    void joinRoomByCode(normalizedRoom).then((joinedCode) => {
      sessionStorage.removeItem('pendingRoom')
      navigate(`/race?room=${joinedCode}`, { replace: true })
    }).catch((reason: unknown) => {
      setRoomError(authErrorMessage(reason, 'Could not join this room. Please try again.'))
    })
  }, [failed, invalidRoom, isAuthenticated, loading, needsOnboarding, navigate, normalizedRoom, pendingRoom, profileLoading, user?.email])

  if (failed) {
    return (
      <AuthLayout title="Sign-in not completed" subtitle="No changes were made to your account.">
        <AuthError message={failureMessage} />
        <p className="auth-switch">
          <Link to="/login">Back to sign in</Link>
          <span aria-hidden="true"> · </span>
          <Link to="/register">Create an account</Link>
        </p>
      </AuthLayout>
    )
  }

  if (!loading && !profileLoading && !isAuthenticated) {
    return (
      <AuthLayout title="Sign-in not completed" subtitle="The verification response could not be restored.">
        <AuthError message={failureMessage} />
        <p className="auth-switch"><Link to="/login">Back to sign in</Link></p>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title={needsOnboarding ? 'Setting up your racer' : 'Finishing sign-in'}
      subtitle={needsOnboarding ? 'Choose a username to complete your account.' : 'Restoring your secure session.'}
    >
      {roomError
        ? <AuthError message={roomError} />
        : <p className="auth-loading" role="status">
            {needsOnboarding ? 'Preparing username setup…' : 'Connecting your account…'}
          </p>}
    </AuthLayout>
  )
}
