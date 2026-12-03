import { Flag } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'

export function AuthLayout({ title, subtitle, children }: {
  title: string
  subtitle: string
  children: ReactNode
}) {
  return (
    <main className="auth-page">
      <div className="auth-visual" aria-hidden="true">
        <div className="auth-track-lines" />
        <div className="auth-visual-copy">
          <span className="eyebrow"><span className="live-dot" /> BUILT FOR THE GRID</span>
          <p>Find your pace.<br />Own the track.</p>
        </div>
      </div>
      <section className="auth-panel">
        <Link className="auth-brand" to="/race" aria-label="TypeRace home">
          <span className="brand-flag" />
          <span>Type<span className="brand-accent">Race</span></span>
        </Link>
        <div className="auth-card">
          <span className="auth-icon"><Flag size={17} /></span>
          <h1>{title}</h1>
          <p className="muted">{subtitle}</p>
          {children}
        </div>
        <span className="auth-footnote">SECURE SIGN-IN · POWERED BY SUPABASE</span>
      </section>
    </main>
  )
}
