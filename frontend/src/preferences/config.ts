export const LANGUAGES = {
  en: { label: 'English', locale: 'en-IN' },
  hi: { label: 'हिन्दी', locale: 'hi-IN' },
  bho: { label: 'भोजपुरी', locale: 'bho' },
  mag: { label: 'मगही', locale: 'mag' },
} as const

export type ConversationLanguage = keyof typeof LANGUAGES

export const UI_LANGUAGES = {
  en: 'English',
  hi: 'हिन्दी',
} as const

export type UiLanguage = keyof typeof UI_LANGUAGES
export const THEME_MODES = ['light', 'dark', 'system'] as const
export type ThemeMode = typeof THEME_MODES[number]

export const PALETTES = {
  emerald: { en: 'Clinical Emerald', hi: 'क्लिनिकल एमराल्ड', colors: ['#23664e', '#8dbfa8', '#e0f0e7'] },
  ocean: { en: 'Ocean Blue', hi: 'ओशन ब्लू', colors: ['#245b82', '#84b7d0', '#dcecf4'] },
  indigo: { en: 'Lavender Indigo', hi: 'लैवेंडर इंडिगो', colors: ['#5a4690', '#aa9ed3', '#ebe4f9'] },
  terracotta: { en: 'Warm Terracotta', hi: 'वॉर्म टेराकोटा', colors: ['#9c4e37', '#d89781', '#f8e3d8'] },
} as const

export type Palette = keyof typeof PALETTES
export type TextSize = 'normal' | 'large'

export interface Preferences {
  uiLanguage: UiLanguage
  conversationLanguage: ConversationLanguage
  theme: ThemeMode
  palette: Palette
  reducedMotion: boolean
  textSize: TextSize
  highContrast: boolean
  preferredVoices: Partial<Record<ConversationLanguage, string>>
  allowHindiApproximation: boolean
}

export const PREFERENCES_KEY = 'swasthyavaani.preferences.v1'

export const DEFAULT_PREFERENCES: Preferences = {
  uiLanguage: 'en',
  conversationLanguage: 'hi',
  theme: 'system',
  palette: 'emerald',
  reducedMotion: false,
  textSize: 'normal',
  highContrast: false,
  preferredVoices: {},
  allowHindiApproximation: false,
}

export function isConversationLanguage(value: unknown): value is ConversationLanguage {
  return typeof value === 'string' && Object.hasOwn(LANGUAGES, value)
}

export function isUiLanguage(value: unknown): value is UiLanguage {
  return typeof value === 'string' && Object.hasOwn(UI_LANGUAGES, value)
}

function isPalette(value: unknown): value is Palette {
  return typeof value === 'string' && Object.hasOwn(PALETTES, value)
}

export function readPreferences(): Preferences {
  try {
    const raw = localStorage.getItem(PREFERENCES_KEY)
    if (!raw) return DEFAULT_PREFERENCES
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object') return DEFAULT_PREFERENCES
    const stored = value as Partial<Preferences>
    const preferredVoices: Preferences['preferredVoices'] = {}
    for (const language of Object.keys(LANGUAGES).filter(isConversationLanguage)) {
      const voice = stored.preferredVoices?.[language]
      if (typeof voice === 'string' && voice.length <= 250) preferredVoices[language] = voice
    }
    return {
      uiLanguage: isUiLanguage(stored.uiLanguage) ? stored.uiLanguage : DEFAULT_PREFERENCES.uiLanguage,
      conversationLanguage: isConversationLanguage(stored.conversationLanguage)
        ? stored.conversationLanguage
        : DEFAULT_PREFERENCES.conversationLanguage,
      theme: stored.theme && THEME_MODES.includes(stored.theme) ? stored.theme : DEFAULT_PREFERENCES.theme,
      palette: isPalette(stored.palette) ? stored.palette : DEFAULT_PREFERENCES.palette,
      reducedMotion: stored.reducedMotion === true,
      textSize: stored.textSize === 'large' ? 'large' : DEFAULT_PREFERENCES.textSize,
      highContrast: stored.highContrast === true,
      preferredVoices,
      allowHindiApproximation: stored.allowHindiApproximation === true,
    }
  } catch {
    return DEFAULT_PREFERENCES
  }
}
