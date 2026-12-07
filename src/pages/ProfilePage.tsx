import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, ChartNoAxesColumnIncreasing, Check, History, Medal, Pencil, Trophy, X } from 'lucide-react'
import { Avatar } from '../components/Avatar'
import { Tag } from '../components/Badge'
import { PageTitle } from '../components/PageTitle'
import { ACHIEVEMENTS } from '../data/achievements'
import { useApp } from '../context/useApp'
import { useAuth } from '../context/useAuth'
import { FRAMES } from '../types/game'
import type { MatchRecord } from '../types/game'
import {
  getAuthUnlockedProfileFrames,
  normalizeUsername,
  selectAuthProfileFrame,
  validateUsername,
} from '../services/authService'
import { LEADERBOARD_UPDATED_EVENT } from '../services/leaderboardService'
import { getFrameIndex, getLevel, getProfileFrameId, getRank } from '../utils/game'

export function ProfilePage() {
  const { profile, setProfile, toast } = useApp()
  const {
    profile: authProfile,
    profileError,
    profileLoading,
    updateUsername,
    updateDisplayName,
    updateAvatar,
    user,
  } = useAuth()
  const [selectedMatch, setSelectedMatch] = useState<MatchRecord | null>(null)
  const [editingUsername, setEditingUsername] = useState(false)
  const [editingDisplayName, setEditingDisplayName] = useState(false)
  const [usernameDraft, setUsernameDraft] = useState('')
  const [displayNameDraft, setDisplayNameDraft] = useState('')
  const [usernameSaving, setUsernameSaving] = useState(false)
  const [displayNameSaving, setDisplayNameSaving] = useState(false)
  const [avatarSaving, setAvatarSaving] = useState(false)
  const [avatarError, setAvatarError] = useState('')
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [usernameError, setUsernameError] = useState('')
  const [displayNameError, setDisplayNameError] = useState('')
  const [unlockedFrameIds, setUnlockedFrameIds] = useState<string[]>([])
  const [frameLoadError, setFrameLoadError] = useState('')
  const [selectingFrame, setSelectingFrame] = useState<number | null>(null)
  const uploadRef = useRef<HTMLInputElement>(null)
  const level = getLevel(profile.xp)
  const rank = getRank(profile.rating)
  const frame = getFrameIndex(profile)
  const avatarName = authProfile?.displayName || authProfile?.username || 'TypeRace player'

  useEffect(() => {
    if (!avatarPreview) return
    return () => URL.revokeObjectURL(avatarPreview)
  }, [avatarPreview])

  useEffect(() => {
    if (!user?.id) return

    let active = true
    const loadUnlockedFrames = () => {
      void getAuthUnlockedProfileFrames(user.id)
        .then((result) => {
          if (!active) return
          setUnlockedFrameIds(result)
          setFrameLoadError('')
        })
        .catch((error: unknown) => {
          if (!active) return
          console.error('Could not load unlocked profile frames:', error)
          setFrameLoadError(error instanceof Error ? error.message : 'Unlocked frames could not be loaded.')
        })
    }

    loadUnlockedFrames()
    window.addEventListener(LEADERBOARD_UPDATED_EVENT, loadUnlockedFrames)
    return () => {
      active = false
      window.removeEventListener(LEADERBOARD_UPDATED_EVENT, loadUnlockedFrames)
    }
  }, [user?.id])

  const selectFrame = async (frameIndex: number) => {
    const frameId = getProfileFrameId(frameIndex)
    if (!user?.id || !frameId || selectingFrame !== null) return
    const benchmark = FRAMES[frameIndex]?.benchmark
    const completedRuns = benchmark === undefined ? 0 : profile.bench[benchmark] ?? 0
    const unlocked = frameIndex === 0
      || completedRuns >= 3
      || unlockedFrameIds.includes(frameId)
    if (!unlocked) {
      toast(`${FRAMES[frameIndex].name} is not unlocked on this account yet.`)
      return
    }

    setSelectingFrame(frameIndex)
    try {
      const selected = await selectAuthProfileFrame(user.id, frameId)
      if (!selected) {
        toast(`${FRAMES[frameIndex].name} is not unlocked on this account yet.`)
        return
      }
      setProfile((current) => ({ ...current, selectedFrame: frameIndex }))
      toast(`${FRAMES[frameIndex].name} frame selected`)
      window.dispatchEvent(new Event(LEADERBOARD_UPDATED_EVENT))
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Profile frame could not be selected.')
    } finally {
      setSelectingFrame(null)
    }
  }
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
  const normalizedUsername = normalizeUsername(usernameDraft)
  const usernameValidationError = normalizedUsername ? validateUsername(normalizedUsername) : 'Username is required.'
  const normalizedDisplayName = displayNameDraft.trim()
  const displayNameValidationError = !normalizedDisplayName
    ? 'Name is required.'
    : normalizedDisplayName.length > 40
      ? 'Name must be 40 characters or fewer.'
      : ''

  const startUsernameEdit = () => {
    setUsernameDraft(authProfile?.username ?? '')
    setUsernameError('')
    setEditingUsername(true)
  }

  const startDisplayNameEdit = () => {
    setDisplayNameDraft(authProfile?.displayName ?? '')
    setDisplayNameError('')
    setEditingDisplayName(true)
  }

  const saveDisplayName = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (displayNameValidationError) {
      setDisplayNameError(displayNameValidationError)
      return
    }

    setDisplayNameSaving(true)
    setDisplayNameError('')
    try {
      await updateDisplayName(normalizedDisplayName)
      setEditingDisplayName(false)
      toast('Name updated')
    } catch (error) {
      setDisplayNameError(error instanceof Error ? error.message : 'Name could not be updated.')
    } finally {
      setDisplayNameSaving(false)
    }
  }

  const saveUsername = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (usernameValidationError) {
      setUsernameError(usernameValidationError)
      return
    }

    setUsernameSaving(true)
    setUsernameError('')
    try {
      await updateUsername(normalizedUsername)
      setEditingUsername(false)
      toast('Username updated')
    } catch (error) {
      setUsernameError(error instanceof Error ? error.message : 'Username could not be updated.')
    } finally {
      setUsernameSaving(false)
    }
  }

  const handleAvatarFile = (file?: File) => {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setAvatarError('Choose a JPEG, PNG, or WebP image.')
      setAvatarFile(null)
      setAvatarPreview(null)
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setAvatarError('Avatar image must be 5 MB or smaller.')
      setAvatarFile(null)
      setAvatarPreview(null)
      return
    }
    setAvatarError('')
    setAvatarFile(file)
    setAvatarPreview(URL.createObjectURL(file))
  }

  const saveAvatar = async () => {
    if (!avatarFile || avatarSaving) return
    setAvatarSaving(true)
    setAvatarError('')
    try {
      await updateAvatar(avatarFile)
      setAvatarFile(null)
      setAvatarPreview(null)
      toast('Avatar updated')
      window.dispatchEvent(new Event(LEADERBOARD_UPDATED_EVENT))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Avatar could not be uploaded.'
      setAvatarError(message)
      setAvatarFile(null)
      setAvatarPreview(null)
      toast(message)
    } finally {
      setAvatarSaving(false)
    }
  }

  return (
    <section className="profile-page">
      <PageTitle title="Your profile" subtitle="Your progress, personal records, and racing rewards." />
      <div className="profile-hero card">
        <Avatar me image={avatarPreview ?? authProfile?.avatarUrl ?? undefined} size={128} />
        <div className="profile-main">
          <div className="profile-name-row">
            <div>
              {editingDisplayName ? (
                <form className="profile-displayname-edit" onSubmit={(event) => void saveDisplayName(event)}>
                  <label className="sr-only" htmlFor="profile-display-name">Name</label>
                  <input
                    id="profile-display-name"
                    autoComplete="name"
                    maxLength={40}
                    value={displayNameDraft}
                    onChange={(event) => { setDisplayNameDraft(event.target.value); setDisplayNameError('') }}
                    aria-invalid={Boolean(displayNameError || displayNameValidationError)}
                    aria-describedby={displayNameError || displayNameValidationError ? 'profile-display-name-error' : undefined}
                    disabled={displayNameSaving}
                  />
                  <button type="submit" className="icon-button" aria-label="Save name" disabled={displayNameSaving || Boolean(displayNameValidationError)}>
                    <Check size={16} />
                  </button>
                  <button type="button" className="icon-button" aria-label="Cancel name edit" disabled={displayNameSaving} onClick={() => { setEditingDisplayName(false); setDisplayNameError('') }}>
                    <X size={16} />
                  </button>
                  {(displayNameError || displayNameValidationError) && (
                    <span id="profile-display-name-error" className={`small ${displayNameError ? 'text-error' : 'muted'}`} role={displayNameError ? 'alert' : 'status'}>
                      {displayNameError || displayNameValidationError}
                    </span>
                  )}
                </form>
              ) : (
                <div className="profile-displayname-line">
                  <h2>{authProfile?.displayName || authProfile?.username || 'TypeRace player'}</h2>
                  {authProfile && <button type="button" className="icon-button profile-username-edit-button" onClick={startDisplayNameEdit} aria-label="Edit name" title="Edit name"><Pencil size={14} /></button>}
                </div>
              )}
              {editingUsername ? (
                <form className="profile-username-edit" onSubmit={(event) => void saveUsername(event)}>
                  <label className="sr-only" htmlFor="profile-username">Username</label>
                  <span aria-hidden="true">@</span>
                  <input
                    id="profile-username"
                    autoComplete="username"
                    maxLength={20}
                    value={usernameDraft}
                    onChange={(event) => { setUsernameDraft(event.target.value); setUsernameError('') }}
                    aria-invalid={Boolean(usernameError || usernameValidationError)}
                    aria-describedby={usernameError || usernameValidationError ? 'profile-username-error' : undefined}
                    disabled={usernameSaving}
                  />
                  <button type="submit" className="icon-button" aria-label="Save username" disabled={usernameSaving || Boolean(usernameValidationError)}>
                    <Check size={16} />
                  </button>
                  <button type="button" className="icon-button" aria-label="Cancel username edit" disabled={usernameSaving} onClick={() => { setEditingUsername(false); setUsernameError('') }}>
                    <X size={16} />
                  </button>
                  {(usernameError || usernameValidationError) && (
                    <span id="profile-username-error" className={`small ${usernameError ? 'text-error' : 'muted'}`} role={usernameError ? 'alert' : 'status'}>
                      {usernameError || usernameValidationError}
                    </span>
                  )}
                </form>
              ) : (
                <div className="profile-username-line">
                  <span className="muted mono">{profileLoading ? 'Loading account…' : authProfile?.username ? `@${authProfile.username}` : `#${profile.uid}`}</span>
                  {authProfile && <button type="button" className="icon-button profile-username-edit-button" onClick={startUsernameEdit} aria-label="Edit username" title="Edit username"><Pencil size={14} /></button>}
                </div>
              )}
            </div>
            <div className="button-row">
              <button type="button" className="button" onClick={() => uploadRef.current?.click()} disabled={avatarSaving}>
                <Camera size={15} /> {avatarFile ? 'Choose another' : 'Change avatar'}
              </button>
              {avatarFile && (
                <>
                  <button type="button" className="button button-primary" onClick={() => void saveAvatar()} disabled={avatarSaving}>
                    {avatarSaving ? 'Uploading…' : 'Save avatar'}
                  </button>
                  <button
                    type="button"
                    className="button"
                    onClick={() => { setAvatarFile(null); setAvatarPreview(null); setAvatarError('') }}
                    disabled={avatarSaving}
                  >Cancel</button>
                </>
              )}
            </div>
            <input
              ref={uploadRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              hidden
              onChange={(event) => {
                handleAvatarFile(event.target.files?.[0])
                event.currentTarget.value = ''
              }}
            />
          </div>
          {profileError && <p className="text-error small" role="status">{profileError}</p>}
          {avatarError && <p className="text-error small" role="alert">{avatarError}</p>}
          <div className="badge-row">
            <Tag>
              <span style={{ color: FRAMES[frame].color }}>{FRAMES[frame].name} frame</span>
            </Tag>
          </div>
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
        <div className="section-heading"><h2><Medal size={18} /> Frames</h2><span>Three qualifying games to unlock</span></div>
        <div className="frame-grid">
          {FRAMES.map((item, index) => {
            const completed = profile.bench[item.benchmark] ?? 0
            const frameId = getProfileFrameId(index)
            const unlocked = index === 0
              || completed >= 3
              || Boolean(frameId && unlockedFrameIds.includes(frameId))
            const selected = index === frame
            return (
              <button
                type="button"
                className={`card frame-card ${index === 0 ? 'frame-card-default' : ''} ${unlocked ? '' : 'locked'} ${selected ? 'frame-card-selected' : ''}`}
                key={item.name}
                style={{ '--frame-color': item.color } as React.CSSProperties}
                disabled={!unlocked || selectingFrame !== null}
                aria-pressed={selected}
                onClick={() => { if (!selected) void selectFrame(index) }}
              >
                <Avatar name={avatarName} frame={index} me={index === frame} image={authProfile?.avatarUrl ?? undefined} size={96} />
                <strong>{item.name}</strong>
                {index ? (
                  <>
                    <span className="muted small">{item.benchmark} WPM required</span>
                    <div className="frame-progress" aria-label={`${Math.min(3, completed)} of 3 qualifying games`}>
                      <div className="frame-progress-dots" aria-hidden="true">
                        {[0, 1, 2].map((step) => <span className={completed > step ? 'complete' : ''} key={step} />)}
                      </div>
                      <span className={unlocked ? 'frame-progress-unlocked' : 'muted small'}>
                        {unlocked ? (selected ? 'Selected' : 'Select frame') : `${Math.min(3, completed)} / 3 games`}
                      </span>
                    </div>
                  </>
                ) : <span className="frame-progress-unlocked">{selected ? 'Selected' : 'Select frame'}</span>}
              </button>
            )
          })}
        </div>
        {frameLoadError && <p className="text-error small" role="alert">{frameLoadError}</p>}
        <p className="muted small">Complete any three tests or races at or above a frame’s WPM requirement to unlock it.</p>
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
