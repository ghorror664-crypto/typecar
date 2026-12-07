import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { calculateWpm } from '../utils/game'

export interface TypingSnapshot {
  cursor: number
  correctCharacters: number
  keystrokes: number
  correctKeystrokes: number
  elapsedSeconds: number
  wpm: number
  accuracy: number
  statuses: number[]
  started: boolean
}

export interface TypingRestoreState {
  cursor: number
  statuses: number[]
  keystrokes: number
  correctKeystrokes: number
  startedAt: number
}

interface EngineState {
  cursor: number
  statuses: number[]
  keystrokes: number
  correctKeystrokes: number
  startedAt: number | null
}

interface StoredEngineState {
  text: string
  data: EngineState
}

const EMPTY_STATE: EngineState = {
  cursor: 0,
  statuses: [],
  keystrokes: 0,
  correctKeystrokes: 0,
  startedAt: null,
}

interface TypingEngineOptions {
  enabled: boolean
  strict?: boolean
  sound?: boolean
  onComplete?: (snapshot: TypingSnapshot) => void
  onChange?: (snapshot: TypingSnapshot) => void
}

const initialState = (): EngineState => ({ ...EMPTY_STATE })

function makeSnapshot(state: EngineState, now: number): TypingSnapshot {
  const elapsedSeconds = state.startedAt
    ? Math.max(0, (now - state.startedAt) / 1000)
    : 0
  const correctCharacters = state.statuses.reduce(
    (count, status) => count + (status === 1 ? 1 : 0),
    0,
  )
  return {
    cursor: state.cursor,
    correctCharacters,
    keystrokes: state.keystrokes,
    correctKeystrokes: state.correctKeystrokes,
    elapsedSeconds,
    wpm: calculateWpm(correctCharacters, elapsedSeconds),
    accuracy: state.keystrokes
      ? Math.round((state.correctKeystrokes / state.keystrokes) * 100)
      : 100,
    statuses: state.statuses,
    started: state.startedAt !== null,
  }
}

export function useTypingEngine(
  text: string,
  {
    enabled,
    strict = false,
    sound = false,
    onComplete,
    onChange,
  }: TypingEngineOptions,
) {
  const [stored, setStored] = useState<StoredEngineState>(() => ({
    text,
    data: initialState(),
  }))
  const data = stored.text === text ? stored.data : EMPTY_STATE
  const [now, setNow] = useState(() => Date.now())
  const callbacks = useRef({ onComplete, onChange })

  useEffect(() => {
    callbacks.current = { onComplete, onChange }
  }, [onChange, onComplete])

  const snapshot = useMemo(() => makeSnapshot(data, now), [data, now])

  useEffect(() => {
    if (!enabled || data.startedAt === null) return
    const timer = window.setInterval(() => setNow(Date.now()), 200)
    return () => window.clearInterval(timer)
  }, [data.startedAt, enabled])

  useEffect(() => {
    if (!enabled) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement
      ) {
        return
      }

      const current = data
      if (event.key === 'Tab') {
        event.preventDefault()
        return
      }
      if (event.key === 'Backspace') {
        event.preventDefault()
        if (current.cursor <= 0) return
        const statuses = [...current.statuses]
        statuses[current.cursor - 1] = 0
        const next = { ...current, cursor: current.cursor - 1, statuses }
        setStored({ text, data: next })
        const nextSnapshot = makeSnapshot(next, Date.now())
        callbacks.current.onChange?.(nextSnapshot)
        return
      }
      if (event.key.length !== 1 || current.cursor >= text.length) return

      event.preventDefault()
      const startedAt = current.startedAt ?? Date.now()
      const isCorrect = event.key === text[current.cursor]
      const statuses = [...current.statuses]
      statuses[current.cursor] = isCorrect ? 1 : 2
      const next: EngineState = {
        cursor: current.cursor + 1,
        statuses,
        keystrokes: current.keystrokes + 1,
        correctKeystrokes: current.correctKeystrokes + (isCorrect ? 1 : 0),
        startedAt,
      }
      setStored({ text, data: next })
      setNow(Date.now())

      if (sound) {
        try {
          const audio = new AudioContext()
          const oscillator = audio.createOscillator()
          const gain = audio.createGain()
          oscillator.frequency.value = 520
          gain.gain.value = 0.02
          oscillator.connect(gain)
          gain.connect(audio.destination)
          oscillator.start()
          oscillator.stop(audio.currentTime + 0.025)
          oscillator.onended = () => void audio.close()
        } catch (error) {
          console.warn('TypeRace could not play the typing sound.', error)
        }
      }

      const nextSnapshot = makeSnapshot(next, Date.now())
      callbacks.current.onChange?.(nextSnapshot)
      if (
        next.cursor === text.length &&
        (!strict || statuses.slice(0, text.length).every((status) => status === 1))
      ) {
        callbacks.current.onComplete?.(nextSnapshot)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [data, enabled, sound, strict, text])

  const reset = useCallback(() => {
    setStored({ text, data: initialState() })
    setNow(Date.now())
  }, [text])

  const restore = useCallback((resume: TypingRestoreState) => {
    const cursor = Math.max(0, Math.min(text.length, Math.trunc(resume.cursor)))
    const statuses = resume.statuses.slice(0, cursor).map((status) =>
      status === 1 || status === 2 ? status : 0,
    )
    const restoredData: EngineState = {
      cursor,
      statuses,
      keystrokes: Math.max(0, Math.trunc(resume.keystrokes)),
      correctKeystrokes: Math.max(0, Math.trunc(resume.correctKeystrokes)),
      startedAt: resume.startedAt > 0 ? resume.startedAt : null,
    }
    setStored({
      text,
      data: restoredData,
    })
    setNow(Date.now())
    if (cursor === text.length && statuses.every((status) => status === 1)) {
      callbacks.current.onComplete?.(makeSnapshot(restoredData, Date.now()))
    }
  }, [text])

  return { ...snapshot, reset, restore }
}
