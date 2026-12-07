import { useEffect, useState } from 'react'
import { Award, Crown, RefreshCw, Trophy } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { getFrameCatalogIndex } from '../components/frames/frameConfig'
import { PageTitle } from '../components/PageTitle'
import { RankBadge } from '../components/Badge'
import { useAuth } from '../context/useAuth'
import {
  getLeaderboard,
  getPublicProfileRecord,
  LEADERBOARD_UPDATED_EVENT,
  type LeaderboardScope,
} from '../services/leaderboardService'
import type { LeaderboardEntry } from '../types/database'
import { FRAMES } from '../types/game'

type BoardTab = 'Global' | 'Friends'
type LoadState = 'loading' | 'loaded' | 'error'

const PAGE_SIZE = 20

interface LeaderboardData {
  requestKey: string
  entries: LeaderboardEntry[]
  selectedFrames: Record<string, string | null>
  hasMore: boolean
  errorMessage: string
  loadState: Exclude<LoadState, 'loading'>
}

function formatWinRate(rate: number): string {
  const percentage = rate < 1 ? rate * 100 : rate
  return `${Math.round(percentage)}%`
}

export function LeaderboardPage() {
  const { isGuest, user } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState<BoardTab>('Global')
  const [offset, setOffset] = useState(0)
  const [retryCount, setRetryCount] = useState(0)
  const [refreshCount, setRefreshCount] = useState(0)
  const scope: LeaderboardScope = tab === 'Friends' ? 'friends' : 'global'
  const requestKey = `${scope}:${offset}:${retryCount}:${refreshCount}`
  const [data, setData] = useState<LeaderboardData | null>(null)
  const isLoading = data?.requestKey !== requestKey
  const loadState: LoadState = isLoading ? 'loading' : data?.loadState ?? 'loading'
  const entries = isLoading ? [] : data?.entries ?? []
  const selectedFrames = isLoading ? {} : data?.selectedFrames ?? {}
  const hasMore = !isLoading && Boolean(data?.hasMore)

  useEffect(() => {
    const refresh = () => setRefreshCount((count) => count + 1)
    window.addEventListener(LEADERBOARD_UPDATED_EVENT, refresh)
    return () => window.removeEventListener(LEADERBOARD_UPDATED_EVENT, refresh)
  }, [])

  useEffect(() => {
    if (isGuest) return

    let active = true
    void getLeaderboard(scope, PAGE_SIZE + 1, offset)
      .then(async (result) => {
        if (!active) return
        const pageEntries = result.slice(0, PAGE_SIZE)
        const profileRecords = await Promise.all(
          pageEntries.map((entry) => getPublicProfileRecord(entry.player_id)),
        )
        const selectedFrames: Record<string, string | null> = {}
        profileRecords.forEach((profile) => {
          if (profile) selectedFrames[profile.id.toLowerCase()] = profile.selected_frame
        })
        if (!active) return
        setData({
          requestKey,
          entries: pageEntries,
          selectedFrames,
          hasMore: result.length > PAGE_SIZE,
          errorMessage: '',
          loadState: 'loaded',
        })
      })
      .catch((error: unknown) => {
        if (!active) return
        setData({
          requestKey,
          entries: [],
          selectedFrames: {},
          hasMore: false,
          errorMessage: error instanceof Error ? error.message : 'Could not load the leaderboard.',
          loadState: 'error',
        })
      })

    return () => {
      active = false
    }
  }, [isGuest, offset, refreshCount, requestKey, retryCount, scope])

  if (isGuest) {
    return (
      <section>
        <PageTitle title="Leaderboard" subtitle="Global rankings are available with a full account." />
        <div className="card guest-feature-notice" title="Create an account to unlock this">
          <p>Create an account to unlock this</p>
        </div>
      </section>
    )
  }

  const topEntries = offset === 0 ? entries.slice(0, 3) : []

  return (
    <section>
      <PageTitle title="Leaderboard" subtitle="Live rankings from TypeRace players." />
      <div className="board-toolbar">
        <div className="segmented-control" aria-label="Leaderboard scope">
          {(['Global', 'Friends'] as BoardTab[]).map((value) => (
            <button
              type="button"
              className={tab === value ? 'active' : ''}
              aria-pressed={tab === value}
              key={value}
              onClick={() => {
                setTab(value)
                setOffset(0)
              }}
            >
              {value}
            </button>
          ))}
          <button type="button" disabled title="Season rankings are coming soon">
            Season · soon
          </button>
        </div>
      </div>

      <div className="leaderboard-callout">
        <Award size={17} />
        <span>
          {tab === 'Friends'
            ? 'Friends rankings include your accepted TypeRace friends.'
            : 'Rankings and player statistics are loaded from Supabase.'}
        </span>
      </div>

      {loadState === 'loading' && (
        <div className="card leaderboard-state" role="status" aria-live="polite">
          <RefreshCw size={18} className="leaderboard-spinner" />
          <span>Loading leaderboard…</span>
        </div>
      )}

      {loadState === 'error' && (
        <div className="card leaderboard-state leaderboard-error" role="alert">
          <p>{data?.errorMessage}</p>
          <button type="button" className="button" onClick={() => setRetryCount((count) => count + 1)}>
            <RefreshCw size={15} /> Try again
          </button>
        </div>
      )}

      {loadState === 'loaded' && entries.length === 0 && (
        <div className="card leaderboard-state leaderboard-empty">
          <Trophy size={22} />
          <p>No players are listed on this leaderboard yet.</p>
        </div>
      )}

      {loadState === 'loaded' && entries.length > 0 && (
        <>
          <div className="leaderboard-podium">
            {topEntries.map((entry, index) => (
              <button
                type="button"
                className={`podium-card podium-place-${index + 1}`}
                key={entry.player_id}
                onClick={() => navigate(entry.player_id === user?.id ? '/profile' : `/profile/${entry.player_id}`)}
                aria-label={`View ${entry.display_name}'s profile`}
              >
                <span className="podium-place-badge">
                  {index === 0 ? <Crown size={17} /> : index === 1 ? <Award size={17} /> : <Trophy size={17} />}
                  <span>#{entry.rank}</span>
                </span>
                <Avatar
                  name={entry.username || entry.display_name}
                  image={entry.avatar_url ?? undefined}
                  frame={getFrameCatalogIndex(selectedFrames[entry.player_id.toLowerCase()])}
                  size={80}
                />
                <strong>{entry.display_name}</strong>
                <span className="muted small">{entry.username ? `@${entry.username}` : 'Username unavailable'}</span>
                <span className="podium-score">#{entry.rank} · {entry.rating.toLocaleString()}</span>
              </button>
            ))}
          </div>

          <div className="card leaderboard-list">
            {entries.map((entry) => {
              const isCurrentUser = entry.player_id === user?.id
              const playerName = entry.username || entry.display_name
              const frameIndex = getFrameCatalogIndex(selectedFrames[entry.player_id.toLowerCase()])
              return (
                <div
                  className={`player-row ${isCurrentUser ? 'player-row-me' : ''} ${entry.rank <= 3 ? `leaderboard-rank-${entry.rank}` : ''}`}
                  key={entry.player_id}
                >
                  <span className="rank-number">#{entry.rank}</span>
                  <button
                    type="button"
                    className="leaderboard-player-button"
                    onClick={() => navigate(entry.player_id === user?.id ? '/profile' : `/profile/${entry.player_id}`)}
                    aria-label={`View ${entry.display_name}'s profile`}
                  >
                    <Avatar
                      name={playerName}
                      image={entry.avatar_url ?? undefined}
                      frame={frameIndex}
                      size={60}
                    />
                    <span className="player-row-main">
                      <strong>
                        {entry.display_name}
                        {isCurrentUser && <span className="tag tag-positive">You</span>}
                        <RankBadge rating={entry.rating} />
                        <span className="leaderboard-frame-label" style={{ color: FRAMES[frameIndex].color }}>
                          {FRAMES[frameIndex].name} frame
                        </span>
                      </strong>
                      <span className="leaderboard-details">
                        {entry.username ? `@${entry.username} · ` : ''}Lv {entry.level} · {entry.xp.toLocaleString()} XP
                        · Best {entry.best_wpm} WPM
                        · Avg {entry.average_wpm} WPM · {entry.wins} wins
                        · {formatWinRate(entry.win_rate)} win rate
                      </span>
                    </span>
                  </button>
                  <strong className="leaderboard-score">{entry.rating.toLocaleString()}</strong>
                </div>
              )
            })}
          </div>

          <nav className="leaderboard-pagination" aria-label="Leaderboard pages">
            <span>
              Showing {offset + 1}–{offset + entries.length}
            </span>
            <div className="button-row">
              <button
                type="button"
                className="button"
                disabled={offset === 0}
                onClick={() => setOffset((current) => Math.max(0, current - PAGE_SIZE))}
              >
                Previous
              </button>
              <button
                type="button"
                className="button"
                disabled={!hasMore}
                onClick={() => setOffset((current) => current + PAGE_SIZE)}
              >
                Next
              </button>
            </div>
          </nav>
        </>
      )}
    </section>
  )
}
