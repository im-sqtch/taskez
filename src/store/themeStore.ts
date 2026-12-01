import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// 'game' só é oferecido (e só vale) para quem tem o modo game ligado; ver App.
export type Theme = 'dark' | 'light' | 'game'

interface ThemeState {
  theme: Theme
  setTheme: (theme: Theme) => void
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      theme: 'dark',
      setTheme: (theme) => set({ theme }),
    }),
    { name: 'taskez-theme' },
  ),
)
