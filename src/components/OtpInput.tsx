import { useEffect, useRef } from 'react'
import type { ClipboardEvent, KeyboardEvent } from 'react'

export interface OtpInputProps {
  value: string
  onChange: (value: string) => void
  length?: number
  disabled?: boolean
  autoFocus?: boolean
  label?: string
}

/** Six-box numeric code input with paste distribution and keyboard navigation. */
export function OtpInput({
  value,
  onChange,
  length = 6,
  disabled = false,
  autoFocus = false,
  label = 'Verification code',
}: OtpInputProps) {
  const inputs = useRef<Array<HTMLInputElement | null>>([])
  const digits = Array.from({ length }, (_, index) => value[index] ?? '')

  useEffect(() => {
    if (autoFocus && !disabled) inputs.current[0]?.focus()
  }, [autoFocus, disabled])

  const focusInput = (index: number) => {
    const target = inputs.current[Math.max(0, Math.min(length - 1, index))]
    target?.focus()
    target?.select()
  }

  const distribute = (raw: string, startIndex: number) => {
    const incoming = raw.replace(/\D/g, '')
    if (!incoming) return
    const next = digits.slice()
    const from = incoming.length >= length ? 0 : startIndex
    for (let offset = 0; offset < incoming.length && from + offset < length; offset += 1) {
      next[from + offset] = incoming[offset]
    }
    const result = next.join('')
    onChange(result)
    const lastFilled = Math.min(from + incoming.length, length - 1)
    focusInput(lastFilled)
  }

  const handleChange = (index: number, raw: string) => {
    const incoming = raw.replace(/\D/g, '')
    if (incoming.length > 1) {
      distribute(incoming, index)
      return
    }
    const next = digits.slice()
    next[index] = incoming
    const result = next.join('')
    onChange(result)
    if (incoming && index < length - 1) focusInput(index + 1)
  }

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>, index: number) => {
    const pasted = event.clipboardData.getData('text')
    if (!/\d/.test(pasted)) return
    event.preventDefault()
    distribute(pasted, index)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>, index: number) => {
    if (event.key === 'Backspace') {
      event.preventDefault()
      const next = digits.slice()
      if (next[index]) {
        next[index] = ''
      } else if (index > 0) {
        next[index - 1] = ''
        focusInput(index - 1)
      }
      onChange(next.join(''))
      return
    }
    if (event.key === 'Delete') {
      event.preventDefault()
      const next = digits.slice()
      next[index] = ''
      onChange(next.join(''))
      return
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      focusInput(index - 1)
      return
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      focusInput(index + 1)
      return
    }
    if (event.key === 'Home') {
      event.preventDefault()
      focusInput(0)
      return
    }
    if (event.key === 'End') {
      event.preventDefault()
      focusInput(length - 1)
    }
  }

  return (
    <div className="auth-otp" role="group" aria-label={label}>
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(element) => { inputs.current[index] = element }}
          className="auth-otp-box"
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          value={digit}
          disabled={disabled}
          aria-label={`${label}, digit ${index + 1} of ${length}`}
          onChange={(event) => handleChange(index, event.target.value)}
          onPaste={(event) => handlePaste(event, index)}
          onKeyDown={(event) => handleKeyDown(event, index)}
          onFocus={(event) => event.target.select()}
        />
      ))}
    </div>
  )
}
