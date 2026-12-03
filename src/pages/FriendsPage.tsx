import { useMemo, useState } from 'react'
import { Search, UserCheck, UserMinus, UserPlus, UsersRound } from 'lucide-react'
import { Avatar } from '../components/Avatar'
import { PageTitle } from '../components/PageTitle'
import { useApp } from '../context/useApp'
import { useAuth } from '../context/useAuth'

const LOCAL_USERS = [
  'Avery Parker',
  'Jordan Lee',
  'Morgan Reed',
  'Sam Rivera',
  'Taylor Brooks',
  'Casey Nguyen',
  'Riley Chen',
  'Jamie Patel',
]
const STATUS: Record<string, string> = {
  online: 'Online',
  playing: 'In a match',
  offline: 'Offline',
}

export function FriendsPage() {
  const { profile, setProfile, toast } = useApp()
  const { isGuest } = useAuth()
  const [query, setQuery] = useState('')
  const searchResults = useMemo(() => {
    const text = query.trim().toLowerCase()
    if (!text) return []
    return LOCAL_USERS.filter(
      (name) =>
        name.toLowerCase().includes(text) &&
        !profile.fr.some((friend) => friend.n === name) &&
        !profile.pend.includes(name),
    )
  }, [profile.fr, profile.pend, query])

  const sendRequest = (name: string) => {
    setProfile((current) => ({ ...current, pend: [...current.pend, name] }))
    toast(`Friend request sent to ${name}`)
  }

  const acceptRequest = (name: string) => {
    setProfile((current) => ({
      ...current,
      rq: current.rq.filter((request) => request !== name),
      fr: [...current.fr, { n: name, s: 'online' }],
    }))
    toast(`${name} added to your friends`)
  }

  const removeFriend = (name: string) => {
    setProfile((current) => ({ ...current, fr: current.fr.filter((friend) => friend.n !== name) }))
    toast(`${name} removed`)
  }

  const inviteFriend = (name: string) => {
    toast(`Invite ready for ${name} · create a local room to race`)
  }

  if (isGuest) {
    return (
      <section>
        <PageTitle title="Friends" subtitle="Friend requests are available with a full account." />
        <div className="card guest-feature-notice" title="Create an account to unlock this">
          <p>Create an account to unlock this</p>
        </div>
      </section>
    )
  }

  return (
    <section>
      <PageTitle title="Friends" subtitle="Build your grid and invite friends to practice races." />
      <div className="friend-search">
        <Search size={17} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search local practice users"
          aria-label="Search users"
        />
        <span className="search-mode">LOCAL</span>
      </div>
      {query.trim() && (
        <div className="card friend-search-results">
          {searchResults.length ? searchResults.map((name) => (
            <div className="player-row" key={name}>
              <Avatar name={name} size={36} />
              <div className="player-row-main"><strong>{name}</strong><span>Local practice profile</span></div>
              <button type="button" className="button button-small" onClick={() => sendRequest(name)}>
                <UserPlus size={14} /> Add friend
              </button>
            </div>
          )) : <p className="muted small">No local profiles found. Online user search needs a backend.</p>}
        </div>
      )}

      <section className="friends-section">
        <div className="section-heading"><h2><UserCheck size={18} /> Requests</h2><span>{profile.rq.length}</span></div>
        <div className="card">
          {profile.rq.length ? profile.rq.map((name) => (
            <div className="player-row" key={name}>
              <Avatar name={name} size={38} />
              <div className="player-row-main"><strong>{name}</strong><span>Wants to join your grid</span></div>
              <button type="button" className="button button-primary button-small" onClick={() => acceptRequest(name)}>Accept</button>
              <button type="button" className="button button-small" onClick={() => setProfile((current) => ({ ...current, rq: current.rq.filter((request) => request !== name) }))}>Decline</button>
            </div>
          )) : <p className="empty-note">No pending requests.</p>}
        </div>
      </section>

      <section className="friends-section">
        <div className="section-heading">
          <h2><UsersRound size={18} /> Your friends</h2>
          <span>{profile.fr.length}</span>
        </div>
        <div className="card">
          {profile.fr.length ? profile.fr.map((friend) => (
            <div className="player-row" key={friend.n}>
              <Avatar name={friend.n} size={40} frame={1} />
              <div className="player-row-main">
                <strong>{friend.n}</strong>
                <span className={`friend-status status-${friend.s}`}><i />{STATUS[friend.s]}</span>
              </div>
              <button type="button" className="button button-small" disabled={friend.s === 'offline'} onClick={() => inviteFriend(friend.n)}>Invite</button>
              <button type="button" className="icon-button danger-icon" onClick={() => removeFriend(friend.n)} aria-label={`Remove ${friend.n}`}>
                <UserMinus size={16} />
              </button>
            </div>
          )) : <p className="empty-note">No friends yet. Search local practice users above.</p>}
        </div>
        <p className="muted small friends-footnote">These are local demo profiles. Real presence, friend requests, and invitations need an online service.</p>
      </section>
    </section>
  )
}
