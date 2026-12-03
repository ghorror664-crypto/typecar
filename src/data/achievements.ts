import type { Achievement } from '../types/game'

export const ACHIEVEMENTS: Achievement[] = [
  { name: 'First Race', description: 'Complete a race', unlocked: (profile) => profile.races >= 1, color: '#6cb4e8' },
  { name: 'First Victory', description: 'Win a race', unlocked: (profile) => profile.wins >= 1, color: '#6cb4e8' },
  { name: 'Speedster', description: 'Reach 50 WPM', unlocked: (profile) => profile.best >= 50, color: '#b58ce8' },
  { name: 'Fast Fingers', description: 'Reach 100 WPM', unlocked: (profile) => profile.best >= 100, color: '#e8c24a' },
  { name: 'Perfect', description: 'Earn 100% accuracy', unlocked: (profile) => profile.perfect, color: '#b58ce8' },
  { name: 'Rival', description: 'Beat a friend 10 times', unlocked: (profile) => Math.max(0, ...Object.values(profile.beat)) >= 10, color: '#b58ce8' },
  { name: 'Marathon', description: 'Complete 100 tests', unlocked: (profile) => profile.tests >= 100, color: '#6cb4e8' },
  { name: 'Unstoppable', description: 'Win 10 races in a row', unlocked: (profile) => profile.maxStreak >= 10, color: '#e8c24a' },
]
