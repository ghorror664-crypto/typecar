import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Check,
  Clipboard,
  Flag,
  LogOut,
  RotateCcw,
  Share2,
  Trophy,
  UserPlus,
  UserMinus,
} from 'lucide-react'
import { Avatar } from '../components/Avatar'
import { FrameUnlockCelebration } from '../components/FrameUnlockCelebration'
import { PageTitle } from '../components/PageTitle'
import { Tag } from '../components/Badge'
import { TypingText } from '../components/TypingText'
import { useApp } from '../context/useApp'
import { useAuth } from '../context/useAuth'
import { generateText } from '../data/words'
import { useTypingEngine } from '../hooks/useTypingEngine'
import type { TypingSnapshot } from '../hooks/useTypingEngine'
import {
  createOnlineRaceRoom,
  finishTimedRacePlayer,
  finalizeOnlineRace,
  getOnlineRaceRoom,
  joinOnlineRaceRoom,
  leaveOnlineRaceRoom,
  publishOnlineRaceProgress,
  removeOnlineRacePlayer,
  removeRaceRoomSubscription,
  setOnlineRaceReady,
  startOnlineRace,
  subscribeToOnlineRaceRoom,
  updateOnlineRaceSettings,
} from '../services/raceRoomService'
import type { OnlineRaceParticipant, OnlineRaceRoom } from '../services/raceRoomService'
import { recordMatch } from '../services/storage'
import { BOT_NAMES, type Difficulty, type Language, type RaceResult, type RaceSettings } from '../types/game'
import {
  formatTime,
  getFrameIndex,
  recordVerifiedFrameRun,
} from '../utils/game'

type Phase = 'lobby' | 'countdown' | 'racing' | 'results'
const RaceTrack = lazy(() =>
  import('../components/RaceTrack').then((module) => ({ default: module.RaceTrack })),
)

const DEFAULT_SETTINGS: RaceSettings = {
  limit: 4,
  len: 25,
  mode: 'words',
  duration: 60,
  bots: 0,
  lang: 'en',
  diff: 'normal',
  ranked: false,
}

interface OnlineRoomState extends Omit<OnlineRaceRoom, 'players'> {
  players: OnlineRaceParticipant[]
}

function makeResult(room: OnlineRoomState, userId: string): RaceResult {
  const sorted = [...room.players].sort((a, b) => {
    if (room.settings.mode === 'time') return b.wpm - a.wpm
    if (typeof a.place === 'number' && typeof b.place === 'number') return a.place - b.place
    if (a.finishTime !== null && b.finishTime !== null) return a.finishTime - b.finishTime
    if (a.finishTime !== null) return -1
    if (b.finishTime !== null) return 1
    return b.progress - a.progress
  })

  const place = sorted.findIndex((player) => player.id === userId)
  const ownPlayer = sorted[place]
  return {
    players: sorted,
    winner: place === 0,
    place: Math.max(0, place),
    xp: ownPlayer?.xpEarned ?? 0,
    ratingChange: ownPlayer?.ratingChange ?? 0,
    elapsed: ownPlayer?.finishTime ?? 0,
    settings: room.settings,
  }
}

function addBotPlayers(room: OnlineRaceRoom, now: number): OnlineRoomState {
  const elapsed = room.startAt
    ? Math.max(0, (now - Date.parse(room.startAt)) / 1000)
    : 0
  const baseWpm = room.settings.diff === 'easy' ? 32 : room.settings.diff === 'hard' ? 62 : 46
  const raceLength = room.text?.length ?? 1
  const bots = Array.from({ length: room.settings.bots }, (_, index): OnlineRaceParticipant => {
    const targetWpm = baseWpm + index * 9
    const timedProgress = Math.min(1, (elapsed / room.settings.duration) * (targetWpm / 120))
    const wordProgress = Math.min(1, (elapsed * targetWpm * 5) / (60 * raceLength))
    const progress = room.settings.mode === 'time' ? timedProgress : wordProgress
    const finishTime = room.settings.mode === 'time'
      ? elapsed >= room.settings.duration ? room.settings.duration : null
      : progress >= 1 ? (raceLength * 60) / (targetWpm * 5) : null
    return {
      id: `bot-${index}`,
      n: BOT_NAMES[index],
      me: false,
      bot: true,
      ready: true,
      frame: 0,
      progress,
      wpm: elapsed > 0 ? targetWpm : 0,
      accuracy: 96,
      errors: 0,
      finishTime,
      targetWpm,
      place: null,
      xpEarned: 0,
      ratingChange: 0,
      typingStatuses: [],
      keystrokes: 0,
      correctKeystrokes: 0,
    }
  })
  return { ...room, players: [...room.players.filter((player) => !player.bot), ...bots] }
}

