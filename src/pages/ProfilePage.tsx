import { useMemo, useRef, useState } from 'react'
import { Camera, ChartNoAxesColumnIncreasing, History, Medal, Trophy, X } from 'lucide-react'
import { Avatar } from '../components/Avatar'
import { RankBadge, Tag } from '../components/Badge'
import { PageTitle } from '../components/PageTitle'
import { ACHIEVEMENTS } from '../data/achievements'
import { useApp } from '../context/useApp'
import { useAuth } from '../context/useAuth'
import { FRAMES } from '../types/game'
import type { MatchRecord } from '../types/game'
import { getFrameIndex, getLevel, getRank } from '../utils/game'

export function ProfilePage() {
  const { profile, setProfile, toast } = useApp()
  const { profile: authProfile, profileError, profileLoading } = useAuth()
  const [selectedMatch, setSelectedMatch] = useState<MatchRecord | null>(null)
  const uploadRef = useRef<HTMLInputElement>(null)
  const level = getLevel(profile.xp)
  const rank = getRank(profile.rating)
  const frame = getFrameIndex(profile)
  const historyPoints = useMemo(
    () => profile.hist.map((match) => match.wpm).reverse().slice(-15),
    [profile.hist],
  )
  const maxPoint = Math.max(60, ...historyPoints)
  const average = profile.hist.length
    ? Math.round(profile.hist.reduce((total, match) => total + match.wpm, 0) / profile.hist.length)
    : 0
  const stats = [
    { value: profile.best, label: 'Best WPM' },
    { value: average, label: 'Average WPM' },
    { value: profile.rating, label: `Rating · ${rank.name}` },
    { value: profile.races, label: 'Races' },
    { value: profile.wins, label: 'Wins' },
    { value: profile.races - profile.wins, label: 'Losses' },
    { value: profile.races ? `${Math.round((profile.wins / profile.races) * 100)}%` : '—', label: 'Win rate' },
  ]

  const handleUpload = (file?: File) => {
    if (!file) return
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
      toast('Use PNG, JPG, WebP or GIF')
      return
    }
    if (file.size > 1_000_000) {
      toast('Image must be under 1 MB')
      return
    }
    const reader = new FileReader()
    reader.onerror = () => toast('Could not read that image')
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        toast('Could not read that image')
        return
      }
      setProfile((current) => ({ ...current, img: reader.result as string }))
      toast('Avatar updated')
    }
    reader.readAsDataURL(file)
  }

  return (
    <section className="profile-page">
      <PageTitle title="Your profile" subtitle="Your progress, personal records, and racing rewards." />
      <div className="profile-hero card">
        <Avatar me size={92} />
        <div className="profile-main">
          <div className="profile-name-row">
            <div>
              <h2>{authProfile?.displayName || authProfile?.username || 'TypeRace player'}</h2>
              <span className="muted mono">{profileLoading ? 'Loading account…' : authProfile?.username ? `@${authProfile.username}` : `#${profile.uid}`}</span>
            </div>
            <button type="button" className="button" onClick={() => uploadRef.current?.click()}><Camera size={15} /> Change avatar</button>
            <input ref={uploadRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(event) => handleUpload(event.target.files?.[0])} />
          </div>
          {profileError && <p className="text-error small" role="status">{profileError}</p>}
          <div className="badge-row"><RankBadge rating={profile.rating} /><Tag>{FRAMES[frame].name} frame</Tag></div>
          <div className="level-progress-copy"><strong>Level {level.level}</strong><span>{profile.xp.toLocaleString()} XP total</span></div>
          <div className="progress-bar"><span style={{ width: `${(level.current / level.needed) * 100}%` }} /></div>
          <span className="muted small">{level.needed - level.current} XP to level {level.level + 1}</span>
        </div>
      </div>

      <div className="profile-stats-grid">
        {stats.map((stat) => <div className="card profile-stat-card" key={stat.label}><strong>{stat.value}</strong><span>{stat.label}</span></div>)}
      </div>

      <section className="profile-section">
        <div className="section-heading"><h2><ChartNoAxesColumnIncreasing size={18} /> WPM history</h2><span>Recent runs</span></div>
        <div className="card chart-card">
          {historyPoints.length > 1 ? (
            <svg viewBox="0 0 600 120" className="history-chart" role="img" aria-label="Recent WPM trend">
              <defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#b6f34a" stopOpacity=".25" /><stop offset="100%" stopColor="#b6f34a" stopOpacity="0" /></linearGradient></defs>
              <polygon fill="url(#chartFill)" points={`0,118 ${historyPoints.map((point, index) => `${(index * 600) / (historyPoints.length - 1)},${112 - (point / maxPoint) * 96}`).join(' ')} 600,118`} />
              <polyline fill="none" stroke="#b6f34a" strokeWidth="3" vectorEffect="non-scaling-stroke" points={historyPoints.map((point, index) => `${(index * 600) / (historyPoints.length - 1)},${112 - (point / maxPoint) * 96}`).join(' ')} />
            </svg>
          ) : <p className="empty-note">Finish a couple of tests or races to see your trend.</p>}
        </div>
      </section>

      <section className="profile-section">
        <div className="section-heading"><h2><Medal size={18} /> Frames</h2><span>Three verified tests to unlock</span></div>
        <div className="frame-grid">
          {FRAMES.map((item, index) => {
            const completed = profile.bench[item.benchmark] ?? 0
            const unlocked = index === 0 || completed >= 3
            return (
              <div className={`card frame-card ${unlocked ? '' : 'locked'}`} key={item.name}>
                <Avatar name="You" frame={index} me={index === frame} image={index === frame ? profile.img : ''} size={64} />
                <strong>{item.name}</strong>
                <span className="muted small">{index ? `${item.benchmark} WPM · ${Math.min(3, completed)}/3 verified` : 'Always unlocked'}</span>
              </div>
            )
          })}
        </div>
        <p className="muted small">Frames require three separate 60-second tests at 95%+ accuracy above their WPM benchmark.</p>
      </section>

      <section className="profile-section">
        <div className="section-heading"><h2><Trophy size={18} /> Achievements</h2><span>{ACHIEVEMENTS.filter((achievement) => achievement.unlocked(profile)).length}/{ACHIEVEMENTS.length} unlocked</span></div>
        <div className="achievement-grid">
          {ACHIEVEMENTS.map((achievement) => {
            const unlocked = achievement.unlocked(profile)
            return (
              <article className={`card achievement-card ${unlocked ? '' : 'locked'}`} key={achievement.name} style={{ '--achievement-color': achievement.color } as React.CSSProperties}>
                <div className="achievement-icon"><Trophy size={17} /></div>
                <strong>{achievement.name}</strong>
                <span>{achievement.description}</span>
                <small>{unlocked ? 'Unlocked' : 'Locked'}</small>
              </article>
            )
          })}
        </div>
      </section>

      <section className="profile-section">
        <div className="section-heading"><h2><History size={18} /> Match history</h2><span>Last {Math.min(10, profile.hist.length)} runs</span></div>
        <div className="card history-list">
          {profile.hist.length ? profile.hist.slice(0, 10).map((match) => (
            <button type="button" className="history-row" key={match.id} onClick={() => setSelectedMatch(match)}>
              <span className="history-kind">{match.k.startsWith('Race') ? <FlagIcon /> : <ChartNoAxesColumnIncreasing size={16} />}</span>
              <span className="history-description"><strong>{match.k}</strong><small>{new Date(match.t).toLocaleDateString()} · {match.res}</small></span>
              <span className="history-wpm">{match.wpm}<small>WPM</small></span>
            </button>
          )) : <p className="empty-note">No matches yet. Take a typing test or start a practice race.</p>}
        </div>
      </section>

      {selectedMatch && (
        <div className="modal-backdrop" role="presentation" onClick={() => setSelectedMatch(null)}>
          <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="match-title" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="icon-button modal-close" onClick={() => setSelectedMatch(null)} aria-label="Close match details"><X size={18} /></button>
            <span className="eyebrow">MATCH SUMMARY</span>
            <h2 id="match-title">{selectedMatch.k}</h2>
            <p className="muted">{new Date(selectedMatch.t).toLocaleString()} · {selectedMatch.res}</p>
            <div className="result-grid modal-stats">
              <div className="typing-stat"><span>{selectedMatch.wpm}</span><small>WPM</small></div>
              <div className="typing-stat"><span>{selectedMatch.acc}%</span><small>Accuracy</small></div>
              <div className="typing-stat"><span>+{selectedMatch.xp}</span><small>XP</small></div>
              <div className="typing-stat"><span>{selectedMatch.dr > 0 ? '+' : ''}{selectedMatch.dr}</span><small>Rating change</small></div>
            </div>
            <p className="muted small">Opponents: {selectedMatch.opp}</p>
          </section>
        </div>
      )}
    </section>
  )
}

function FlagIcon() {
  return <Trophy size={16} />
}
