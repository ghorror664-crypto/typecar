import { useEffect } from 'react'
import { Sparkles, X } from 'lucide-react'
import { Avatar } from './Avatar'
import { FRAMES } from '../types/game'

export function FrameUnlockCelebration({
  frameIndexes,
  onClose,
}: {
  frameIndexes: number[]
  onClose: () => void
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const frames = frameIndexes
    .map((index) => FRAMES[index])
    .filter((frame) => frame !== undefined)
  if (!frames.length) return null

  return (
    <div className="frame-unlock-backdrop">
      <section
        className="frame-unlock-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="frame-unlock-title"
      >
        <button
          type="button"
          className="frame-unlock-close"
          onClick={onClose}
          aria-label="Close frame unlocked dialog"
        >
          <X size={18} />
        </button>
        <div className="frame-unlock-sparkle"><Sparkles size={24} /></div>
        <span className="eyebrow">NEW REWARD</span>
        <h2 id="frame-unlock-title">
          {frames.length === 1 ? 'Frame unlocked!' : `${frames.length} frames unlocked!`}
        </h2>
        <p className="muted small">A verified run earned you a new avatar frame.</p>
        <div className="frame-unlock-items">
          {frames.map((frame) => {
            const index = FRAMES.indexOf(frame)
            return (
              <div className={`frame-unlock-item frame-unlock-tier-${index}`} key={frame.name}>
                <Avatar name="You" frame={index} size={82} />
                <strong>{frame.name}</strong>
                <span>{frame.benchmark} WPM</span>
              </div>
            )
          })}
        </div>
        <button type="button" className="button button-primary" onClick={onClose}>
          Awesome
        </button>
      </section>
    </div>
  )
}
