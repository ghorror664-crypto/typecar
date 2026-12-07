import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

export function ProtectedRoute() {
  const { isAuthenticated, loading, profileLoading, needsOnboarding } = useAuth()
  const location = useLocation()

  if (loading || profileLoading) return <div className="auth-loading" role="status">Checking your session…</div>
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  if (needsOnboarding) {
    return <Navigate to="/register" replace />
  }
  return <Outlet />
}
