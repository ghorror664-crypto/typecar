import { useEffect, useRef } from 'react'

export function TypingText({
  text,
  statuses,
  cursor,
  race = false,
  scrollWithCursor = true,
}: {
  text: string
  statuses: number[]
  cursor: number
  race?: boolean
  scrollWithCursor?: boolean
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const cursorRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!scrollWithCursor) return
    const container = containerRef.current
    const current = cursorRef.current
    if (!container || !current) return
    const top = current.offsetTop
    if (top < container.scrollTop || top > container.scrollTop + container.clientHeight - 60) {
      container.scrollTo({ top: Math.max(0, top - 48), behavior: 'smooth' })
    }
  }, [cursor, scrollWithCursor])

  return (
    <div
      ref={containerRef}
      className={`typing-text ${race ? 'typing-race' : ''} ${
        scrollWithCursor ? '' : 'typing-static'
      }`}
      tabIndex={0}
      aria-label="Typing passage. Type the displayed text to begin."
      onClick={(event) => event.currentTarget.focus()}
    >
      {Array.from(text).map((character, index) => (
        <span
          key={`${index}-${character}`}
          ref={index === cursor ? cursorRef : undefined}
          className={`${statuses[index] === 1 ? 'typed-correct' : ''} ${
            statuses[index] === 2 ? 'typed-error' : ''
          } ${index === cursor ? 'typing-cursor' : ''}`}
        >
          {character}
        </span>
      ))}
    </div>
  )
}
