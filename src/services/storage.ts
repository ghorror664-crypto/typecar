import { DEFAULT_PROFILE, FRAMES } from '../types/game'
import type { MatchRecord, Profile } from '../types/game'

const STORAGE_KEY = 'tr'
const STORAGE_VERSION = '4'
const ACCOUNT_MIGRATION_KEY = 'tr:account-profile-migration'

function makeDefaultProfile(): Profile {
  return {
    ...DEFAULT_PROFILE,
    uid: Math.random().toString(36).slice(2, 8),
    hist: [],
    bench: {},
    beat: {},
    fr: [],
    rq: [],
    pend: [],
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isMatchRecord(value: unknown): value is MatchRecord {
  if (!isRecord(value)) return false
  return typeof value.id === 'string'
    && typeof value.t === 'number'
    && typeof value.k === 'string'
    && typeof value.opp === 'string'
    && typeof value.res === 'string'
    && typeof value.wpm === 'number'
    && typeof value.acc === 'number'
    && typeof value.dr === 'number'
    && typeof value.xp === 'number'
}

function numberMap(value: unknown, fallback: Record<string, number>): Record<string, number> {
  if (!isRecord(value)) return fallback
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, number] =>
      typeof entry[1] === 'number' && Number.isFinite(entry[1])),
  )
}

export function normalizeProfile(value: unknown, fallback = makeDefaultProfile()): Profile {
  if (!isRecord(value)) return fallback
  const bench = { ...numberMap(value.bench, fallback.bench) }
  const hasNewFrameProgress = [20, 40, 60, 80, 105].some((benchmark) =>
    Object.prototype.hasOwnProperty.call(bench, benchmark),
  )
  if (!hasNewFrameProgress) {
    const legacyBenchmarks = [30, 50, 70, 100]
    legacyBenchmarks.forEach((benchmark, index) => {
      const progress = bench[benchmark]
      if (typeof progress === 'number') {
        const newBenchmark = FRAMES[index + 1].benchmark
        bench[newBenchmark] = Math.max(bench[newBenchmark] ?? 0, progress)
      }
    })
  }

  const highestUnlockedFrame = FRAMES.reduce((highest, frame, index) =>
    index > 0 && (bench[frame.benchmark] ?? 0) >= 3 ? index : highest, 0)
  const requestedFrame = typeof value.selectedFrame === 'number'
    && Number.isInteger(value.selectedFrame)
    && value.selectedFrame >= 0
    && value.selectedFrame < FRAMES.length
    ? value.selectedFrame
    : highestUnlockedFrame
  const selectedFrame = requestedFrame === 0
    || (bench[FRAMES[requestedFrame].benchmark] ?? 0) >= 3
    ? requestedFrame
    : highestUnlockedFrame
  const friends = Array.isArray(value.fr)
    ? value.fr.filter((friend): friend is Profile['fr'][number] => isRecord(friend)
      && typeof friend.n === 'string'
      && (friend.s === 'online' || friend.s === 'playing' || friend.s === 'offline'))
    : fallback.fr
  const privacy = value.priv === 'Everyone' || value.priv === 'Friends' || value.priv === 'Only me'
    ? value.priv
    : fallback.priv

  return {
    uid: typeof value.uid === 'string' ? value.uid : fallback.uid,
    xp: typeof value.xp === 'number' && Number.isFinite(value.xp) ? value.xp : fallback.xp,
    best: typeof value.best === 'number' && Number.isFinite(value.best) ? value.best : fallback.best,
    tests: typeof value.tests === 'number' && Number.isFinite(value.tests) ? value.tests : fallback.tests,
    races: typeof value.races === 'number' && Number.isFinite(value.races) ? value.races : fallback.races,
    wins: typeof value.wins === 'number' && Number.isFinite(value.wins) ? value.wins : fallback.wins,
    streak: typeof value.streak === 'number' && Number.isFinite(value.streak) ? value.streak : fallback.streak,
    maxStreak: typeof value.maxStreak === 'number' && Number.isFinite(value.maxStreak)
      ? value.maxStreak
      : fallback.maxStreak,
    rating: typeof value.rating === 'number' && Number.isFinite(value.rating) ? value.rating : fallback.rating,
    hist: Array.isArray(value.hist) ? value.hist.filter(isMatchRecord) : fallback.hist,
    bench,
    selectedFrame,
    perfect: typeof value.perfect === 'boolean' ? value.perfect : fallback.perfect,
    beat: numberMap(value.beat, fallback.beat),
    img: typeof value.img === 'string' ? value.img : fallback.img,
    sound: typeof value.sound === 'boolean' ? value.sound : fallback.sound,
    rm: typeof value.rm === 'boolean' ? value.rm : fallback.rm,
    priv: privacy,
    fr: friends,
    rq: Array.isArray(value.rq) ? value.rq.filter((item): item is string => typeof item === 'string') : fallback.rq,
    pend: Array.isArray(value.pend)
      ? value.pend.filter((item): item is string => typeof item === 'string')
      : fallback.pend,
  }
}

function versionKey(storageKey: string): string {
  return storageKey === STORAGE_KEY ? 'trv' : `${storageKey}:version`
}

export function userProfileStorageKey(userId: string): string {
  return `${STORAGE_KEY}:user:${userId}`
}

export function loadAccountProfile(userId: string): Profile {
  const accountKey = userProfileStorageKey(userId)
  try {
    if (localStorage.getItem(accountKey) !== null) return loadProfile(accountKey)
    if (localStorage.getItem(ACCOUNT_MIGRATION_KEY) === null) return loadProfile()
  } catch (error) {
    console.warn('TypeRace could not inspect account profile migration state.', error)
  }
  return loadProfile(accountKey)
}

export function markAccountProfileMigrated(userId: string): void {
  try {
    localStorage.setItem(ACCOUNT_MIGRATION_KEY, userId)
  } catch (error) {
    console.warn('TypeRace could not save account profile migration state.', error)
  }
}

export function loadProfile(storageKey = STORAGE_KEY): Profile {
  try {
    const storedVersionKey = versionKey(storageKey)
    if (localStorage.getItem(storedVersionKey) !== STORAGE_VERSION) {
      localStorage.removeItem(storageKey)
      localStorage.setItem(storedVersionKey, STORAGE_VERSION)
    }
    const stored = localStorage.getItem(storageKey)
    const profile = stored ? normalizeProfile(JSON.parse(stored)) : makeDefaultProfile()
    profile.uid ||= Math.random().toString(36).slice(2, 8)
    return profile
  } catch (error) {
    console.warn('TypeRace could not load saved profile data.', error)
    return makeDefaultProfile()
  }
}

export function saveProfile(profile: Profile, storageKey = STORAGE_KEY): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(profile))
    localStorage.setItem(versionKey(storageKey), STORAGE_VERSION)
  } catch (error) {
    console.error('TypeRace could not save profile data.', error)
  }
}

export function recordMatch(
  profile: Profile,
  match: Omit<MatchRecord, 'id' | 't'>,
): Profile {
  return {
    ...profile,
    hist: [{ ...match, id: `${Date.now()}-${Math.random()}`, t: Date.now() }, ...profile.hist].slice(
      0,
      50,
    ),
  }
}
