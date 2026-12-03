import { createContext } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import type { Profile } from '../types/game'

export interface AppContextValue {
  profile: Profile
  setProfile: Dispatch<SetStateAction<Profile>>
  toast: (message: string) => void
}

export const AppContext = createContext<AppContextValue | null>(null)
