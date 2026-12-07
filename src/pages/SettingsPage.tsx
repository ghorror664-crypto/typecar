import { BellRing, Gauge, Volume2 } from 'lucide-react'
import { PageTitle } from '../components/PageTitle'
import { SupabaseConnectionIndicator } from '../components/SupabaseConnectionIndicator'
import { useApp } from '../context/useApp'

export function SettingsPage() {
  const { profile, setProfile, toast } = useApp()

  const toggle = (key: 'sound' | 'rm') => {
    setProfile((current) => ({ ...current, [key]: !current[key] }))
    toast('Settings saved')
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
            <div className="settings-icon"><BellRing size={17} /></div>
            <div className="settings-copy"><strong>Race notifications</strong><span>Room and friend notifications are local only in Phase 1.</span></div>
            <TagPhase />
          </div>
        </section>
      </div>
      <p className="settings-note muted">Signed-in game progress syncs to your profile. Guest progress remains saved in this browser.</p>
      <SupabaseConnectionIndicator />
    </section>
  )
}

function TagPhase() {
  return <span className="tag">Local only</span>
}
