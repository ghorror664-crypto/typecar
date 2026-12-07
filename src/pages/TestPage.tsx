import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { FrameUnlockCelebration } from '../components/FrameUnlockCelebration'
import { TypingText } from '../components/TypingText'
import { useApp } from '../context/useApp'
import { generateText } from '../data/words'
import { useTypingEngine } from '../hooks/useTypingEngine'
import type { Difficulty, Language, TestMode, TestSettings } from '../types/game'
import type { TypingSnapshot } from '../hooks/useTypingEngine'
import { recordMatch } from '../services/storage'
import { FRAMES } from '../types/game'
import { recordVerifiedFrameRun } from '../utils/game'

const MODES: { mode: TestMode; value: number; label: string }[] = [
  { mode: 'time', value: 15, label: '15s' },
  { mode: 'time', value: 30, label: '30s' },
  { mode: 'time', value: 60, label: '60s' },
  { mode: 'time', value: 120, label: '120s' },
  { mode: 'words', value: 10, label: '10 words' },
  { mode: 'words', value: 25, label: '25 words' },
  { mode: 'words', value: 50, label: '50 words' },
  { mode: 'words', value: 100, label: '100 words' },
]

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="typing-stat">
      <span>{value}</span>
      <small>{label}</small>
    </div>
  )
}

