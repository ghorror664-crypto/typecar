import { useMemo, useState } from 'react'
import { Award, Crown, Trophy } from 'lucide-react'
import { Avatar } from '../components/Avatar'
import { PageTitle } from '../components/PageTitle'
import { RankBadge } from '../components/Badge'
import { useApp } from '../context/useApp'
import { useAuth } from '../context/useAuth'

type BoardTab = 'Global' | 'Friends' | 'Season'
type Category = 'Rating' | 'Best WPM' | 'Wins' | 'XP'

export function LeaderboardPage() {
  const { profile } = useApp()
  const { isGuest } = useAuth()
  const [tab, setTab] = useState<BoardTab>('Global')
  const [category, setCategory] = useState<Category>('Rating')
  const ownValue = {
    Rating: profile.rating,
    'Best WPM': profile.best,
    Wins: profile.wins,
    XP: profile.xp,
  }[category]
  const seasonValue = tab === 'Season' ? Math.round(ownValue * 0.4) : ownValue
  const localRows = useMemo(
    () => [{ name: 'You', value: seasonValue, me: true, rating: profile.rating }],
    [profile.rating, seasonValue],
  )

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

  return (
    <section>
      <PageTitle title="Leaderboard" subtitle="Compare your best runs and track your rank." />
      <div className="board-toolbar">
        <div className="segmented-control" aria-label="Leaderboard period">
          {(['Global', 'Friends', 'Season'] as BoardTab[]).map((value) => (
            <button type="button" className={tab === value ? 'active' : ''} key={value} onClick={() => setTab(value)}>
              {value}
            </button>
          ))}
        </div>
        <div className="category-control" aria-label="Sort leaderboard">
          {(['Rating', 'Best WPM', 'Wins', 'XP'] as Category[]).map((value) => (
            <button type="button" className={category === value ? 'active' : ''} key={value} onClick={() => setCategory(value)}>
              {value}
            </button>
          ))}
        </div>
      </div>
      <div className="leaderboard-callout">
        <Award size={17} />
        <span>
          {tab === 'Friends' && profile.fr.length === 0
            ? 'Add local practice friends to build your friends board. Their online stats need a server.'
            : 'Global rankings need a backend. Your local stats are saved on this device for now.'}
        </span>
      </div>
      <div className="leaderboard-podium">
        {localRows.map((row) => (
          <div className="podium-card podium-first" key={row.name}>
            <div className="podium-crown"><Crown size={18} /></div>
            <Avatar me size={64} />
            <strong>You</strong>
            <span className="podium-score">{seasonValue.toLocaleString()}</span>
            <span className="muted small">Local profile</span>
          </div>
        ))}
        <div className="podium-empty">
          <Trophy size={22} />
          <span>More racers appear when online rankings are connected.</span>
        </div>
      </div>
      <div className="card leaderboard-list">
        {localRows.map((row, index) => (
          <div className="player-row player-row-me" key={row.name}>
            <span className="rank-number">{index + 1}</span>
            <Avatar me size={38} />
            <div className="player-row-main">
              <strong>You <RankBadge rating={row.rating} /></strong>
              <span>{profile.best} WPM · {profile.wins} wins</span>
            </div>
            <strong className="leaderboard-score">{row.value.toLocaleString()}</strong>
          </div>
        ))}
      </div>
    </section>
  )
}
