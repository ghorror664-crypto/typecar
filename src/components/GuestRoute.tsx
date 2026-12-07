import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

export function GuestRoute() {
  const { isAuthenticated, loading, profileLoading, needsOnboarding } = useAuth()
  const location = useLocation()
  if (loading || profileLoading) return <div className="auth-loading" role="status">Checking your session…</div>

  if (isAuthenticated) {
    if (needsOnboarding) return <Navigate to="/register" replace />
    const requestedReturn = location.state?.from
    const returnTo = typeof requestedReturn === 'string' && requestedReturn.startsWith('/') && !requestedReturn.startsWith('//')
      ? requestedReturn
      : '/race'
    return <Navigate to={returnTo} replace />
  }
  return <Outlet />
}
