import {
  ChartNoAxesColumnIncreasing,
  Flag,
  LogOut,
  Settings,
  Trophy,
  UserRound,
  UsersRound,
} from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { Avatar } from './Avatar'
import { GuestUpgradeBanner } from './GuestUpgradeBanner'
import { useApp } from '../context/useApp'
import { useAuth } from '../context/useAuth'
import { getLevel } from '../utils/game'

const publicLinks = [
  { to: '/race', label: 'Race', Icon: Flag },
  { to: '/test', label: 'Test', Icon: ChartNoAxesColumnIncreasing },
  { to: '/leaderboard', label: 'Leaderboard', Icon: Trophy },
]
const accountLinks = [
  { to: '/friends', label: 'Friends', Icon: UsersRound },
  { to: '/profile', label: 'Profile', Icon: UserRound },
]

export function AppShell() {
  const { profile, toast } = useApp()
  const auth = useAuth()
  const navigate = useNavigate()
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const level = getLevel(profile.xp)

  const logout = async () => {
    try {
      await auth.signOut()
      setAccountMenuOpen(false)
      navigate('/login', { replace: true })
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not sign out.')
    }
  }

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
              <button type="button" className="icon-button settings-shortcut" onClick={() => navigate('/settings')} aria-label="Settings" title="Settings">
                <Settings size={18} />
              </button>
              <span className="level-chip">Lv {level.level}</span>
              <div className="account-menu-wrap">
                <button type="button" className="account-menu-trigger" onClick={() => setAccountMenuOpen((open) => !open)} aria-expanded={accountMenuOpen} aria-label="Open account menu">
                  <Avatar name={auth.profile?.displayName || auth.profile?.username || 'You'} me size={34} />
                  <span>{auth.profile?.username ?? auth.user?.email}</span>
                </button>
                {accountMenuOpen && (
                  <div className="account-menu">
                    <strong>{auth.profile?.displayName || auth.profile?.username || 'TypeRace player'}</strong>
                    <button type="button" onClick={() => { setAccountMenuOpen(false); navigate('/profile') }}><UserRound size={15} /> Profile</button>
                    <button type="button" onClick={() => void logout()}><LogOut size={15} /> Sign out</button>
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
    </>
  )
}
