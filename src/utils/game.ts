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

const PROFILE_FRAME_IDS = ['default', 'bronze', 'silver', 'gold', 'diamond', 'royal', 'inferno'] as const

export function getProfileFrameId(frameIndex: number): string | null {
  return PROFILE_FRAME_IDS[frameIndex] ?? null
}

export function getProfileFrameIndex(frameId: string | null): number | null {
  if (frameId === null) return 0
  const normalized = frameId.trim().toLowerCase().replace(/[^a-z0-9]/g, '')
  const aliases: Record<string, number> = {
    default: 0,
    frame0: 0,
    bronze: 1,
    bronzahalqa: 1,
    bronzeframe: 1,
    framebronze: 1,
    frame1: 1,
    silver: 2,
    kumushpolat: 2,
    silverframe: 2,
    framesilver: 2,
    frame2: 2,
    gold: 3,
    oltinqirra: 3,
    goldframe: 3,
    framegold: 3,
    frame3: 3,
    diamond: 4,
    olmosqalqon: 4,
    diamondframe: 4,
    framediamond: 4,
    frame4: 4,
    royal: 5,
    crown: 5,
    qirolliktoji: 5,
    royalframe: 5,
    frameroyal: 5,
    frame5: 5,
    inferno: 6,
    conqueror: 6,
    olovlifeniks: 6,
    infernoframe: 6,
    frameinferno: 6,
    frame6: 6,
  }
  return aliases[normalized] ?? null
}

export function getFrameIndex(profile: Profile): number {
  return FRAMES[profile.selectedFrame] ? profile.selectedFrame : 0
}

export function recordVerifiedFrameRun(
  profile: Profile,
  wpm: number,
): { bench: Profile['bench']; unlockedFrames: number[] } {
  const bench = { ...profile.bench }
  const unlockedFrames: number[] = []

  FRAMES.forEach((frame, index) => {
    if (index === 0 || wpm < frame.benchmark) return
    const previous = bench[frame.benchmark] ?? 0
    const completed = Math.min(3, previous + 1)
    bench[frame.benchmark] = completed
    if (previous < 3 && completed === 3) unlockedFrames.push(index)
  })

  return { bench, unlockedFrames }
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
