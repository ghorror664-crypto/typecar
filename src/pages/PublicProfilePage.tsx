import { useEffect, useState } from 'react'
import { ArrowLeft, CalendarDays, LockKeyhole, RefreshCw, Trophy } from 'lucide-react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { FRAME_CATALOG, resolveFrameId } from '../components/frames/frameConfig'
import type { FrameId } from '../components/frames/types'
import { PageTitle } from '../components/PageTitle'
import { useAuth } from '../context/useAuth'
import {
  getPublicProfile,
} from '../services/leaderboardService'
import type { PublicProfile } from '../types/database'
import { getLevel } from '../utils/game'

interface LoadedPublicProfile {
  profile: PublicProfile
}

interface PublicProfileLoadResult {
  requestKey: string
  profile: LoadedPublicProfile | null
  errorMessage: string
}

const PROFILE_FRAMES: { id: FrameId | null; title: string; accentHex: string }[] = [
  { id: null, title: 'Default', accentHex: '#64748B' },
  ...FRAME_CATALOG.map(({ id, title, accentHex }) => ({ id, title, accentHex })),
]

export function PublicProfilePage() {
  const { user } = useAuth()
  const { userId = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const isOwnProfile = Boolean(user?.id && user.id.toLowerCase() === userId.toLowerCase())
  const [retryCount, setRetryCount] = useState(0)
  const requestKey = `${userId}:${retryCount}`
  const [loadResult, setLoadResult] = useState<PublicProfileLoadResult | null>(null)
  const isLoading = loadResult?.requestKey !== requestKey
  const profileData = isLoading ? null : loadResult?.profile ?? null
  const errorMessage = isLoading ? '' : loadResult?.errorMessage ?? ''

  useEffect(() => {
    if (isOwnProfile) return

    let active = true
    void getPublicProfile(userId)
      .then((profile) => {
        if (!active) return
        if (!profile) {
          setLoadResult({ requestKey, profile: null, errorMessage: '' })
          return
        }
        setLoadResult({
          requestKey,
          profile: { profile },
          errorMessage: '',
        })
      })
      .catch((error: unknown) => {
        if (!active) return
        console.error(`Could not load public profile ${userId}:`, error)
        setLoadResult({
          requestKey,
          profile: null,
          errorMessage: error instanceof Error ? error.message : 'Could not load this public profile.',
        })
      })

    return () => {
      active = false
    }
  }, [isOwnProfile, requestKey, userId])

  if (isOwnProfile) return <Navigate to="/profile" replace />

  const selectedFrame = resolveFrameId(profileData?.profile.selected_frame ?? null)
  const unlockedFrames = new Set(
    (profileData?.profile.unlocked_frames ?? [])
      .map(resolveFrameId)
      .filter((frame): frame is FrameId => frame !== null),
  )
  const unlockedFrameCount = PROFILE_FRAMES.filter((frame) =>
    frame.id === null || frame.id === selectedFrame || unlockedFrames.has(frame.id)).length
  const levelProgress = profileData ? getLevel(profileData.profile.xp) : null
  const accuracy = profileData
    ? profileData.profile.accuracy <= 1
      ? profileData.profile.accuracy * 100
      : profileData.profile.accuracy
    : 0
  const goBack = () => {
    if (location.key === 'default') navigate('/leaderboard')
    else navigate(-1)
  }

  return (
    <section className="public-profile-page">
      <button type="button" className="button public-profile-back" onClick={goBack}>
        <ArrowLeft size={16} /> Back
      </button>
      <PageTitle title="Player profile" subtitle="Public stats and unlocked avatar frames." />

      {isLoading && (
        <div className="card leaderboard-state" role="status" aria-live="polite">
          <RefreshCw size={18} className="leaderboard-spinner" />
          <span>Loading player profile…</span>
        </div>
      )}

      {!isLoading && errorMessage && (
        <div className="card leaderboard-state leaderboard-error" role="alert">
          <p>{errorMessage}</p>
          <button type="button" className="button" onClick={() => setRetryCount((count) => count + 1)}>
            <RefreshCw size={15} /> Try again
          </button>
        </div>
      )}

      {!isLoading && !errorMessage && !profileData && (
        <div className="card leaderboard-state leaderboard-empty" role="status">
          <Trophy size={22} />
          <p>This public profile or its leaderboard stats are not available.</p>
        </div>
      )}

      {!isLoading && profileData && levelProgress && (
        <>
          <article className="card public-profile-hero">
            <div className="public-profile-avatar-wrap">
              <Avatar
                name={profileData.profile.display_name || profileData.profile.username || 'Player'}
                image={profileData.profile.avatar_url ?? undefined}
                frame={selectedFrame ? FRAME_CATALOG.findIndex((frame) => frame.id === selectedFrame) + 1 : 0}
                size={188}
              />
              <span className="public-profile-level-chip">LV {profileData.profile.level}</span>
            </div>
            <div className="public-profile-identity">
              <span className="eyebrow">TYPERACE PLAYER</span>
              <h2>{profileData.profile.display_name || profileData.profile.username || 'Player'}</h2>
              <span className="public-profile-username">
                {profileData.profile.username ? `@${profileData.profile.username}` : 'Username unavailable'}
              </span>
              <span className="public-profile-best-result">
                Best result <strong>{profileData.profile.best_wpm} WPM</strong>
              </span>
              {profileData.profile.bio && <p className="public-profile-bio">{profileData.profile.bio}</p>}
              <div className="public-profile-badges">
                <span className="tag public-profile-frame-tag">
                  {selectedFrame ? `${FRAME_CATALOG.find((frame) => frame.id === selectedFrame)?.title} frame` : 'Default frame'}
                </span>
              </div>
              <div className="public-profile-xp">
                <div className="public-profile-xp-label">
                  <strong>Level {profileData.profile.level}</strong>
                  <span>{profileData.profile.xp.toLocaleString()} XP</span>
                </div>
                <div
                  className="progress-bar"
                  role="progressbar"
                  aria-label="Progress to next level"
                  aria-valuemin={0}
                  aria-valuemax={levelProgress.needed}
                  aria-valuenow={levelProgress.current}
                >
                  <span style={{ width: `${Math.min(100, (levelProgress.current / levelProgress.needed) * 100)}%` }} />
                </div>
                <small>{Math.max(0, levelProgress.needed - levelProgress.current).toLocaleString()} XP to next level</small>
              </div>
              <div className="public-profile-joined">
                <CalendarDays size={15} />
                <span>Joined <time dateTime={profileData.profile.created_at}>
                  {new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(new Date(profileData.profile.created_at))}
                </time></span>
              </div>
            </div>
          </article>

          <section className="public-profile-stats-section" aria-label="Player statistics">
            <h2>Performance</h2>
            <div className="public-profile-stats">
              {[
                { value: `#${profileData.profile.rank}`, label: 'Global rank' },
                { value: profileData.profile.rating.toLocaleString(), label: 'Rating' },
                { value: profileData.profile.best_wpm, label: 'Best WPM' },
                { value: profileData.profile.average_wpm, label: 'Average WPM' },
                { value: `${Math.round(accuracy)}%`, label: 'Accuracy' },
                { value: profileData.profile.wins, label: 'Wins' },
                { value: profileData.profile.losses, label: 'Losses' },
                { value: profileData.profile.races_count, label: 'Races' },
              ].map(({ value, label }) => (
                <article className="card public-profile-stat" key={label}>
                  <strong>{value}</strong>
                  <span>{label}</span>
                </article>
              ))}
            </div>
          </section>

          <section className="public-profile-frames-section" aria-label="Avatar frame collection">
            <div className="public-profile-section-heading">
              <div>
                <span className="eyebrow">COLLECTION</span>
                <h2>Avatar frames</h2>
              </div>
              <span>{unlockedFrameCount} / {PROFILE_FRAMES.length} unlocked</span>
            </div>
            <div className="public-profile-frame-grid">
              {PROFILE_FRAMES.map((frame) => {
                const isSelected = frame.id === selectedFrame
                const isUnlocked = frame.id === null || isSelected || unlockedFrames.has(frame.id)
                return (
                  <article
                    className={`public-profile-frame ${isUnlocked ? 'unlocked' : 'locked'} ${isSelected ? 'selected' : ''}`}
                    key={frame.id ?? 'default'}
                    style={{ '--frame-color': frame.accentHex } as React.CSSProperties}
                  >
                    <Avatar
                      name={profileData.profile.display_name || profileData.profile.username || 'Player'}
                      image={profileData.profile.avatar_url ?? undefined}
                      frame={frame.id
                        ? FRAME_CATALOG.findIndex((catalogFrame) => catalogFrame.id === frame.id) + 1
                        : 0}
                      size={100}
                    />
                    <strong>{frame.title}</strong>
                    <span>{isSelected ? 'Currently equipped' : isUnlocked ? 'Unlocked' : 'Locked'}</span>
                    {!isUnlocked && <LockKeyhole size={15} aria-label="Locked" />}
                  </article>
                )
              })}
            </div>
          </section>
        </>
      )}
    </section>
  )
}
