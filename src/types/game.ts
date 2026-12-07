export type Language = 'en' | 'uz' | 'ru'
export type Difficulty = 'easy' | 'normal' | 'hard'
export type TestMode = 'time' | 'words'
export type Privacy = 'Everyone' | 'Friends' | 'Only me'
export type FriendStatus = 'online' | 'playing' | 'offline'

export interface MatchRecord {
  id: string
  t: number
  k: string
  opp: string
  res: string
  wpm: number
  acc: number
  dr: number
  xp: number
}

export interface Friend {
  n: string
  s: FriendStatus
}

export interface Profile {
  uid: string
  xp: number
  best: number
  tests: number
  races: number
  wins: number
  streak: number
  maxStreak: number
  rating: number
  hist: MatchRecord[]
  bench: Record<number, number>
  selectedFrame: number
  perfect: boolean
  beat: Record<string, number>
  img: string
  sound: boolean
  rm: boolean
  priv: Privacy
  fr: Friend[]
  rq: string[]
  pend: string[]
}

export interface TestSettings {
  mode: TestMode
  val: number
  lang: Language
  diff: Difficulty
}

export interface RaceSettings {
  limit: number
  len: number
  mode: TestMode
  duration: 30 | 60 | 90
  bots: number
  lang: Language
  diff: Difficulty
  ranked: boolean
}

export interface RacePlayer {
  id: string
  n: string
  me: boolean
  bot: boolean
  avatarUrl?: string | null
  ready: boolean
  frame: number
  progress: number
  wpm: number
  accuracy: number
  errors: number
  finishTime: number | null
  targetWpm: number
  place?: number | null
  xpEarned?: number
  ratingChange?: number
}

export interface RaceResult {
  players: RacePlayer[]
  winner: boolean
  place: number
  xp: number
  ratingChange: number
  elapsed: number
  settings: RaceSettings
}

export interface Achievement {
  name: string
  description: string
  unlocked: (profile: Profile) => boolean
  color: string
}

export const DEFAULT_PROFILE: Profile = {
  uid: '',
  xp: 0,
  best: 0,
  tests: 0,
  races: 0,
  wins: 0,
  streak: 0,
  maxStreak: 0,
  rating: 800,
  hist: [],
  bench: {},
  selectedFrame: 0,
  perfect: false,
  beat: {},
  img: '',
  sound: false,
  rm: false,
  priv: 'Everyone',
  fr: [],
  rq: [],
  pend: [],
}

export const FRAMES = [
  { name: 'Default', benchmark: 0, color: '#343a40' },
  { name: 'Bronze', benchmark: 20, color: '#cd7f32' },
  { name: 'Silver', benchmark: 40, color: '#c0c8d0' },
  { name: 'Gold', benchmark: 60, color: '#e8c24a' },
  { name: 'Diamond', benchmark: 80, color: '#7fe0ff' },
  { name: 'Crown', benchmark: 105, color: '#f3aa4e' },
  { name: 'Conqueror', benchmark: 130, color: '#ff654f' },
] as const

export const RANKS = [
  { name: 'Bronze', rating: 0, color: '#cd7f32' },
  { name: 'Silver', rating: 900, color: '#c0c8d0' },
  { name: 'Gold', rating: 1100, color: '#e8c24a' },
  { name: 'Platinum', rating: 1300, color: '#6ce8c0' },
  { name: 'Diamond', rating: 1500, color: '#7fe0ff' },
  { name: 'Master', rating: 1700, color: '#b58ce8' },
] as const

export const BOT_NAMES = [
  'Bot Alpha',
  'Bot Bravo',
  'Bot Charlie',
  'Bot Delta',
  'Bot Echo',
] as const

export const CAR_COLORS = [
  '#b6f34a',
  '#e9ecef',
  '#e34b55',
  '#4d83ff',
  '#e8a86c',
  '#b58ce8',
] as const
