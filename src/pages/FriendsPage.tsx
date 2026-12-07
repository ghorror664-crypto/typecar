import { useEffect, useMemo, useState } from 'react'
import { Search, UserCheck, UserMinus, UserPlus, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { PageTitle } from '../components/PageTitle'
import { useAuth } from '../context/useAuth'
import {
  getFriendNetwork,
  removePlayerFriend,
  respondToFriendRequest,
  searchPlayers,
  sendPlayerFriendRequest,
} from '../services/friendsService'
import { LEADERBOARD_UPDATED_EVENT } from '../services/leaderboardService'
import type { FriendNetworkEntry, PlayerSearchResult } from '../services/friendsService'

export function FriendsPage() {
  const { isGuest } = useAuth()
  const [query, setQuery] = useState('')
  const [network, setNetwork] = useState<FriendNetworkEntry[]>([])
  const [searchState, setSearchState] = useState<{
    username: string
    results: PlayerSearchResult[]
    loading: boolean
    message: string
  }>({ username: '', results: [], loading: false, message: '' })
  const [networkLoading, setNetworkLoading] = useState(true)
  const [pendingAction, setPendingAction] = useState('')
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const loadNetwork = async () => {
    const entries = await getFriendNetwork()
    setNetwork(entries)
    return entries
  }

  useEffect(() => {
    if (isGuest) return

    let active = true
    const refreshNetwork = () => {
      void getFriendNetwork().then((entries) => {
        if (active) setNetwork(entries)
      }).catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Could not load your friends.')
      }).finally(() => {
        if (active) setNetworkLoading(false)
      })
    }
    refreshNetwork()
    window.addEventListener(LEADERBOARD_UPDATED_EVENT, refreshNetwork)
    return () => {
      active = false
      window.removeEventListener(LEADERBOARD_UPDATED_EVENT, refreshNetwork)
    }
  }, [isGuest])

  useEffect(() => {
    const username = query.trim().replace(/^@+/, '').toLowerCase()
    if (username.length < 3) return

    let active = true
    const timer = window.setTimeout(() => {
      setSearchState({ username, results: [], loading: true, message: '' })
      void searchPlayers(username).then((players) => {
        if (!active) return
        setSearchState({
          username,
          results: players,
          loading: false,
          message: players.length ? '' : 'No users found. Search by their exact username or prefix.',
        })
      }).catch((reason: unknown) => {
        if (!active) return
        setSearchState({
          username,
          results: [],
          loading: false,
          message: reason instanceof Error ? reason.message : 'Player search failed.',
        })
      })
    }, 300)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [query])

  const incoming = useMemo(() => network.filter((entry) => entry.relation === 'incoming'), [network])
  const outgoing = useMemo(() => network.filter((entry) => entry.relation === 'outgoing'), [network])
  const friends = useMemo(() => network.filter((entry) => entry.relation === 'friend'), [network])
  const normalizedQuery = query.trim().replace(/^@+/, '').toLowerCase()
  const currentSearch = searchState.username === normalizedQuery ? searchState : null

  const act = async (
    key: string,
    operation: () => Promise<string | void>,
    successMessage: string | ((entries: FriendNetworkEntry[]) => string),
  ) => {
    setPendingAction(key)
    setError('')
    setFeedback('')
    try {
      const actionMessage = await operation()
      const entries = await loadNetwork()
      setError('')
      setFeedback(actionMessage || (typeof successMessage === 'function' ? successMessage(entries) : successMessage))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The friend action failed.')
    } finally {
      setPendingAction('')
    }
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
      <PageTitle title="Friends" subtitle="Find players by username and add them to your friends." />
      <div className="friend-search">
        <Search size={17} />
        <span className="friend-search-at" aria-hidden="true">@</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by username"
          aria-label="Search users by username"
          autoComplete="off"
        />
        <span className="search-mode">SUPABASE</span>
      </div>
      {query.trim() && (
        <div className="card friend-search-results" aria-live="polite">
          {normalizedQuery.length < 3
            ? <p className="muted small">Enter at least 3 username characters.</p>
            : currentSearch?.loading || !currentSearch
              ? <p className="muted small">Searching usernames…</p>
              : null}
          {currentSearch?.message && <p className="muted small">{currentSearch.message}</p>}
          {!currentSearch?.loading && currentSearch?.results.map((player) => {
            const relation = network.find((entry) => entry.id === player.id)
            const actionKey = relation?.requestId ?? player.id
            const requestId = relation?.requestId
            return (
              <div className="player-row" key={player.id}>
              <Link className="friend-profile-link" to={`/profile/${player.id}`} aria-label={`View ${player.displayName || player.username}'s profile`}>
                <Avatar name={player.displayName || player.username} image={player.avatarUrl ?? undefined} frame={player.frame} size={44} />
                <span className="player-row-main">
                  <strong>{player.displayName || player.username}</strong>
                  <span>@{player.username}</span>
                </span>
              </Link>
                {relation?.relation === 'friend' ? (
                  <button type="button" className="button button-small" disabled><UserCheck size={14} /> Friends</button>
                ) : relation?.relation === 'outgoing' ? (
                  <button type="button" className="button button-small" disabled><UserCheck size={14} /> Pending</button>
                ) : relation?.relation === 'incoming' ? (
                  <button
                    type="button"
                    className="button button-primary button-small"
                    disabled={networkLoading || pendingAction === actionKey || !requestId}
                    onClick={() => requestId && void act(
                      actionKey,
                      () => respondToFriendRequest(requestId, true),
                      `You are now friends with @${player.username}.`,
                    )}
                  ><UserCheck size={14} /> Accept</button>
                ) : (
                  <button
                    type="button"
                    className="button button-small"
                    disabled={networkLoading || pendingAction === player.id}
                    onClick={() => void act(
                      player.id,
                      async () => {
                        const outcome = await sendPlayerFriendRequest(player.id)
                        if (outcome.type === 'accepted') return `You are now friends with @${player.username}.`
                        if (outcome.type === 'already_friends') return `You are already friends with @${player.username}.`
                        if (outcome.type === 'updated') return undefined
                        return `Friend request sent to @${player.username}.`
                      },
                      (entries) => {
                        const updatedRelation = entries.find((entry) => entry.id === player.id)?.relation
                        if (updatedRelation === 'friend') return `You are now friends with @${player.username}.`
                        if (updatedRelation === 'outgoing') return `Friend request sent to @${player.username}.`
                        if (updatedRelation === 'incoming') return `@${player.username} has already sent you a request.`
                        throw new Error('Supabase completed the friend request, but the updated relationship was not returned.')
                      },
                    )}
                  >
                    <UserPlus size={14} /> Add friend
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
      {error && <p className="text-error small" role="alert">{error}</p>}
      {feedback && <p className="muted small" role="status">{feedback}</p>}

      <section className="friends-section">
        <div className="section-heading"><h2><UserCheck size={18} /> Requests</h2><span>{incoming.length}</span></div>
        <div className="card">
          {networkLoading ? <p className="empty-note">Loading friend requests…</p> : incoming.length ? incoming.map((entry) => (
            <div className="player-row" key={entry.requestId}>
              <Link className="friend-profile-link" to={`/profile/${entry.id}`} aria-label={`View ${entry.displayName || entry.username}'s profile`}>
                <Avatar name={entry.displayName || entry.username} image={entry.avatarUrl ?? undefined} frame={entry.frame} size={44} />
                <span className="player-row-main"><strong>{entry.displayName || entry.username}</strong><span>@{entry.username}</span></span>
              </Link>
              <button
                type="button"
                className="button button-primary button-small"
                disabled={pendingAction === entry.requestId}
                onClick={() => entry.requestId && void act(entry.requestId, () => respondToFriendRequest(entry.requestId!, true), 'Friend request accepted.')}
              >Accept</button>
              <button
                type="button"
                className="button button-small"
                disabled={pendingAction === entry.requestId}
                onClick={() => entry.requestId && void act(entry.requestId, () => respondToFriendRequest(entry.requestId!, false), 'Friend request declined.')}
              >Decline</button>
            </div>
          )) : <p className="empty-note">No pending requests.</p>}
        </div>
      </section>

      <section className="friends-section">
        <div className="section-heading"><h2><UserPlus size={18} /> Sent requests</h2><span>{outgoing.length}</span></div>
        <div className="card">
          {outgoing.length ? outgoing.map((entry) => (
            <div className="player-row" key={entry.requestId}>
              <Link className="friend-profile-link" to={`/profile/${entry.id}`} aria-label={`View ${entry.displayName || entry.username}'s profile`}>
                <Avatar name={entry.displayName || entry.username} image={entry.avatarUrl ?? undefined} frame={entry.frame} size={44} />
                <span className="player-row-main"><strong>{entry.displayName || entry.username}</strong><span>@{entry.username} · Request sent</span></span>
              </Link>
            </div>
          )) : <p className="empty-note">No sent requests.</p>}
        </div>
      </section>

      <section className="friends-section">
        <div className="section-heading"><h2><UsersRound size={18} /> Your friends</h2><span>{friends.length}</span></div>
        <div className="card">
          {friends.length ? friends.map((entry) => (
            <div className="player-row" key={entry.id}>
              <Link className="friend-profile-link" to={`/profile/${entry.id}`} aria-label={`View ${entry.displayName || entry.username}'s profile`}>
                <Avatar name={entry.displayName || entry.username} image={entry.avatarUrl ?? undefined} frame={entry.frame} size={48} />
                <span className="player-row-main">
                  <strong>{entry.displayName || entry.username}</strong>
                  <span>@{entry.username}</span>
                </span>
              </Link>
              <button
                type="button"
                className="icon-button danger-icon"
                disabled={pendingAction === entry.id}
                onClick={() => void act(entry.id, () => removePlayerFriend(entry.id), 'Friend removed.')}
                aria-label={`Remove @${entry.username}`}
              ><UserMinus size={16} /></button>
            </div>
          )) : <p className="empty-note">No friends yet. Search for someone by @username above.</p>}
        </div>
      </section>
    </section>
  )
}
