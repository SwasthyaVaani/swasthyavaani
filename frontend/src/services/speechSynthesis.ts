import { HINDI_LOCALE } from './chatApi'

function voiceLanguage(voice: SpeechSynthesisVoice) {
  return voice.lang.toLowerCase().replaceAll('_', '-')
}

export function findHindiVoice() {
  const voices = window.speechSynthesis?.getVoices() ?? []
  const hindi = voices.filter((voice) => /^hi(?:-|$)/.test(voiceLanguage(voice)))
  const locale = HINDI_LOCALE.toLowerCase()
  return hindi.find((voice) => voiceLanguage(voice) === locale && voice.localService)
    ?? hindi.find((voice) => voiceLanguage(voice) === locale)
    ?? hindi.find((voice) => voice.localService)
    ?? hindi[0]
}

export function createHindiUtterance(text: string) {
  const voice = findHindiVoice()
  if (!voice || typeof SpeechSynthesisUtterance === 'undefined') return null
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.voice = voice
  utterance.lang = voice.lang
  utterance.rate = 0.92
  return utterance
}
