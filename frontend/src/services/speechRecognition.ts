import { LANGUAGES } from '../preferences/config'
import type { ConversationLanguage, UiLanguage } from '../preferences/config'

interface SpeechResult {
  isFinal: boolean
  0: { transcript: string }
}

interface SpeechResultEvent {
  results: ArrayLike<SpeechResult>
  resultIndex: number
}

interface BrowserSpeechRecognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  processLocally?: boolean
  onstart: (() => void) | null
  onresult: ((event: SpeechResultEvent) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start(audioTrack?: MediaStreamTrack): void
  stop(): void
  abort(): void
}

interface SpeechConstructor {
  new (): BrowserSpeechRecognition
  available?(options: { langs: string[]; processLocally: boolean }): Promise<string>
}

function speechConstructor() {
  const browser = window as Window & {
    SpeechRecognition?: SpeechConstructor
    webkitSpeechRecognition?: SpeechConstructor
  }
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition
}

export function canRecognizeSpeech() {
  return window.isSecureContext && Boolean(speechConstructor())
}

export async function hasLocalRecognition(language: ConversationLanguage) {
  try {
    // Chromium's remote availability check can resolve "available" without
    // checking the requested language. A positive on-device result is reliable.
    const status = await speechConstructor()?.available?.({
      langs: [LANGUAGES[language].locale],
      processLocally: true,
    })
    return status === 'available'
  } catch {
    return false
  }
}

export function createSpeechRecognition(language: ConversationLanguage, preferLocal: boolean) {
  const Recognition = speechConstructor()
  if (!Recognition || !window.isSecureContext) return null
  const recognition = new Recognition()
  recognition.lang = LANGUAGES[language].locale
  if (preferLocal && 'processLocally' in recognition) recognition.processLocally = true
  recognition.interimResults = true
  recognition.continuous = false
  recognition.maxAlternatives = 1
  return recognition
}

export type SpeechRecognitionSession = NonNullable<ReturnType<typeof createSpeechRecognition>>

export function requestMicrophoneTrack() {
  // Newer recognizers share the same capture track used by the browser permission flow.
  // Older implementations still open the microphone when start() is called directly.
  if (typeof speechConstructor()?.available !== 'function' || !navigator.mediaDevices?.getUserMedia) return
  return navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
    const [track] = stream.getAudioTracks()
    if (!track) {
      stream.getTracks().forEach((mediaTrack) => mediaTrack.stop())
      throw new DOMException('No audio track', 'NotFoundError')
    }
    return track
  })
}

const microphoneErrors: Record<string, string> = {
  NotAllowedError: 'not-allowed',
  NotFoundError: 'audio-capture',
  NotReadableError: 'audio-capture',
  AbortError: 'aborted',
  SecurityError: 'not-allowed',
}

export function microphoneErrorCode(error: unknown) {
  return error instanceof Error && Object.hasOwn(microphoneErrors, error.name)
    ? microphoneErrors[error.name] : 'start-failed'
}

const messages = {
  'not-allowed': {
    en: 'Microphone permission was denied. Allow it in your browser settings or type your question.',
    hi: 'माइक की अनुमति नहीं मिली। ब्राउज़र की सेटिंग में अनुमति दें या सवाल टाइप करें।',
  },
  'service-not-allowed': {
    en: 'The browser blocked the speech service. Type your question to continue.',
    hi: 'ब्राउज़र ने वॉइस सेवा की अनुमति नहीं दी। सवाल टाइप करें।',
  },
  'audio-capture': {
    en: 'A microphone could not be accessed. Check the microphone or type your question.',
    hi: 'माइक इस्तेमाल नहीं हो सका। माइक जाँचें या सवाल टाइप करें।',
  },
  'no-speech': {
    en: 'No words were recognized. Try speaking again or type your question.',
    hi: 'कोई शब्द पहचाना नहीं गया। फिर बोलें या सवाल टाइप करें।',
  },
  network: {
    en: 'The speech recognition service could not be reached. Try again or type your question.',
    hi: 'आवाज़ पहचानने की सेवा से संपर्क नहीं हो सका। फिर कोशिश करें या सवाल टाइप करें।',
  },
  'language-not-supported': {
    en: 'This browser’s speech service does not support the selected conversation language. Type your question.',
    hi: 'इस ब्राउज़र की आवाज़ पहचान सेवा चुनी गई बातचीत की भाषा का समर्थन नहीं करती। सवाल टाइप करें।',
  },
  aborted: {
    en: 'Speech recognition stopped unexpectedly. Try again or type your question.',
    hi: 'आवाज़ पहचान बीच में रुक गई। फिर कोशिश करें या सवाल टाइप करें।',
  },
  'permission-timeout': {
    en: 'The microphone permission request timed out. Try again or type your question.',
    hi: 'माइक की अनुमति का इंतज़ार पूरा हुआ। फिर कोशिश करें या सवाल टाइप करें।',
  },
  'start-failed': {
    en: 'Speech recognition could not start. Try again or type your question.',
    hi: 'आवाज़ पहचान शुरू नहीं हो सकी। फिर कोशिश करें या सवाल टाइप करें।',
  },
} satisfies Record<string, Record<UiLanguage, string>>

export function recognitionErrorMessage(error: string, uiLanguage: UiLanguage) {
  const key = Object.hasOwn(messages, error) ? error as keyof typeof messages : 'start-failed'
  return messages[key][uiLanguage]
}