export function RacePage() {
  const { profile, setProfile, toast } = useApp()
  const { user, profile: authProfile, isGuest } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialCode = searchParams.get('room')?.trim().toUpperCase() ?? ''
  const [phase, setPhase] = useState<Phase>('lobby')
  const [room, setRoom] = useState<OnlineRoomState | null>(null)
  const [settings, setSettings] = useState<RaceSettings>(DEFAULT_SETTINGS)
  const [joinCode, setJoinCode] = useState(initialCode)
  const [roomError, setRoomError] = useState('')
  const [createError, setCreateError] = useState('')
  const [pending, setPending] = useState(false)
  const [frameUnlocks, setFrameUnlocks] = useState<number[]>([])
  const [elapsed, setElapsed] = useState(0)
  const [serverNow, setServerNow] = useState(() => Date.now())
  const [text, setText] = useState('')
  const [connection, setConnection] = useState('Connecting')
  const latestSnapshot = useRef<TypingSnapshot | null>(null)
  const progressRequest = useRef(false)
  const timeoutFinalizing = useRef(false)
  const timedFinishRoom = useRef('')
  const timeoutRetryAt = useRef(0)
  const progressRetryAt = useRef(0)
  const roomRefreshRevision = useRef(0)
  const syncedResult = useRef<string | null>(null)
  const roomRef = useRef<OnlineRoomState | null>(null)
  const startTimeRef = useRef<number | null>(null)
  const finishRef = useRef(false)
  const routeJoinAttempt = useRef('')
  const serverClockOffset = useRef(0)
  const userId = user?.id ?? null
  const activeRoomId = room?.id ?? null

  const applyRoom = useCallback((next: OnlineRaceRoom) => {
    const roomState = addBotPlayers(next, Date.parse(next.serverNow))
    serverClockOffset.current = Date.parse(next.serverNow) - Date.now()
    roomRef.current = roomState
    setRoom(roomState)
    setSettings(next.settings)
    if (next.text) setText(next.text)

    if (next.status === 'finished') {
      setPhase('results')
      return
    }
    if (next.status === 'racing') {
      startTimeRef.current = next.startAt ? Date.parse(next.startAt) : Date.now()
      setPhase(next.startAt && Date.now() + serverClockOffset.current < Date.parse(next.startAt)
        ? 'countdown'
        : 'racing')
      return
    }
    if (next.status === 'countdown') {
      const startAt = next.startAt ? Date.parse(next.startAt) : Date.now()
      startTimeRef.current = startAt
      setPhase(Date.now() + serverClockOffset.current >= startAt ? 'racing' : 'countdown')
      return
    }
    setPhase('lobby')
  }, [])

  const updateRoom = useCallback(async (roomId: string) => {
    if (!userId) return
    const requestId = ++roomRefreshRevision.current
    try {
      const currentRoom = await getOnlineRaceRoom(roomId, userId)
      if (requestId !== roomRefreshRevision.current) return
      applyRoom(currentRoom)
      setRoomError('')
    } catch (error) {
      if (requestId !== roomRefreshRevision.current) return
      console.error('Could not refresh online race room:', error)
      setRoomError(error instanceof Error ? error.message : 'Race room could not be refreshed.')
    }
  }, [applyRoom, userId])

  const enterRoom = useCallback(async (code: string) => {
    if (!userId || isGuest) {
      toast('Sign in with an account to join an online race.')
      return
    }
    setPending(true)
    setRoomError('')
    setCreateError('')
    try {
      const joinedRoom = await joinOnlineRaceRoom(code, userId)
      setJoinCode(joinedRoom.roomCode)
      navigate(`/race?room=${joinedRoom.roomCode}`, { replace: true })
      applyRoom(joinedRoom)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not join this room.'
      setRoomError(message)
      toast(message)
    } finally {
      setPending(false)
    }
  }, [applyRoom, isGuest, navigate, toast, userId])

  useEffect(() => {
    if (!initialCode || !userId || isGuest) return
    const attemptKey = `${userId}:${initialCode}`
    if (routeJoinAttempt.current === attemptKey) return
    routeJoinAttempt.current = attemptKey
    void enterRoom(initialCode)
  }, [enterRoom, initialCode, isGuest, userId])

  useEffect(() => {
    if (!activeRoomId || !userId) return
    let active = true
    const refresh = () => {
      if (active) void updateRoom(activeRoomId)
    }
    const channel = subscribeToOnlineRaceRoom(activeRoomId, refresh, (status) => {
      if (status === 'SUBSCRIBED') {
        setConnection('Connected')
        refresh()
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        setConnection('Reconnecting')
      }
    })
    const recovery = window.setInterval(refresh, 5000)
    return () => {
      active = false
      window.clearInterval(recovery)
      void removeRaceRoomSubscription(channel)
    }
  }, [activeRoomId, updateRoom, userId])

  useEffect(() => {
    if (phase !== 'countdown' && phase !== 'racing') return
    const timer = window.setInterval(() => {
      const now = Date.now() + serverClockOffset.current
      setServerNow(now)
      if (phase === 'countdown' && roomRef.current?.startAt && now >= Date.parse(roomRef.current.startAt)) {
        setPhase('racing')
      }
      if (phase === 'racing') {
        const raceElapsed = Math.max(0, (now - (startTimeRef.current ?? now)) / 1000)
        setElapsed(raceElapsed)
        const currentRoom = roomRef.current
        if (currentRoom) {
          setRoom((current) => current ? addBotPlayers(current, now) : current)
        }
        if (
          currentRoom
          && currentRoom.settings.mode === 'time'
          && raceElapsed >= currentRoom.settings.duration
          && timedFinishRoom.current !== currentRoom.id
        ) {
          timedFinishRoom.current = currentRoom.id
          void finishTimedRacePlayer(currentRoom.id)
            .then(() => updateRoom(currentRoom.id))
            .catch((error: unknown) => {
              console.error('Timed race could not be finished:', error)
              setRoomError(error instanceof Error ? error.message : 'Timed race could not be finished.')
              timedFinishRoom.current = ''
            })
        }
        if (
          currentRoom
          && currentRoom.settings.mode === 'words'
          && raceElapsed >= 180
          && !timeoutFinalizing.current
          && now >= timeoutRetryAt.current
        ) {
          timeoutFinalizing.current = true
          void finalizeOnlineRace(currentRoom.id)
            .then(() => updateRoom(currentRoom.id))
            .catch((error: unknown) => {
              console.error('Race timeout finalization failed:', error)
              setRoomError(error instanceof Error ? error.message : 'Race results could not be finalized.')
              timeoutRetryAt.current = Date.now() + 5000
              timeoutFinalizing.current = false
            })
        }
      }
    }, 100)
    return () => window.clearInterval(timer)
  }, [phase, updateRoom])

  const publishSnapshot = useCallback(async (snapshot: TypingSnapshot) => {
    const currentRoom = roomRef.current
    if (
      !currentRoom
      || progressRequest.current
      || currentRoom.status === 'finished'
      || Date.now() < progressRetryAt.current
    ) return
    progressRequest.current = true
    try {
      await publishOnlineRaceProgress(
        currentRoom.id,
        snapshot.statuses,
        snapshot.correctKeystrokes,
        snapshot.keystrokes,
        snapshot.keystrokes - snapshot.correctKeystrokes,
      )
    } catch (error) {
      console.error('Could not synchronize online race progress:', error)
      setRoomError(error instanceof Error ? error.message : 'Race progress could not be synchronized.')
      progressRetryAt.current = Date.now() + 2000
    } finally {
      progressRequest.current = false
    }
  }, [])

  const finishRace = useCallback((snapshot: TypingSnapshot) => {
    if (finishRef.current) return
    finishRef.current = true
    latestSnapshot.current = snapshot
    void publishSnapshot(snapshot)
  }, [publishSnapshot])

  const engine = useTypingEngine(text, {
    enabled: phase === 'racing'
      && room?.players.find((player) => player.me)?.finishTime === null
      && (room.settings.mode !== 'time' || elapsed < room.settings.duration),
    strict: true,
    sound: profile.sound,
    onComplete: finishRace,
    onChange: (snapshot) => {
      latestSnapshot.current = snapshot
      setRoom((current) => current ? {
        ...current,
        players: current.players.map((player) => player.me
          ? {
              ...player,
              progress: snapshot.correctCharacters / Math.max(1, text.length),
              wpm: snapshot.wpm,
              accuracy: snapshot.accuracy,
              errors: snapshot.keystrokes - snapshot.correctKeystrokes,
            }
          : player),
      } : current)
    },
  })
  const engineCursor = engine.cursor
  const restoreEngine = engine.restore

  useEffect(() => {
    if (!room || room.status !== 'racing' || !room.startAt || !text) return
    const currentPlayer = room.players.find((player) => player.me)
    if (!currentPlayer || engineCursor !== 0 || (!currentPlayer.typingStatuses.length && !currentPlayer.keystrokes)) return
    restoreEngine({
      cursor: currentPlayer.typingStatuses.length,
      statuses: currentPlayer.typingStatuses,
      keystrokes: currentPlayer.keystrokes,
      correctKeystrokes: currentPlayer.correctKeystrokes,
      startedAt: Date.parse(room.startAt),
    })
  }, [engineCursor, restoreEngine, room, text])
  useEffect(() => {
    if (phase !== 'racing' || !room?.id) return
    const timer = window.setInterval(() => {
      const snapshot = latestSnapshot.current
      if (snapshot) void publishSnapshot(snapshot)
    }, 400)
    return () => window.clearInterval(timer)
  }, [phase, publishSnapshot, room?.id])

  const result = useMemo(() => {
    if (!room || room.status !== 'finished' || !userId) return null
    return makeResult(room, userId)
  }, [room, userId])

  useEffect(() => {
    if (!result || !room || !userId || syncedResult.current === room.id) return
    syncedResult.current = room.id
    const ownPlayer = result.players.find((player) => player.me)
    if (!ownPlayer) return

    const timer = window.setTimeout(() => {
      const frameProgress = recordVerifiedFrameRun(profile, ownPlayer.wpm)
      setFrameUnlocks(frameProgress.unlockedFrames)
      setProfile((current) => {
        const next = {
          ...current,
          races: current.races + 1,
          xp: current.xp + result.xp,
          rating: Math.max(0, current.rating + result.ratingChange),
          best: Math.max(current.best, ownPlayer.wpm),
          bench: recordVerifiedFrameRun(current, ownPlayer.wpm).bench,
          wins: current.wins + (result.winner ? 1 : 0),
          streak: result.winner ? current.streak + 1 : 0,
          maxStreak: result.winner ? Math.max(current.maxStreak, current.streak + 1) : current.maxStreak,
        }
        return recordMatch(next, {
          k: `Online race · ${result.settings.ranked ? 'ranked' : 'casual'}`,
          opp: result.players.filter((player) => !player.me).map((player) => player.n).join(', '),
          res: `${result.place + 1}${result.place === 0 ? 'st' : result.place === 1 ? 'nd' : result.place === 2 ? 'rd' : 'th'}`,
          wpm: ownPlayer.wpm,
          acc: ownPlayer.accuracy,
          dr: result.ratingChange,
          xp: result.xp,
        })
      })
    }, 0)
    return () => window.clearTimeout(timer)
  }, [profile, result, room, setProfile, userId])

  const createRoom = async () => {
    if (!userId || isGuest) {
      toast('Sign in with an account to create an online race.')
      return
    }
    setPending(true)
    setRoomError('')
    setCreateError('')
    try {
      const identity = await createOnlineRaceRoom(settings)
      setJoinCode(identity.room_code)
      navigate(`/race?room=${identity.room_code}`, { replace: true })
      await updateRoom(identity.room_id)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not create race room.'
      setCreateError(message)
      toast(message)
    } finally {
      setPending(false)
    }
  }

  const joinRoom = () => {
    const code = joinCode.trim().toUpperCase()
    if (!/^[A-Z0-9]{5}$/.test(code)) {
      setRoomError('Enter a valid five-character room code.')
      return
    }
    void enterRoom(code)
  }

  const leave = async () => {
    const roomId = roomRef.current?.id
    setPending(true)
    try {
      if (roomId) await leaveOnlineRaceRoom(roomId)
      roomRef.current = null
      roomRefreshRevision.current += 1
      setRoom(null)
      setRoomError('')
      setFrameUnlocks([])
      setPhase('lobby')
      setText('')
      setElapsed(0)
      finishRef.current = false
      timeoutFinalizing.current = false
      timeoutRetryAt.current = 0
      progressRetryAt.current = 0
      syncedResult.current = null
      latestSnapshot.current = null
      navigate('/race', { replace: true })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not leave race room.'
      setRoomError(message)
      toast(message)
    } finally {
      setPending(false)
    }
  }

  const copyInvite = async () => {
    if (!room) return
    const invite = `${window.location.origin}/join/${room.roomCode}`
    try {
      await navigator.clipboard.writeText(invite)
      toast('Invite link copied')
    } catch (error) {
      console.error('TypeRace could not access the clipboard.', error)
      toast(`Room code: ${room.roomCode}`)
    }
  }

  const toggleReady = async () => {
    if (!room) return
    const me = room.players.find((player) => player.me)
    if (!me) return
    setPending(true)
    try {
      await setOnlineRaceReady(room.id, !me.ready)
      await updateRoom(room.id)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Ready status could not be updated.'
      setRoomError(message)
      toast(message)
    } finally {
      setPending(false)
    }
  }

  const changeSettings = async <K extends keyof RaceSettings>(key: K, value: RaceSettings[K]) => {
    if (!room || room.hostId !== userId) return
    const next = { ...settings, [key]: value }
    if ((next.limit === 1 || next.bots > 0) && next.ranked) next.ranked = false
    setPending(true)
    try {
      await updateOnlineRaceSettings(room.id, next)
      setSettings(next)
      await updateRoom(room.id)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Room settings could not be updated.'
      setRoomError(message)
      toast(message)
    } finally {
      setPending(false)
    }
  }

  const removePlayer = async (playerId: string) => {
    if (!room || room.hostId !== userId) return
    setPending(true)
    try {
      await removeOnlineRacePlayer(room.id, playerId)
      await updateRoom(room.id)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Player could not be removed.'
      setRoomError(message)
      toast(message)
    } finally {
      setPending(false)
    }
  }

  const launch = async () => {
    if (!room) return
    setPending(true)
    setRoomError('')
    try {
      let wordCount = settings.mode === 'time' ? 650 : settings.len
      let raceText = generateText(wordCount, settings.lang, settings.diff)
      while (settings.mode === 'time' && raceText.length > 5000 && wordCount > 100) {
        wordCount -= 25
        raceText = generateText(wordCount, settings.lang, settings.diff)
      }
      if (raceText.length > 5000) throw new Error('Race text could not be generated within the server limit.')
      await startOnlineRace(room.id, raceText)
      finishRef.current = false
      timeoutFinalizing.current = false
      timeoutRetryAt.current = 0
      progressRetryAt.current = 0
      latestSnapshot.current = null
      syncedResult.current = null
      await updateRoom(room.id)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Race could not be started.'
      setRoomError(message)
      toast(message)
    } finally {
      setPending(false)
    }
  }

  const rematch = async () => {
    await leave()
    toast('Create a new room to start another online race.')
  }

  if (phase === 'countdown' || phase === 'racing') {
    const players = room?.players ?? []
    const sorted = [...players].sort((a, b) => b.progress - a.progress)
    const secondsToStart = room?.startAt
      ? Math.max(0, Math.ceil((Date.parse(room.startAt) - serverNow) / 1000))
      : 0
    const ownPlayer = players.find((player) => player.me)
    const isFinished = ownPlayer?.finishTime !== null && ownPlayer?.finishTime !== undefined
    return (
      <section className="race-session">
        <div className="race-hud">
          <div className="hud-block">
            <div><strong>{sorted.findIndex((player) => player.me) + 1} <small>/ {players.length}</small></strong><span>Position</span></div>
            <div><strong>{formatTime(elapsed)}</strong><span>Race time</span></div>
          </div>
          <div className="countdown-block">
            <span className="eyebrow">{connection.toUpperCase()}</span>
            <strong className={phase === 'racing' ? 'go-text' : ''}>
              {phase === 'racing' ? (isFinished ? 'FINISHED' : 'GO!') : secondsToStart || 1}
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
          {isFinished && <span className="muted small">Waiting for the other racers…</span>}
          <button type="button" className="button" disabled={pending} onClick={() => void leave()}>
            <LogOut size={15} /> Leave race
          </button>
        </div>
        {createError && <p className="text-error small" role="alert">{createError}</p>}
      </section>
    )
  }

  if (phase === 'results' && result && room) {
    const ordered = result.players
    return (
      <section className="results-view">
        {frameUnlocks.length > 0 && (
          <FrameUnlockCelebration frameIndexes={frameUnlocks} onClose={() => setFrameUnlocks([])} />
        )}
        <PageTitle
          title={result.winner ? 'You won the race!' : `Finished ${result.place + 1}${result.place === 1 ? 'nd' : result.place === 2 ? 'rd' : 'th'}`}
          subtitle={`Online room ${room.roomCode} · ${result.settings.ranked ? 'ranked' : 'casual'}`}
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
              <Avatar name={player.n} frame={player.frame} me={player.me} image={player.avatarUrl ?? undefined} size={68} />
              <div className="player-row-main">
                <strong>{player.me ? 'You' : player.n} {index === 0 && <Tag positive>Winner</Tag>}</strong>
                <span>{player.wpm} WPM · {player.accuracy}% · {player.errors} errors</span>
              </div>
              <div className="player-reward">+{player.xpEarned ?? 0} XP
                {player.me && result.settings.ranked && <small className={result.ratingChange < 0 ? 'text-error' : ''}>{result.ratingChange > 0 ? '+' : ''}{result.ratingChange} rating</small>}
              </div>
            </div>
          ))}
        </div>
        <div className="button-row">
          <button type="button" className="button button-primary" disabled={pending} onClick={() => void rematch()}>
            <RotateCcw size={15} /> New room
          </button>
          <button type="button" className="button" disabled={pending} onClick={() => void leave()}>Back to race</button>
        </div>
      </section>
    )
  }

  if (room) {
    const isHost = room.hostId === userId
    const currentPlayer = room.players.find((player) => player.me)
    const humanPlayers = room.players.filter((player) => !player.bot)
    const openHumanSlots = Math.max(0, settings.limit - humanPlayers.length)
    const canStart = isHost
      && (humanPlayers.length >= 2 || settings.limit === 1 || settings.bots > 0)
      && room.players.every((player) => player.ready)
    return (
      <section className="lobby">
        <div className="lobby-heading">
          <div>
            <span className="eyebrow"><span className="live-dot" /> ONLINE ROOM</span>
            <h1 className="room-code">{room.roomCode}</h1>
            <p className="muted">{connection} · Share this code with friends to join.</p>
          </div>
          <div className="button-row">
            <button type="button" className="button" disabled={pending} onClick={() => void copyInvite()}><Clipboard size={15} /> Copy invite</button>
            <button type="button" className="button" disabled={pending} onClick={() => void copyInvite()}><Share2 size={15} /> Share</button>
            <button type="button" className="button" disabled={pending} onClick={() => void leave()}><LogOut size={15} /> Leave</button>
          </div>
        </div>
        <div className="lobby-grid">
          <section className="card">
            <div className="card-heading">
              <h2>Players <span>{humanPlayers.length}/{settings.limit} humans · {settings.bots} bots</span></h2>
              <Tag>Online</Tag>
            </div>
            <div className="player-list">
              {room.players.map((player) => (
                <div className="player-row" key={player.id}>
                  <Avatar name={player.n} frame={player.frame} me={player.me} image={player.avatarUrl ?? undefined} size={72} />
                  <div className="player-row-main">
                    <strong>{player.me ? 'You' : player.n}</strong>
                    <span>{player.bot ? 'Bot racer' : player.id === room.hostId ? 'Host' : 'Racer'}</span>
                  </div>
                  <Tag positive={player.ready}>{player.ready ? 'Ready' : 'Not ready'}</Tag>
                  {isHost && !player.me && !player.bot && room.status === 'waiting' && (
                    <button
                      type="button"
                      className="button button-icon"
                      aria-label={`Remove ${player.n} from the room`}
                      title={`Remove ${player.n}`}
                      disabled={pending}
                      onClick={() => void removePlayer(player.id)}
                    >
                      <UserMinus size={15} />
                    </button>
                  )}
                </div>
              ))}
              {Array.from({ length: openHumanSlots }, (_, index) => (
                <div className="player-row player-row-open" key={`open-slot-${index}`}>
                  <span className="player-slot-icon"><UserPlus size={18} /></span>
                  <div className="player-row-main">
                    <strong>Waiting for player</strong>
                    <span>Share the room code to invite them</span>
                  </div>
                  <Tag>Open slot</Tag>
                </div>
              ))}
            </div>
            <div className="lobby-actions">
              <button
                type="button"
                className={`button ${currentPlayer?.ready ? 'selected' : ''}`}
                disabled={pending}
                onClick={() => void toggleReady()}
              >
                {currentPlayer?.ready ? <><Check size={15} /> Ready</> : 'Set ready'}
              </button>
              {isHost && (
                <button type="button" className="button button-primary" disabled={!canStart || pending} onClick={() => void launch()}>
                  <Flag size={15} /> Start race
                </button>
              )}
            </div>
            <div className="invite-friends">
              <h3><UserPlus size={15} /> Invite friends</h3>
              <p className="muted small">Send the room code or invite link. Friends appear here as soon as they join.</p>
            </div>
          </section>

          <section className="card settings-card">
            <div className="card-heading">
              <div>
                <h2>Room settings</h2>
                <p className="muted small">Chosen settings for this room</p>
              </div>
              <Tag>{isHost ? 'Host' : 'Read only'}</Tag>
            </div>
            <label className="field-row"><span>Human slots</span><select disabled={!isHost || pending} value={settings.limit} onChange={(event) => void changeSettings('limit', Number(event.target.value))}>{[1, 2, 3, 4, 5, 6].filter((value) => value + settings.bots <= 6).map((value) => <option key={value} value={value}>{value} {value === 1 ? 'player' : 'players'}</option>)}</select></label>
            <label className="field-row"><span>Bot racers</span><select disabled={!isHost || pending} value={settings.bots} onChange={(event) => void changeSettings('bots', Number(event.target.value))}>{[0, 1, 2, 3, 4, 5].filter((value) => value + settings.limit <= 6).map((value) => <option key={value} value={value}>{value} {value === 1 ? 'bot' : 'bots'}</option>)}</select></label>
            <label className="field-row"><span>Race format</span><select disabled={!isHost || pending} value={settings.mode} onChange={(event) => void changeSettings('mode', event.target.value as RaceSettings['mode'])}><option value="words">Text length</option><option value="time">Time trial</option></select></label>
            {settings.mode === 'words'
              ? <label className="field-row"><span>Text length</span><select disabled={!isHost || pending} value={settings.len} onChange={(event) => void changeSettings('len', Number(event.target.value))}>{[15, 25, 40].map((value) => <option key={value} value={value}>{value} words</option>)}</select></label>
              : <label className="field-row"><span>Time limit</span><select disabled={!isHost || pending} value={settings.duration} onChange={(event) => void changeSettings('duration', Number(event.target.value) as RaceSettings['duration'])}>{[30, 60, 90].map((value) => <option key={value} value={value}>{value} seconds</option>)}</select></label>}
            <label className="field-row"><span>Language</span><select disabled={!isHost || pending} value={settings.lang} onChange={(event) => void changeSettings('lang', event.target.value as Language)}><option value="en">English</option><option value="uz">Uzbek</option><option value="ru">Russian</option></select></label>
            <label className="field-row"><span>Difficulty</span><select disabled={!isHost || pending} value={settings.diff} onChange={(event) => void changeSettings('diff', event.target.value as Difficulty)}><option value="easy">Easy</option><option value="normal">Normal</option><option value="hard">Hard</option></select></label>
            <label className="field-row"><span>Mode</span><select disabled={!isHost || pending || isGuest || settings.bots > 0 || settings.limit === 1} value={settings.ranked && !isGuest ? 'ranked' : 'casual'} onChange={(event) => void changeSettings('ranked', !isGuest && event.target.value === 'ranked')}><option value="casual">Casual</option><option value="ranked" disabled={isGuest || settings.bots > 0 || settings.limit === 1}>Ranked</option></select></label>
            {!canStart && isHost && <p className="muted small settings-note">Ready up all racers, or choose solo/bots to race by yourself.</p>}
          </section>
        </div>
        {roomError && <p className="text-error small" role="alert">{roomError}</p>}
      </section>
    )
  }

  return (
    <section className="race-home">
      <div className="race-home-intro">
        <span className="eyebrow"><span className="live-dot" /> ONLINE RACING</span>
        <PageTitle title="Race" subtitle="Create a live room or join a friend with a room code." />
      </div>
      <div className="race-entry-grid">
        <article className="card entry-card entry-card-featured">
          <div className="entry-icon"><Flag size={20} /></div>
          <span className="eyebrow">HOST A ROOM</span>
          <h2>Create a room</h2>
          <p className="muted">Choose the race settings, then invite other players with your unique room code.</p>
          <label className="field-row"><span>Human slots</span><select disabled={pending || isGuest} value={settings.limit} onChange={(event) => setSettings((current) => ({ ...current, limit: Number(event.target.value), ranked: Number(event.target.value) === 1 ? false : current.ranked }))}>{[1, 2, 3, 4, 5, 6].filter((value) => value + settings.bots <= 6).map((value) => <option key={value} value={value}>{value} {value === 1 ? 'player' : 'players'}</option>)}</select></label>
          <label className="field-row"><span>Bot racers</span><select disabled={pending || isGuest} value={settings.bots} onChange={(event) => setSettings((current) => ({ ...current, bots: Number(event.target.value), ranked: Number(event.target.value) > 0 ? false : current.ranked }))}>{[0, 1, 2, 3, 4, 5].filter((value) => value + settings.limit <= 6).map((value) => <option key={value} value={value}>{value} {value === 1 ? 'bot' : 'bots'}</option>)}</select></label>
          <label className="field-row"><span>Race format</span><select disabled={pending || isGuest} value={settings.mode} onChange={(event) => setSettings((current) => ({ ...current, mode: event.target.value as RaceSettings['mode'] }))}><option value="words">Text length</option><option value="time">Time trial</option></select></label>
          {settings.mode === 'words'
            ? <label className="field-row"><span>Text length</span><select disabled={pending || isGuest} value={settings.len} onChange={(event) => setSettings((current) => ({ ...current, len: Number(event.target.value) }))}>{[15, 25, 40].map((value) => <option key={value} value={value}>{value} words</option>)}</select></label>
            : <label className="field-row"><span>Time limit</span><select disabled={pending || isGuest} value={settings.duration} onChange={(event) => setSettings((current) => ({ ...current, duration: Number(event.target.value) as RaceSettings['duration'] }))}>{[30, 60, 90].map((value) => <option key={value} value={value}>{value} seconds</option>)}</select></label>}
          <button type="button" className="button button-primary" disabled={pending || !user || isGuest} onClick={() => void createRoom()}>
            {pending ? 'Connecting…' : 'Create online room'} <Flag size={15} />
          </button>
          {roomError && <p className="text-error small" role="alert">{roomError}</p>}
          {isGuest && <p className="muted small">Create an account to host or join online races.</p>}
        </article>
        <article className="card entry-card">
          <div className="entry-icon"><UserPlus size={20} /></div>
          <span className="eyebrow">ROOM CODE</span>
          <h2>Join with a code</h2>
          <p className="muted">Enter a friend’s five-character room code to join their lobby.</p>
          <div className="join-control">
            <input
              value={joinCode}
              onChange={(event) => setJoinCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))}
              onKeyDown={(event) => event.key === 'Enter' && joinRoom()}
              placeholder="5-character code"
              maxLength={5}
              aria-label="Room code"
            />
            <button type="button" className="button" disabled={pending || isGuest} onClick={joinRoom}>Join</button>
          </div>
          {roomError && <p className="text-error small" role="alert">{roomError}</p>}
        </article>
        <article className="card entry-card">
          <div className="entry-icon"><Trophy size={20} /></div>
          <span className="eyebrow">LIVE PLAYERS</span>
          <h2>Race your way</h2>
          <p className="muted">Invite friends, add bot racers, or start a solo race. Lobby and live player results sync through Supabase.</p>
          <div className="player-row">
            <Avatar
              name={authProfile?.displayName || authProfile?.username || 'Player'}
              frame={getFrameIndex(profile)}
              image={authProfile?.avatarUrl ?? undefined}
              size={56}
            />
            <div className="player-row-main">
              <strong>{authProfile?.displayName || authProfile?.username || 'Your profile'}</strong>
              <span>{userId ? 'Signed in' : 'Sign in required'}</span>
            </div>
          </div>
        </article>
      </div>
      <div className="race-home-note"><span className="live-dot" /> Supabase Realtime <span>·</span> Invite friends, add bots, or race solo</div>
    </section>
  )
}
