import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

export function GuestRoute() {
  const { isAuthenticated, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="auth-loading" role="status">Sessiya tekshirilmoqda…</div>
  const requestedReturn = location.state?.from
  const returnTo = typeof requestedReturn === 'string' && requestedReturn.startsWith('/') && !requestedReturn.startsWith('//')
    ? requestedReturn
    : '/race'
  if (isAuthenticated) return <Navigate to={returnTo} replace />
  return <Outlet />
}
