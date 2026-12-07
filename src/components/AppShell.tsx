import {
  ChartNoAxesColumnIncreasing,
  Flag,
  ImageOff,
  LogOut,
  Settings,
  Trophy,
  UserRound,
  UsersRound,
} from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Avatar } from './Avatar'
import { GuestUpgradeBanner } from './GuestUpgradeBanner'
import { useApp } from '../context/useApp'
import { useAuth } from '../context/useAuth'
import { getLevel } from '../utils/game'
import { LEADERBOARD_UPDATED_EVENT } from '../services/leaderboardService'

const publicLinks = [
  { to: '/race', label: 'Race', Icon: Flag },
  { to: '/test', label: 'Test', Icon: ChartNoAxesColumnIncreasing },
  { to: '/leaderboard', label: 'Leaderboard', Icon: Trophy },
]
const accountLinks = [
  { to: '/friends', label: 'Friends', Icon: UsersRound },
]

export function AppShell() {
  const { profile, toast } = useApp()
  const auth = useAuth()
  const navigate = useNavigate()
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const [confirmSignOut, setConfirmSignOut] = useState(false)
  const level = getLevel(profile.xp)

  const logout = async () => {
    try {
      await auth.signOut()
      setAccountMenuOpen(false)
      setConfirmSignOut(false)
      navigate('/login', { replace: true })
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not sign out.')
    }
  }

  const removeAvatar = async () => {
    try {
      await auth.removeAvatar()
      window.dispatchEvent(new Event(LEADERBOARD_UPDATED_EVENT))
      setAccountMenuOpen(false)
      toast('Avatar photo removed')
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Avatar photo could not be removed.')
    }
  }

  useEffect(() => {
    if (!confirmSignOut) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setConfirmSignOut(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [confirmSignOut])

  return (
    <>
      <header className="app-header">
        <button className="brand" onClick={() => navigate('/race')} aria-label="TypeRace home">
          <span className="brand-flag" aria-hidden="true" />
          <span>Type<span className="brand-accent">Race</span></span>
        </button>
        <nav className="primary-nav" aria-label="Main navigation">
          {[...publicLinks, ...(auth.isAuthenticated && !auth.isGuest ? accountLinks : auth.isGuest ? [accountLinks[0]] : [])].map(({ to, label, Icon }) => (
            auth.isGuest && (to === '/leaderboard' || to === '/friends')
              ? <span key={to} className="nav-locked" title="Create an account to unlock this" aria-disabled="true"><Icon size={17} strokeWidth={2} /><span>{label}</span></span>
              : <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'active' : '')}>
                  <Icon size={17} strokeWidth={2} />
                  <span>{label}</span>
                </NavLink>
          ))}
        </nav>
        <div className="header-account">
          {auth.isAuthenticated ? (
            <>
              <span className="level-chip">Lv {level.level}</span>
              <div className="account-menu-wrap">
                <button type="button" className="account-menu-trigger" onClick={() => setAccountMenuOpen((open) => !open)} aria-expanded={accountMenuOpen} aria-label="Open account menu">
                  <Avatar name={auth.profile?.displayName || auth.profile?.username || 'You'} me size={56} />
                  <span>{auth.profile?.displayName || auth.profile?.username || 'Profile'}</span>
                </button>
                {accountMenuOpen && (
                  <div className="account-menu">
                    <strong>{auth.profile?.displayName || auth.profile?.username || 'TypeRace player'}</strong>
                    <button type="button" onClick={() => { setAccountMenuOpen(false); navigate('/profile') }}><UserRound size={15} /> Profile</button>
                    {auth.profile?.avatarUrl && (
                      <button
                        type="button"
                        onClick={() => void removeAvatar()}
                      ><ImageOff size={15} /> Remove avatar photo</button>
                    )}
                    <button type="button" onClick={() => { setAccountMenuOpen(false); navigate('/settings') }}><Settings size={15} /> Settings</button>
                    <button type="button" onClick={() => { setAccountMenuOpen(false); setConfirmSignOut(true) }}><LogOut size={15} /> Sign out</button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="header-auth-links">
              <button type="button" className="button header-login" onClick={() => navigate('/login')}>Sign in</button>
              <button type="button" className="button button-primary header-register" onClick={() => navigate('/register')}>Join</button>
            </div>
          )}
        </div>
      </header>
      <GuestUpgradeBanner />
      <main className="main-content">
        <Outlet />
      </main>
      {confirmSignOut && (
        <div className="modal-backdrop" role="presentation" onClick={() => setConfirmSignOut(false)}>
          <section
            className="modal-card signout-confirmation"
            role="dialog"
            aria-modal="true"
            aria-labelledby="signout-title"
            aria-describedby="signout-description"
            onClick={(event) => event.stopPropagation()}
          >
            <span className="eyebrow">ACCOUNT</span>
            <h2 id="signout-title">Sign out?</h2>
            <p id="signout-description" className="muted">Are you sure you want to sign out of your TypeRace account?</p>
            <div className="button-row">
              <button type="button" className="button button-danger" onClick={() => void logout()}>Yes, sign out</button>
              <button type="button" className="button" autoFocus onClick={() => setConfirmSignOut(false)}>No, stay signed in</button>
            </div>
          </section>
        </div>
      )}
    </>
  )
}
