import { useState } from 'react'
import { BellRing, Eye, Gauge, RotateCcw, Volume2 } from 'lucide-react'
import { PageTitle } from '../components/PageTitle'
import { SupabaseConnectionIndicator } from '../components/SupabaseConnectionIndicator'
import { useApp } from '../context/useApp'
import type { Privacy } from '../types/game'
import { DEFAULT_PROFILE } from '../types/game'

export function SettingsPage() {
  const { profile, setProfile, toast } = useApp()
  const [confirmReset, setConfirmReset] = useState(false)

  const toggle = (key: 'sound' | 'rm') => {
    setProfile((current) => ({ ...current, [key]: !current[key] }))
    toast('Settings saved')
  }

  const reset = () => {
    setProfile({
      ...DEFAULT_PROFILE,
      uid: Math.random().toString(36).slice(2, 8),
      hist: [],
      bench: {},
      beat: {},
      fr: [],
      rq: [],
      pend: [],
    })
    setConfirmReset(false)
    toast('Local profile reset')
  }

  return (
    <section>
      <PageTitle title="Settings" subtitle="Tune your practice experience." />
      <div className="settings-layout">
        <section className="card settings-list">
          <div className="settings-row">
            <div className="settings-icon"><Volume2 size={17} /></div>
            <div className="settings-copy"><strong>Typing sound</strong><span>Soft key feedback while you type.</span></div>
            <button type="button" className={`toggle ${profile.sound ? 'enabled' : ''}`} role="switch" aria-checked={profile.sound} onClick={() => toggle('sound')}><span /></button>
          </div>
          <div className="settings-row">
            <div className="settings-icon"><Gauge size={17} /></div>
            <div className="settings-copy"><strong>Reduced motion</strong><span>Reduce transitions and race animation.</span></div>
            <button type="button" className={`toggle ${profile.rm ? 'enabled' : ''}`} role="switch" aria-checked={profile.rm} onClick={() => toggle('rm')}><span /></button>
          </div>
          <div className="settings-row">
            <div className="settings-icon"><Eye size={17} /></div>
            <div className="settings-copy"><strong>Profile privacy</strong><span>Choose who can see your profile when online.</span></div>
            <select value={profile.priv} onChange={(event) => {
              setProfile((current) => ({ ...current, priv: event.target.value as Privacy }))
              toast('Privacy preference saved')
            }}>
              <option>Everyone</option><option>Friends</option><option>Only me</option>
            </select>
          </div>
          <div className="settings-row">
            <div className="settings-icon"><BellRing size={17} /></div>
            <div className="settings-copy"><strong>Race notifications</strong><span>Room and friend notifications are local only in Phase 1.</span></div>
            <TagPhase />
          </div>
        </section>
        <aside className="card reset-card">
          <div className="settings-icon reset-icon"><RotateCcw size={17} /></div>
          <h2>Reset profile data</h2>
          <p className="muted">Clear your stats, XP, friends, and history saved for this account.</p>
          {confirmReset ? (
            <div className="button-row">
              <button type="button" className="button button-danger" onClick={reset}>Confirm reset</button>
              <button type="button" className="button" onClick={() => setConfirmReset(false)}>Cancel</button>
            </div>
          ) : <button type="button" className="button button-danger" onClick={() => setConfirmReset(true)}>Reset profile</button>}
        </aside>
      </div>
      <p className="settings-note muted">Signed-in game progress syncs to your profile. Guest progress remains saved in this browser.</p>
      <SupabaseConnectionIndicator />
    </section>
  )
}

function TagPhase() {
  return <span className="tag">Local only</span>
}
