import { getRank } from '../utils/game'

export function RankBadge({ rating }: { rating: number }) {
  const rank = getRank(rating)
  return (
    <span className="tag" style={{ color: rank.color, borderColor: rank.color }}>
      {rank.name}
    </span>
  )
}

export function Tag({ children, positive = false }: { children: React.ReactNode; positive?: boolean }) {
  return <span className={`tag ${positive ? 'tag-positive' : ''}`}>{children}</span>
}
