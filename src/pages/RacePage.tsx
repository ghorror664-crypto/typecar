import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Check,
  Clipboard,
  Flag,
  LogOut,
  RotateCcw,
  Share2,
  Trophy,
  UserPlus,
} from 'lucide-react'
import { Avatar } from '../components/Avatar'
import { PageTitle } from '../components/PageTitle'
import { Tag } from '../components/Badge'
import { TypingText } from '../components/TypingText'
import { useApp } from '../context/useApp'
import { useAuth } from '../context/useAuth'
import { generateText } from '../data/words'
import { useTypingEngine } from '../hooks/useTypingEngine'
import type { TypingSnapshot } from '../hooks/useTypingEngine'
import { recordMatch } from '../services/storage'
import type {
  Difficulty,
  Language,
  RacePlayer,
  RaceResult,
  RaceSettings,
} from '../types/game'
import { BOT_NAMES } from '../types/game'
import { createId, formatTime, getFrameIndex, newRoomCode } from '../utils/game'

type Phase = 'lobby' | 'countdown' | 'racing' | 'results'
const RaceTrack = lazy(() =>
  import('../components/RaceTrack').then((module) => ({ default: module.RaceTrack })),
)

const DEFAULT_SETTINGS: RaceSettings = {
  limit: 4,
  len: 25,
  lang: 'en',
  diff: 'normal',
  ranked: false,
}

function makePlayer(
  name: string,
  frame = 0,
  bot = false,
  me = false,
): RacePlayer {
  return {
    id: createId(),
    n: name,
    me,
    bot,
    ready: me ? false : true,
    frame,
    progress: 0,
    wpm: 0,
    accuracy: 100,
    errors: 0,
    finishTime: null,
    targetWpm: me ? 0 : 35 + Math.random() * 50,
  }
}

function makeRoster(limit: number, profileFrame: number): RacePlayer[] {
  return [
    makePlayer('You', profileFrame, false, true),
    ...BOT_NAMES.slice(0, limit - 1).map((name, index) =>
      makePlayer(name, (index % 3) + 1, true),
    ),
  ]
}

