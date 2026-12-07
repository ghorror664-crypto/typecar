import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { GuestRoute } from './components/GuestRoute'
import { ProtectedRoute } from './components/ProtectedRoute'
import { AppProvider } from './context/AppProvider'
import { FriendsPage } from './pages/FriendsPage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { LeaderboardPage } from './pages/LeaderboardPage'
import { LoginPage } from './pages/LoginPage'
import { ProfilePage } from './pages/ProfilePage'
import { PublicProfilePage } from './pages/PublicProfilePage'
import { RacePage } from './pages/RacePage'
import { RegisterPage } from './pages/RegisterPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { SettingsPage } from './pages/SettingsPage'
import { TestPage } from './pages/TestPage'
import { AuthCallbackPage } from './pages/AuthCallbackPage'
import { JoinRoomPage } from './pages/JoinRoomPage'
import { useAuth } from './context/useAuth'

function App() {
  return (
    <AppProvider>
      <Routes>
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route path="/join/:code" element={<JoinRoomPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route element={<AppShell />}>
          <Route index element={<HomeRedirect />} />
          <Route path="/race" element={<RacePage />} />
          <Route path="/test" element={<TestPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/profile/:userId" element={<PublicProfilePage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/friends" element={<FriendsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/test" replace />} />
        </Route>
      </Routes>
    </AppProvider>
  )
}

function HomeRedirect() {
  const { isAuthenticated, loading, profileLoading, needsOnboarding } = useAuth()
  if (loading || profileLoading) return <div className="auth-loading" role="status">Checking your session…</div>
  if (isAuthenticated) return <Navigate to={needsOnboarding ? '/register' : '/race'} replace />
  return <Navigate to="/test" replace />
}

export default App
