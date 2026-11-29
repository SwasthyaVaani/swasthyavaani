import { LANGUAGES } from '../preferences/config'
import type { ConversationLanguage, UiLanguage } from '../preferences/config'

export type VoiceKind = 'matched' | 'approximation' | 'unavailable'

export interface VoiceOption {
  uri: string
  name: string
  lang: string
  isApproximation: boolean
}

function voiceLanguage(voice: SpeechSynthesisVoice) {
  return voice.lang.toLowerCase().replaceAll('_', '-')
}

function voicesFor(voices: SpeechSynthesisVoice[], language: ConversationLanguage) {
  const locale = LANGUAGES[language].locale.toLowerCase()
  const score = (voice: SpeechSynthesisVoice) => (
    Number(voiceLanguage(voice) !== locale) * 2 + Number(!voice.localService)
  )
  return voices.filter((voice) => voiceLanguage(voice).split('-')[0] === language)
    .sort((first, second) => score(first) - score(second))
}

export function getBrowserVoices() {
  if (typeof SpeechSynthesisUtterance === 'undefined') return []
  return window.speechSynthesis?.getVoices() ?? []
}

export function compatibleVoices(
  voices: SpeechSynthesisVoice[],
  language: ConversationLanguage,
  allowHindiApproximation: boolean,
): { kind: VoiceKind; voices: SpeechSynthesisVoice[] } {
  const matching = voicesFor(voices, language)
  if (matching.length) return { kind: 'matched', voices: matching }
  if (allowHindiApproximation && (language === 'bho' || language === 'mag')) {
    const hindi = voicesFor(voices, 'hi')
    if (hindi.length) return { kind: 'approximation', voices: hindi }
  }
  return { kind: 'unavailable', voices: [] }
}

export function createUtterance(text: string, voice: SpeechSynthesisVoice) {
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.voice = voice
  utterance.lang = voice.lang
  utterance.rate = voiceLanguage(voice).startsWith('en') ? 1 : 0.92
  return utterance
}

const messages = {
  'missing-voice': {
    en: 'This device has no compatible voice for this reply. You can still read the answer.',
    hi: 'इस डिवाइस पर इस जवाब के लिए उपयुक्त आवाज़ उपलब्ध नहीं है। जवाब स्क्रीन पर पढ़ें।',
  },
  failed: {
    en: 'Playback stopped or could not start. Try again or read the reply on screen.',
    hi: 'जवाब पढ़ा नहीं जा सका। फिर कोशिश करें या जवाब स्क्रीन पर पढ़ें।',
  },
} satisfies Record<string, Record<UiLanguage, string>>

export type PlaybackError = keyof typeof messages

export function playbackErrorMessage(error: PlaybackError, uiLanguage: UiLanguage) {
  return messages[error][uiLanguage]
}