export function TestPage() {
  const { profile, setProfile } = useApp()
  const [settings, setSettings] = useState<TestSettings>({
    mode: 'time',
    val: 30,
    lang: 'en',
    diff: 'normal',
  })
  const [text, setText] = useState(() => generateText(220, 'en', 'normal'))
  const [result, setResult] = useState<{
    wpm: number
    accuracy: number
    correct: number
    errors: number
    duration: number
    xp: number
    personalRecord: boolean
    newFrames: number[]
    frameNotice: string
  } | null>(null)
  const doneRef = useRef(false)
  const finishTest = useCallback(
    (snapshot: TypingSnapshot) => {
      if (doneRef.current) return
      doneRef.current = true
      const duration =
        settings.mode === 'time'
          ? settings.val
          : Math.max(1, snapshot.elapsedSeconds)
      const wpm = Math.round(snapshot.correctCharacters / 5 / (duration / 60))
      const xp = 10 + Math.round((wpm * duration) / 20)
      const personalRecord = wpm > profile.best
      const frameProgress = recordVerifiedFrameRun(profile, wpm)
      const nextBench = frameProgress.bench
      let frameNotice = ''
      const eligibleFrame = [...FRAMES].reverse().find((frame) =>
        wpm >= frame.benchmark && frame.benchmark > 0)
      if (eligibleFrame) {
        const completed = nextBench[eligibleFrame.benchmark] ?? 0
        if (completed < 3) {
          frameNotice = `${eligibleFrame.name}: ${completed}/3 qualifying games. ${3 - completed} more to unlock.`
        }
      } else {
        frameNotice = `Reach ${FRAMES[1].benchmark} WPM in a game to start earning a frame.`
      }

      setProfile((current) => {
        let next = {
          ...current,
          tests: current.tests + 1,
          best: Math.max(current.best, wpm),
          bench: recordVerifiedFrameRun(current, wpm).bench,
          perfect: current.perfect || (snapshot.accuracy === 100 && snapshot.correctCharacters >= 20),
          xp: current.xp + xp,
        }
        next = recordMatch(next, {
          k: `Solo ${settings.mode === 'time' ? `${settings.val}s` : `${settings.val} words`}`,
          opp: '—',
          res: 'Done',
          wpm,
          acc: snapshot.accuracy,
          dr: 0,
          xp,
        })
        return next
      })
      setResult({
        wpm,
        accuracy: snapshot.accuracy,
        correct: snapshot.correctCharacters,
        errors: snapshot.keystrokes - snapshot.correctKeystrokes,
        duration,
        xp,
        personalRecord,
        newFrames: frameProgress.unlockedFrames,
        frameNotice,
      })
    },
    [profile, setProfile, settings],
  )

  const engine = useTypingEngine(text, {
    enabled: result === null,
    sound: profile.sound,
    onComplete: finishTest,
  })

  useEffect(() => {
    if (
      result === null &&
      settings.mode === 'time' &&
      engine.started &&
      engine.elapsedSeconds >= settings.val
    ) {
      finishTest(engine)
    }
  }, [engine, finishTest, result, settings.mode, settings.val])

  const changeSettings = (next: Partial<TestSettings>) => {
    const updated = { ...settings, ...next }
    setSettings(updated)
    setText(
      generateText(
        updated.mode === 'time' ? 220 : updated.val,
        updated.lang,
        updated.diff,
      ),
    )
    setResult(null)
    doneRef.current = false
  }

  const restart = () => {
    doneRef.current = false
    setResult(null)
    setText(
      generateText(
        settings.mode === 'time' ? 220 : settings.val,
        settings.lang,
        settings.diff,
      ),
    )
  }

  const remaining =
    settings.mode === 'time'
      ? Math.max(0, Math.ceil(settings.val - engine.elapsedSeconds))
      : Math.floor(engine.elapsedSeconds)

  return (
    <>
      <section className="hero test-hero">
        <div className="eyebrow"><span className="live-dot" /> SOLO PRACTICE</div>
        <h1>Race your words.<br className="mobile-break" /> Beat your friends.</h1>
        <p className="muted">
          Warm up your fingers, sharpen your focus, then{' '}
          <Link className="inline-link" to="/race">open a room <ArrowRight size={14} /></Link>
        </p>
      </section>

      <div className="test-options" aria-label="Test configuration">
        <div className="mode-selector">
          {MODES.map((option) => (
            <button
              type="button"
              key={option.label}
              className={`button mode-button ${
                settings.mode === option.mode && settings.val === option.value ? 'selected' : ''
              }`}
              onClick={() => changeSettings({ mode: option.mode, val: option.value })}
              disabled={result !== null}
            >
              {option.label}
            </button>
          ))}
        </div>
        <label className="select-wrap">
          <span className="sr-only">Language</span>
          <select
            value={settings.lang}
            onChange={(event) => changeSettings({ lang: event.target.value as Language })}
            disabled={result !== null}
          >
            <option value="en">English</option>
            <option value="uz">Uzbek</option>
            <option value="ru">Russian</option>
          </select>
        </label>
        <label className="select-wrap">
          <span className="sr-only">Difficulty</span>
          <select
            value={settings.diff}
            onChange={(event) => changeSettings({ diff: event.target.value as Difficulty })}
            disabled={result !== null}
          >
            <option value="easy">Easy</option>
            <option value="normal">Normal</option>
            <option value="hard">Hard</option>
          </select>
        </label>
      </div>

      {result ? (
        <section className="result-panel card">
          {result.newFrames.length > 0 && (
            <FrameUnlockCelebration
              frameIndexes={result.newFrames}
              onClose={() => setResult((current) => current ? { ...current, newFrames: [] } : current)}
            />
          )}
          <div className="result-heading">
            <div>
              <span className="eyebrow">TEST COMPLETE</span>
              <h2>{result.personalRecord ? 'New personal best!' : 'Nice run.'}</h2>
            </div>
            <button type="button" className="button button-primary" onClick={restart}>
              <RotateCcw size={16} /> Try again
            </button>
          </div>
          <div className="result-grid">
            <Stat value={result.wpm} label="WPM" />
            <Stat value={`${result.accuracy}%`} label="Accuracy" />
            <Stat value={result.correct} label="Correct characters" />
            <Stat value={result.errors} label="Incorrect keystrokes" />
            <Stat value={`${Math.round(result.duration)}s`} label="Duration" />
            <Stat value={`+${result.xp}`} label="XP earned" />
          </div>
          {result.frameNotice && <p className="muted small frame-progress-notice">{result.frameNotice}</p>}
          <Link className="text-link" to="/profile">View your profile <ArrowRight size={14} /></Link>
        </section>
      ) : (
        <section className="typing-card">
          <div className="typing-stats">
            <Stat
              value={remaining}
              label={settings.mode === 'time' ? 'Seconds left' : 'Seconds'}
            />
            <Stat value={engine.wpm} label="WPM" />
            <Stat value={`${engine.accuracy}%`} label="Accuracy" />
          </div>
          <TypingText
            text={text}
            statuses={engine.statuses}
            cursor={engine.cursor}
            scrollWithCursor={false}
          />
          <div className="typing-footer">
            <button type="button" className="button" onClick={restart}>
              <RotateCcw size={15} /> Restart <kbd>Tab</kbd>
            </button>
            <span className="muted">
              {engine.started ? 'Keep going — your run is live.' : 'Click the words or start typing.'}
            </span>
          </div>
        </section>
      )}
    </>
  )
}
