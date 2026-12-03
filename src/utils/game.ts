import { FRAMES, RANKS } from '../types/game'
import type { Profile } from '../types/game'

export function xpToNextLevel(level: number): number {
  return Math.round(100 * Math.pow(level, 1.4))
}

export function getLevel(xp: number) {
  let level = 1
  let remaining = xp
  while (remaining >= xpToNextLevel(level)) {
    remaining -= xpToNextLevel(level)
    level += 1
  }
  return { level, current: remaining, needed: xpToNextLevel(level) }
}

export function getRank(rating: number) {
  return [...RANKS].reverse().find((rank) => rating >= rank.rating) ?? RANKS[0]
}

export function getFrameIndex(profile: Profile): number {
  let unlocked = 0
  FRAMES.forEach((frame, index) => {
    if (index > 0 && (profile.bench[frame.benchmark] ?? 0) >= 3) {
      unlocked = index
    }
  })
  return unlocked
}

export function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(
    safe % 60,
  ).padStart(2, '0')}`
}

export function calculateWpm(correctCharacters: number, elapsedSeconds: number) {
  if (elapsedSeconds <= 1) return 0
  return Math.round(correctCharacters / 5 / (elapsedSeconds / 60))
}

export function createId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`
}

export function newRoomCode(): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  return Array.from(
    { length: 5 },
    () => alphabet[Math.floor(Math.random() * alphabet.length)],
  ).join('')
}
