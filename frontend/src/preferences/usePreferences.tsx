import { MotionConfig } from 'framer-motion'
import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { DEFAULT_PREFERENCES, PREFERENCES_KEY, readPreferences } from './config'
import type { Preferences } from './config'

interface PreferencesContextValue {
  preferences: Preferences
  updatePreferences: (updates: Partial<Preferences>) => void
  resetPreferences: () => void
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null)

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(readPreferences)

  useLayoutEffect(() => {
    const root = document.documentElement
    const system = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      root.dataset.theme = preferences.theme === 'system' ? (system.matches ? 'dark' : 'light') : preferences.theme
    }
    applyTheme()
    if (preferences.theme === 'system') system.addEventListener('change', applyTheme)
    root.dataset.palette = preferences.palette
    root.dataset.textSize = preferences.textSize
    root.dataset.motion = preferences.reducedMotion ? 'reduce' : 'system'
    root.dataset.contrast = preferences.highContrast ? 'high' : 'normal'
    root.lang = preferences.uiLanguage
    try {
      localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences))
    } catch {
      // The settings remain usable in this tab when storage is blocked.
    }
    return () => system.removeEventListener('change', applyTheme)
  }, [preferences])

  const updatePreferences = useCallback((updates: Partial<Preferences>) => {
    setPreferences((current) => ({ ...current, ...updates }))
  }, [])
  const resetPreferences = useCallback(() => setPreferences(DEFAULT_PREFERENCES), [])
  const value = useMemo(() => ({ preferences, updatePreferences, resetPreferences }),
    [preferences, updatePreferences, resetPreferences])

  return (
    <PreferencesContext.Provider value={value}>
      <MotionConfig reducedMotion={preferences.reducedMotion ? 'always' : 'user'}>
        {children}
      </MotionConfig>
    </PreferencesContext.Provider>
  )
}

export function usePreferences() {
  const context = useContext(PreferencesContext)
  if (!context) throw new Error('PreferencesProvider is required')
  return context
}
