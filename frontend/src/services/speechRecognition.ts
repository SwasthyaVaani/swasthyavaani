import { HINDI_LOCALE } from './chatApi'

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
  onstart: (() => void) | null
  onresult: ((event: SpeechResultEvent) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}

type SpeechConstructor = new () => BrowserSpeechRecognition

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

export function createSpeechRecognition() {
  const Recognition = speechConstructor()
  if (!Recognition || !window.isSecureContext) return null
  const recognition = new Recognition()
  recognition.lang = HINDI_LOCALE
  recognition.interimResults = true
  recognition.continuous = false
  recognition.maxAlternatives = 1
  return recognition
}

export type SpeechRecognitionSession = NonNullable<ReturnType<typeof createSpeechRecognition>>

export function recognitionErrorMessage(error: string) {
  const messages: Record<string, string> = {
    'not-allowed': 'माइक की अनुमति नहीं मिली। ब्राउज़र की सेटिंग में अनुमति दें या सवाल टाइप करें।',
    'service-not-allowed': 'ब्राउज़र ने वॉइस सेवा की अनुमति नहीं दी। सवाल टाइप करें।',
    'audio-capture': 'माइक नहीं मिला। माइक जाँचें या सवाल टाइप करें।',
    'no-speech': 'आवाज़ सुनाई नहीं दी। फिर बोलें या सवाल टाइप करें।',
    'network': 'आवाज़ पहचानने की सेवा से संपर्क नहीं हो सका। सवाल टाइप करें।',
    'language-not-supported': 'इस ब्राउज़र में हिन्दी आवाज़ पहचान उपलब्ध नहीं है। सवाल टाइप करें।',
    'aborted': 'आवाज़ पहचान बीच में रुक गई। फिर कोशिश करें या सवाल टाइप करें।',
  }
  return messages[error] ?? 'आवाज़ पहचान शुरू नहीं हो सकी। फिर कोशिश करें या सवाल टाइप करें।'
}