export function RacePage() {
  const { profile, setProfile, toast } = useApp()
  const { isGuest } = useAuth()
  const [searchParams] = useSearchParams()
  const queryCode = searchParams.get('room')?.trim().toUpperCase() ?? ''
  const initialRoomCode = /^[A-Z0-9]{5}$/.test(queryCode) ? queryCode : ''
  const [phase, setPhase] = useState<Phase>('lobby')
  const [roomCode, setRoomCode] = useState(initialRoomCode)
  const [joinCode, setJoinCode] = useState(initialRoomCode)
  const [settings, setSettings] = useState<RaceSettings>(DEFAULT_SETTINGS)
  const [players, setPlayers] = useState<RacePlayer[]>(() =>
    initialRoomCode ? makeRoster(DEFAULT_SETTINGS.limit, getFrameIndex(profile)) : [],
  )
  const [countdown, setCountdown] = useState(3)
  const [result, setResult] = useState<RaceResult | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const startTimeRef = useRef<number | null>(null)
  const finishRef = useRef(false)
  const [text, setText] = useState(() =>
    generateText(DEFAULT_SETTINGS.len, DEFAULT_SETTINGS.lang, DEFAULT_SETTINGS.diff),
  )

  useEffect(() => {
    if (phase !== 'lobby' || !players.length) return
    const timer = window.setTimeout(() => {
      setPlayers((current) => current.map((player) => (player.bot ? { ...player, ready: true } : player)))
    }, 850)
    return () => window.clearTimeout(timer)
  }, [phase, players.length, roomCode])

  useEffect(() => {
    if (phase !== 'countdown') return
    let remaining = 3
    const timer = window.setInterval(() => {
      remaining -= 1
      if (remaining === 0) {
        setCountdown(0)
      } else if (remaining < 0) {
        window.clearInterval(timer)
        startTimeRef.current = Date.now()
        setPhase('racing')
      } else {
        setCountdown(remaining)
      }
    }, 800)
    return () => window.clearInterval(timer)
  }, [phase])

  const finishRace = useCallback(
    (snapshot: TypingSnapshot) => {
      if (finishRef.current) return
      finishRef.current = true
      const raceElapsed = Math.max(0.1, (Date.now() - (startTimeRef.current ?? Date.now())) / 1000)
      const playerSnapshot = players.map((player) =>
        player.me
          ? {
              ...player,
              progress: snapshot.correctCharacters / text.length,
              wpm: snapshot.wpm,
              accuracy: snapshot.accuracy,
              errors: snapshot.keystrokes - snapshot.correctKeystrokes,
              finishTime: snapshot.correctCharacters >= text.length ? raceElapsed : null,
            }
          : player,
      )
      const sorted = [...playerSnapshot].sort((a, b) => {
        if (a.finishTime !== null && b.finishTime !== null) return a.finishTime - b.finishTime
        if (a.finishTime !== null) return -1
        if (b.finishTime !== null) return 1
        return b.progress - a.progress
      })
      const place = sorted.findIndex((player) => player.me)
      const winner = place === 0
      const xp = Math.max(10, 20 + (sorted.length - place) * 10 + (winner ? 30 : 0))
      const ratingChange = settings.ranked
        ? [24, 8, -8, -16, -22, -28][place] ?? -28
        : 0
      const finalPlayers = sorted.map((player) => ({ ...player }))
      const finalResult: RaceResult = {
        players: finalPlayers,
        winner,
        place,
        xp,
        ratingChange,
        elapsed: raceElapsed,
        settings,
      }

      setProfile((current) => {
        let next = {
          ...current,
          races: current.races + 1,
          xp: current.xp + xp,
          rating: Math.max(0, current.rating + ratingChange),
          best: Math.max(current.best, snapshot.wpm),
          wins: current.wins + (winner ? 1 : 0),
          streak: winner ? current.streak + 1 : 0,
          maxStreak: winner ? Math.max(current.maxStreak, current.streak + 1) : current.maxStreak,
          perfect: current.perfect || snapshot.accuracy === 100,
        }
        const beaten = { ...next.beat }
        sorted.slice(place + 1).forEach((player) => {
          if (!player.me && !player.bot) beaten[player.n] = (beaten[player.n] ?? 0) + 1
        })
        next = { ...next, beat: beaten }
        return recordMatch(next, {
          k: `Race · ${settings.ranked ? 'ranked' : 'casual'}`,
          opp: sorted.filter((player) => !player.me).map((player) => player.n).join(', '),
          res: ['1st', '2nd', '3rd', '4th', '5th', '6th'][place] ?? `${place + 1}th`,
          wpm: snapshot.wpm,
          acc: snapshot.accuracy,
          dr: ratingChange,
          xp,
        })
      })
      setResult(finalResult)
      setPlayers(finalPlayers)
      setPhase('results')
    },
    [players, setProfile, settings, text.length],
  )

  const engine = useTypingEngine(text, {
    enabled: phase === 'racing',
    strict: true,
    sound: profile.sound,
    onComplete: finishRace,
    onChange: (snapshot) => {
      setPlayers((current) =>
        current.map((player) =>
          player.me
            ? {
                ...player,
                progress: snapshot.correctCharacters / text.length,
                wpm: snapshot.wpm,
                accuracy: snapshot.accuracy,
                errors: snapshot.keystrokes - snapshot.correctKeystrokes,
              }
            : player,
        ),
      )
    },
  })
  const engineRef = useRef(engine)
  const finishRaceRef = useRef(finishRace)
  useEffect(() => {
    engineRef.current = engine
  }, [engine])
  useEffect(() => {
    finishRaceRef.current = finishRace
  }, [finishRace])

  useEffect(() => {
    if (phase !== 'racing') return
    const timer = window.setInterval(() => {
      const now = Date.now()
      const raceTime = (now - (startTimeRef.current ?? now)) / 1000
      setElapsed(raceTime)
      if (raceTime >= 180) {
        finishRaceRef.current(engineRef.current)
        return
      }
      setPlayers((current) =>
        current.map((player) => {
          if (!player.bot || player.finishTime !== null) return player
          const progress = Math.min(
            1,
            player.progress + (player.targetWpm * 5 * 0.2) / 60 / text.length * (0.85 + Math.random() * 0.3),
          )
          const accuracy = 94 + Math.floor(Math.random() * 6)
          return {
            ...player,
            progress,
            wpm: Math.round(player.targetWpm),
            accuracy,
            errors: Math.round(text.length * (1 - accuracy / 100)),
            finishTime: progress >= 1 ? raceTime : null,
          }
        }),
      )
    }, 200)
    return () => window.clearInterval(timer)
  }, [phase, text.length])

  const launch = () => {
    if (players.length === 0) return
    finishRef.current = false
    setElapsed(0)
    setResult(null)
    setText(generateText(settings.len, settings.lang, settings.diff))
    setPlayers((current) =>
      current.map((player) => ({
        ...player,
        progress: 0,
        wpm: 0,
        accuracy: 100,
        errors: 0,
        finishTime: null,
      })),
    )
    setCountdown(3)
    setPhase('countdown')
  }

  const createRoom = () => {
    const code = newRoomCode()
    setSettings({ ...DEFAULT_SETTINGS })
    setRoomCode(code)
    setPlayers(makeRoster(DEFAULT_SETTINGS.limit, getFrameIndex(profile)))
    setText(generateText(DEFAULT_SETTINGS.len, DEFAULT_SETTINGS.lang, DEFAULT_SETTINGS.diff))
    setPhase('lobby')
  }

  const quickRace = () => {
    setSettings({ ...DEFAULT_SETTINGS })
    setRoomCode(newRoomCode())
    setPlayers(makeRoster(DEFAULT_SETTINGS.limit, getFrameIndex(profile)).map((player) => ({ ...player, ready: true })))
    setText(generateText(DEFAULT_SETTINGS.len, DEFAULT_SETTINGS.lang, DEFAULT_SETTINGS.diff))
    setPhase('lobby')
    window.setTimeout(() => {
      finishRef.current = false
      setCountdown(3)
      setPhase('countdown')
    }, 0)
  }

  const joinRoom = () => {
    const match = joinCode.trim().toUpperCase().match(/(?:J-)?([A-Z0-9]{5})/)
    if (!match) {
      toast('Enter a 5-character room code')
      return
    }
    const code = match[1]
    setRoomCode(code)
    setSettings({ ...DEFAULT_SETTINGS })
    setPlayers(makeRoster(DEFAULT_SETTINGS.limit, getFrameIndex(profile)))
    setText(generateText(DEFAULT_SETTINGS.len, DEFAULT_SETTINGS.lang, DEFAULT_SETTINGS.diff))
    setPhase('lobby')
    toast(`Joined local practice room ${code}`)
  }

  const leave = () => {
    setPhase('lobby')
    setPlayers([])
    setRoomCode('')
    setResult(null)
  }

  const copyInvite = async () => {
    const invite = `${window.location.origin}/join/${roomCode}`
    try {
      await navigator.clipboard.writeText(invite)
      toast('Invite link copied')
    } catch (error) {
      console.error('TypeRace could not access the clipboard.', error)
      toast(`Room code: ${roomCode}`)
    }
  }

  const updateSettings = <K extends keyof RaceSettings>(key: K, value: RaceSettings[K]) => {
    setSettings((current) => ({ ...current, [key]: value }))
    if (key === 'limit') {
      setPlayers(makeRoster(value as number, getFrameIndex(profile)))
    }
  }

  if (phase === 'countdown' || phase === 'racing') {
    const sorted = [...players].sort((a, b) => b.progress - a.progress)
    return (
      <section className="race-session">
        <div className="race-hud">
          <div className="hud-block">
            <div><strong>{sorted.findIndex((player) => player.me) + 1} <small>/ {players.length}</small></strong><span>Position</span></div>
            <div><strong>{formatTime(elapsed)}</strong><span>Race time</span></div>
          </div>
          <div className="countdown-block">
            <span className="eyebrow">READY TO RACE</span>
            <strong className={countdown === 0 ? 'go-text' : ''}>
              {phase === 'racing' ? 'GO!' : countdown === 0 ? 'GO!' : countdown}
            </strong>
          </div>
          <div className="hud-block hud-stat-right">
            <div><strong>{engine.wpm}</strong><span>WPM</span></div>
            <div><strong>{engine.accuracy}%</strong><span>Accuracy</span></div>
          </div>
        </div>
        <Suspense fallback={<div className="track-viewport track-loading">Preparing the track…</div>}>
          <RaceTrack players={players} />
        </Suspense>
        <div className="typing-card race-typing-card">
          <TypingText text={text} statuses={engine.statuses} cursor={engine.cursor} race />
        </div>
        <div className="race-controls">
          <div className="race-mini-stat"><strong>{engine.wpm}</strong><span>WPM</span></div>
          <div className="race-mini-stat"><strong>{engine.accuracy}%</strong><span>Accuracy</span></div>
          <div className="race-mini-stat"><strong>{engine.keystrokes - engine.correctKeystrokes}</strong><span>Errors</span></div>
          <div className="race-mini-stat"><strong>{engine.correctKeystrokes}x</strong><span>Correct</span></div>
          <span className="race-controls-spacer" />
          <button type="button" className="button" onClick={leave}><LogOut size={15} /> Leave race</button>
          <button
            type="button"
            className="button"
            onClick={() => setProfile((current) => ({ ...current, sound: !current.sound }))}
          >
            {profile.sound ? 'Sound on' : 'Sound off'}
          </button>
        </div>
      </section>
    )
  }

  if (phase === 'results' && result) {
    const ordered = result.players
    return (
      <section className="results-view">
        <PageTitle
          title={result.winner ? 'You won the race!' : `Finished ${['1st', '2nd', '3rd', '4th', '5th', '6th'][result.place] ?? `${result.place + 1}th}`}`}
          subtitle={`Practice opponents · ${result.settings.ranked ? 'ranked (rating is local only)' : 'casual, no rating change'}`}
          action={<span className="winner-icon"><Trophy size={22} /></span>}
        />
        <div className="result-summary card">
          <div><strong>{ordered.find((player) => player.me)?.wpm ?? 0}</strong><span>WPM</span></div>
          <div><strong>{ordered.find((player) => player.me)?.accuracy ?? 100}%</strong><span>Accuracy</span></div>
          <div><strong>+{result.xp}</strong><span>XP earned</span></div>
          <div><strong>{formatTime(result.elapsed)}</strong><span>Race time</span></div>
        </div>
        <div className="card results-list">
          {ordered.map((player, index) => (
            <div className={`player-row ${player.me ? 'player-row-me' : ''}`} key={player.id}>
              <span className="rank-number">{index + 1}</span>
              <Avatar name={player.n} frame={player.frame} me={player.me} size={38} />
              <div className="player-row-main">
                <strong>{player.me ? 'You' : player.n} {index === 0 && <Tag positive>Winner</Tag>}</strong>
                <span>{player.wpm} WPM · {player.accuracy}% · {player.errors} errors</span>
              </div>
              <div className="player-reward">+{Math.max(10, 20 + (ordered.length - index) * 10 + (index === 0 ? 30 : 0))} XP
                {player.me && result.settings.ranked && <small className={result.ratingChange < 0 ? 'text-error' : ''}>{result.ratingChange > 0 ? '+' : ''}{result.ratingChange} rating</small>}
              </div>
            </div>
          ))}
        </div>
        <div className="button-row">
          <button type="button" className="button button-primary" onClick={() => {
            setPhase('lobby')
            setPlayers((current) => current.map((player) => ({ ...player, ready: player.bot, progress: 0 })))
          }}>
            <RotateCcw size={15} /> Rematch
          </button>
          <button type="button" className="button" onClick={leave}>Back to lobby</button>
        </div>
      </section>
    )
  }

  if (players.length > 0) {
    const currentPlayer = players.find((player) => player.me)
    const canStart = players.every((player) => player.ready)
    return (
      <section className="lobby">
        <div className="lobby-heading">
          <div>
            <span className="eyebrow">LOCAL PRACTICE ROOM</span>
            <h1 className="room-code">{roomCode}</h1>
            <p className="muted">Practice bots fill the grid while online rooms are offline.</p>
          </div>
          <div className="button-row">
            <button type="button" className="button" onClick={copyInvite}><Clipboard size={15} /> Copy invite</button>
            <button type="button" className="button" onClick={copyInvite}><Share2 size={15} /> Share</button>
            <button type="button" className="button" onClick={leave}><LogOut size={15} /> Leave</button>
          </div>
        </div>
        <div className="lobby-grid">
          <section className="card">
            <div className="card-heading"><h2>Players <span>{players.length}/{settings.limit}</span></h2><Tag>Practice bots</Tag></div>
            <div className="player-list">
              {players.map((player) => (
                <div className="player-row" key={player.id}>
                  <Avatar name={player.n} frame={player.frame} me={player.me} size={40} />
                  <div className="player-row-main">
                    <strong>{player.me ? 'You' : player.n}</strong>
                    <span>{player.bot ? 'Practice bot' : 'Host · local'}</span>
                  </div>
                  <Tag positive={player.ready}>{player.ready ? 'Ready' : 'Not ready'}</Tag>
                </div>
              ))}
            </div>
            <div className="lobby-actions">
              <button
                type="button"
                className={`button ${currentPlayer?.ready ? 'selected' : ''}`}
                onClick={() => setPlayers((current) => current.map((player) => player.me ? { ...player, ready: !player.ready } : player))}
              >
                {currentPlayer?.ready ? <><Check size={15} /> Ready</> : 'Set ready'}
              </button>
              <button type="button" className="button button-primary" disabled={!canStart} onClick={launch}>
                <Flag size={15} /> Start race
              </button>
            </div>
            <div className="invite-friends">
              <h3><UserPlus size={15} /> Invite friends</h3>
              {profile.fr.length ? profile.fr.map((friend) => (
                <div className="friend-invite" key={friend.n}>
                  <Avatar name={friend.n} size={30} />
                  <span>{friend.n}</span>
                  <button type="button" className="button button-small" disabled={friend.s === 'offline'} onClick={copyInvite}>
                    Invite
                  </button>
                </div>
              )) : <p className="muted small">No friends yet. Add local practice friends from the Friends page.</p>}
            </div>
          </section>

          <section className="card settings-card">
            <div className="card-heading"><h2>Room settings</h2><Tag>Host</Tag></div>
            <label className="field-row"><span>Players</span><select value={settings.limit} onChange={(event) => updateSettings('limit', Number(event.target.value))}>{[2, 3, 4, 5, 6].map((value) => <option key={value} value={value}>{value} players</option>)}</select></label>
            <label className="field-row"><span>Text length</span><select value={settings.len} onChange={(event) => updateSettings('len', Number(event.target.value))}>{[15, 25, 40].map((value) => <option key={value} value={value}>{value} words</option>)}</select></label>
            <label className="field-row"><span>Language</span><select value={settings.lang} onChange={(event) => updateSettings('lang', event.target.value as Language)}><option value="en">English</option><option value="uz">Uzbek</option><option value="ru">Russian</option></select></label>
            <label className="field-row"><span>Difficulty</span><select value={settings.diff} onChange={(event) => updateSettings('diff', event.target.value as Difficulty)}><option value="easy">Easy</option><option value="normal">Normal</option><option value="hard">Hard</option></select></label>
            <label className="field-row" title={isGuest ? 'Create an account to unlock this' : undefined}><span>Mode</span><select value={settings.ranked && !isGuest ? 'ranked' : 'casual'} onChange={(event) => updateSettings('ranked', !isGuest && event.target.value === 'ranked')}><option value="casual">Casual</option><option value="ranked" disabled={isGuest}>Ranked (local){isGuest ? ' · account required' : ''}</option></select></label>
            <p className="muted small settings-note">Bots race locally. Multiplayer synchronization and global ratings need a backend.</p>
          </section>
        </div>
      </section>
    )
  }

  return (
    <section className="race-home">
      <div className="race-home-intro">
        <span className="eyebrow"><span className="live-dot" /> PIT LANE OPEN</span>
        <PageTitle title="Race" subtitle="Warm up against practice bots, or set up a local room." />
      </div>
      <div className="race-entry-grid">
        <article className="card entry-card entry-card-featured">
          <div className="entry-icon"><Flag size={20} /></div>
          <span className="eyebrow">HOST A ROOM</span>
          <h2>Create a room</h2>
          <p className="muted">Tune the grid, choose a text pack, and invite your friends.</p>
          <button type="button" className="button button-primary" onClick={createRoom}>Create room <Flag size={15} /></button>
        </article>
        <article className="card entry-card">
          <div className="entry-icon"><UserPlus size={20} /></div>
          <span className="eyebrow">ROOM CODE</span>
          <h2>Join with a code</h2>
          <p className="muted">In Phase 1, codes open a local practice lobby with bots.</p>
          <div className="join-control">
            <input
              value={joinCode}
              onChange={(event) => setJoinCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))}
              onKeyDown={(event) => event.key === 'Enter' && joinRoom()}
              placeholder="5-character code"
              maxLength={5}
              aria-label="Room code"
            />
            <button type="button" className="button" onClick={joinRoom}>Join</button>
          </div>
        </article>
        <article className="card entry-card">
          <div className="entry-icon"><Trophy size={20} /></div>
          <span className="eyebrow">QUICK MATCH</span>
          <h2>Quick race</h2>
          <p className="muted">Skip the setup and race a full grid of practice bots.</p>
          <button type="button" className="button" onClick={quickRace}>Start now <Flag size={15} /></button>
        </article>
      </div>
      <div className="race-home-note"><span className="live-dot" /> Local mode is ready <span>·</span> Bots available now <span>·</span> No account required</div>
    </section>
  )
}
