import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ConversationLanguage, UiLanguage } from '../preferences/config'
import {
  canRecognizeSpeech, createSpeechRecognition, hasLocalRecognition, microphoneErrorCode,
  recognitionErrorMessage, requestMicrophoneTrack,
} from '../services/speechRecognition'
import type { SpeechRecognitionSession } from '../services/speechRecognition'
import { compatibleVoices, createUtterance, getBrowserVoices, playbackErrorMessage } from '../services/speechSynthesis'
import type { PlaybackError, VoiceOption } from '../services/speechSynthesis'

type RecognitionState = 'idle' | 'requesting' | 'listening' | 'processing' | 'ready'
  | 'error' | 'unsupported' | 'checking-language' | 'unsupported-language' | 'permission-denied'
type RecognitionSupport = 'available' | 'checking' | 'unverified' | 'unsupported' | 'unavailable'
type PlaybackState = 'idle' | 'starting' | 'speaking' | 'paused' | 'completed' | 'error' | 'unavailable'

interface VoiceOptions {
  language: ConversationLanguage
  uiLanguage: UiLanguage
  onTranscript: (text: string) => void
  onFinal?: () => void
  preferredVoice?: string
  allowHindiApproximation: boolean
}

interface Capture {
  session: SpeechRecognitionSession
  language: ConversationLanguage
  startedAt: number | null
  timer?: number
  track?: MediaStreamTrack
}

interface Playback {
  utterance: SpeechSynthesisUtterance
  isApproximation: boolean
}

function disposeCapture(capture: Capture, abort: boolean) {
  window.clearTimeout(capture.timer)
  const { session } = capture
  session.onstart = null
  session.onresult = null
  session.onerror = null
  session.onend = null
  try {
    if (abort) session.abort()
  } finally {
    capture.track?.stop()
  }
}

function cancelPlayback() {
  const synthesis = window.speechSynthesis
  synthesis?.cancel()
  // The queue stays paused after cancel in browsers that implement pause.
  if (synthesis?.paused) synthesis.resume()
}

export function useVoice(options: VoiceOptions) {
  const { language, uiLanguage, allowHindiApproximation, preferredVoice } = options
  const callbacks = useRef(options)
  const capture = useRef<Capture | null>(null)
  const playback = useRef<Playback | null>(null)
  const playbackTimer = useRef<number | undefined>(undefined)
  const [recognitionState, setRecognitionState] = useState<RecognitionState>(() => canRecognizeSpeech() ? 'idle' : 'unsupported')
  const [recognitionError, setRecognitionError] = useState<string | null>(null)
  const [localRecognition, setLocalRecognition] = useState<Partial<Record<ConversationLanguage, boolean>>>({})
  const [recognitionResults, setRecognitionResults] = useState<Partial<Record<ConversationLanguage, RecognitionSupport>>>({})
  const [partial, setPartial] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const [speakingId, setSpeakingId] = useState<string | null>(null)
  const [browserVoices, setBrowserVoices] = useState(getBrowserVoices)
  const [playbackState, setPlaybackState] = useState<PlaybackState>('idle')
  const [playbackError, setPlaybackError] = useState<PlaybackError | null>(null)

  // Some remote engines accept a dialect tag and still return an unrelated transcript.
  const requiresLocal = language === 'bho' || language === 'mag'
  const localSupport = localRecognition[language]
  let recognitionSupport: RecognitionSupport = 'unavailable'
  if (canRecognizeSpeech()) {
    recognitionSupport = recognitionResults[language] ?? 'unverified'
    if (requiresLocal && localSupport !== true) {
      recognitionSupport = localSupport === undefined ? 'checking' : 'unsupported'
    } else if (!recognitionResults[language] && localSupport) {
      recognitionSupport = 'available'
    }
  }
  let currentRecognitionState = recognitionState
  if (recognitionState === 'idle') {
    if (recognitionSupport === 'checking') currentRecognitionState = 'checking-language'
    if (recognitionSupport === 'unsupported') currentRecognitionState = 'unsupported-language'
  }
  const voiceChoice = compatibleVoices(browserVoices, language, allowHindiApproximation)
  const voices: VoiceOption[] = voiceChoice.voices.map((voice) => ({
    uri: voice.voiceURI,
    name: voice.name,
    lang: voice.lang,
    isApproximation: voiceChoice.kind === 'approximation',
  }))
  const canPause = typeof window.speechSynthesis?.pause === 'function'
    && typeof window.speechSynthesis.resume === 'function'

  useLayoutEffect(() => { callbacks.current = options }, [options])

  useLayoutEffect(() => {
    const active = capture.current
    if (active) {
      capture.current = null
      disposeCapture(active, true)
    }
    setRecognitionError(null)
    setPartial('')
    setElapsed(0)
    setRecognitionState(canRecognizeSpeech() ? 'idle' : 'unsupported')
  }, [language])

  useEffect(() => {
    if (!canRecognizeSpeech()) return
    let disposed = false
    void hasLocalRecognition(language).then((available) => {
      if (!disposed) setLocalRecognition((current) => ({ ...current, [language]: available }))
    })
    return () => { disposed = true }
  }, [language])

  useEffect(() => {
    const synthesis = window.speechSynthesis
    const updateVoices = () => setBrowserVoices(getBrowserVoices())
    synthesis?.addEventListener('voiceschanged', updateVoices)
    updateVoices()
    return () => {
      synthesis?.removeEventListener('voiceschanged', updateVoices)
      const activeCapture = capture.current
      const activePlayback = playback.current
      capture.current = null
      playback.current = null
      window.clearTimeout(playbackTimer.current)
      if (activeCapture) disposeCapture(activeCapture, true)
      if (activePlayback) cancelPlayback()
    }
  }, [])

  useEffect(() => {
    if (allowHindiApproximation || !playback.current?.isApproximation) return
    playback.current = null
    window.clearTimeout(playbackTimer.current)
    cancelPlayback()
    setSpeakingId(null)
    setPlaybackError(null)
    setPlaybackState('idle')
  }, [allowHindiApproximation])

  useEffect(() => {
    if (recognitionState !== 'listening') return
    const interval = window.setInterval(() => {
      const startedAt = capture.current?.startedAt
      if (startedAt != null) setElapsed(Math.floor((Date.now() - startedAt) / 1000))
    }, 250)
    return () => window.clearInterval(interval)
  }, [recognitionState])

  function stopPlayback() {
    const active = playback.current
    playback.current = null
    window.clearTimeout(playbackTimer.current)
    if (active) cancelPlayback()
    setSpeakingId(null)
    setPlaybackError(null)
    setPlaybackState('idle')
  }

  function resetRecognition() {
    const active = capture.current
    if (active) {
      capture.current = null
      disposeCapture(active, true)
    }
    setRecognitionError(null)
    setPartial('')
    setElapsed(0)
    setRecognitionState(canRecognizeSpeech() ? 'idle' : 'unsupported')
  }

  function failCapture(active: Capture, code: string, abort = true) {
    if (capture.current !== active) return
    capture.current = null
    disposeCapture(active, abort)
    setPartial('')
    setRecognitionError(code)

    if (code === 'language-not-supported') {
      setRecognitionResults((current) => ({ ...current, [active.language]: 'unsupported' }))
      setRecognitionState('unsupported-language')
    } else if (code === 'not-allowed') {
      setRecognitionState('permission-denied')
    } else {
      if (code === 'network' || code === 'service-not-allowed') {
        setRecognitionResults((current) => ({ ...current, [active.language]: 'unavailable' }))
      }
      setRecognitionState('error')
    }
  }

  function start() {
    if (capture.current || recognitionSupport === 'unsupported' || recognitionSupport === 'checking') return
    const session = createSpeechRecognition(language, localSupport === true)
    if (!session) {
      setRecognitionState('unsupported')
      return
    }
    if (requiresLocal && session.processLocally !== true) {
      setRecognitionResults((current) => ({ ...current, [language]: 'unsupported' }))
      setRecognitionState('unsupported-language')
      return
    }
    stopPlayback()
    setElapsed(0)
    setPartial('')
    setRecognitionError(null)
    setRecognitionState('requesting')
    const active: Capture = { session, language, startedAt: null }
    capture.current = active
    let finalText = ''

    session.onstart = () => {
      if (capture.current !== active) return
      active.startedAt = Date.now()
      window.clearTimeout(active.timer)
      setRecognitionState('listening')
    }
    session.onresult = ({ results }) => {
      if (capture.current !== active) return
      const segments = Array.from(results)
      finalText = segments.filter((result) => result.isFinal)
        .map((result) => result[0]?.transcript ?? '').join(' ').trim()
      setPartial(segments.map((result) => result[0]?.transcript ?? '').join(' ').trim())
    }
    session.onerror = ({ error }) => failCapture(active, error, false)
    session.onend = () => {
      if (capture.current !== active) return
      if (!finalText) {
        failCapture(active, 'no-speech', false)
        return
      }
      capture.current = null
      disposeCapture(active, false)
      if (active.startedAt != null) setElapsed(Math.floor((Date.now() - active.startedAt) / 1000))
      setPartial('')
      setRecognitionState('ready')
      setRecognitionResults((current) => ({ ...current, [active.language]: 'available' }))
      if (callbacks.current.language === active.language) {
        callbacks.current.onTranscript(finalText)
        callbacks.current.onFinal?.()
      }
    }
    active.timer = window.setTimeout(() => failCapture(active, 'permission-timeout'), 45000)

    function startSession(track?: MediaStreamTrack) {
      if (capture.current !== active) {
        track?.stop()
        return
      }
      active.track = track
      try {
        if (track) active.session.start(track)
        else active.session.start()
      } catch (failure) {
        failCapture(active, microphoneErrorCode(failure), false)
      }
    }

    const microphone = requestMicrophoneTrack()
    if (microphone) {
      void microphone.then(startSession, (failure) => failCapture(active, microphoneErrorCode(failure), false))
    } else {
      startSession()
    }
  }

  function stop() {
    const active = capture.current
    if (!active || recognitionState === 'processing') return
    if (active.startedAt === null) {
      resetRecognition()
      return
    }
    setElapsed(Math.floor((Date.now() - active.startedAt) / 1000))
    setRecognitionState('processing')
    active.timer = window.setTimeout(() => failCapture(active, 'no-speech'), 6500)
    try {
      active.session.stop()
    } catch {
      failCapture(active, 'aborted')
    }
  }

  function voiceKindFor(answerLanguage: ConversationLanguage) {
    return compatibleVoices(browserVoices, answerLanguage, allowHindiApproximation).kind
  }

  function play(id: string, text: string, answerLanguage = language, voiceUri?: string) {
    stopPlayback()
    // Read the list again on user interaction in case a browser populated it without firing voiceschanged.
    const available = getBrowserVoices()
    setBrowserVoices(available)
    const choice = compatibleVoices(available, answerLanguage, allowHindiApproximation)
    const preference = voiceUri ?? (answerLanguage === language ? preferredVoice : undefined)
    const voice = choice.voices.find((candidate) => candidate.voiceURI === preference) ?? choice.voices[0]
    if (!voice) {
      setPlaybackState('unavailable')
      setPlaybackError('missing-voice')
      return
    }
    const next = createUtterance(text, voice)
    const active: Playback = { utterance: next, isApproximation: choice.kind === 'approximation' }
    playback.current = active
    setSpeakingId(id)
    setPlaybackState('starting')

    const finish = (state: PlaybackState) => {
      if (playback.current !== active) return
      playback.current = null
      window.clearTimeout(playbackTimer.current)
      setSpeakingId(null)
      setPlaybackState(state)
      if (state === 'error') setPlaybackError('failed')
    }
    next.onstart = () => {
      if (playback.current !== active) return
      window.clearTimeout(playbackTimer.current)
      setPlaybackState('speaking')
    }
    next.onpause = () => {
      if (playback.current === active) setPlaybackState('paused')
    }
    next.onresume = () => {
      if (playback.current === active) setPlaybackState('speaking')
    }
    next.onend = () => finish('completed')
    next.onerror = () => finish('error')
    playbackTimer.current = window.setTimeout(() => {
      finish('error')
      cancelPlayback()
    }, 5500)
    try {
      window.speechSynthesis.speak(next)
    } catch {
      finish('error')
    }
  }

  function pausePlayback() {
    if (!canPause || !playback.current || playbackState !== 'speaking') return
    window.speechSynthesis.pause()
    if (window.speechSynthesis.paused) setPlaybackState('paused')
  }

  function resumePlayback() {
    if (!canPause || !playback.current || playbackState !== 'paused') return
    window.speechSynthesis.resume()
    if (!window.speechSynthesis.paused) setPlaybackState('speaking')
  }

  return {
    recognitionState: currentRecognitionState,
    recognitionError: recognitionError ? recognitionErrorMessage(recognitionError, uiLanguage) : null,
    recognitionSupport, partial, elapsed, start, stop, resetRecognition,
    play, stopPlayback, pausePlayback, resumePlayback, speakingId, playbackState,
    playbackError: playbackError ? playbackErrorMessage(playbackError, uiLanguage) : null,
    voices, voiceKind: voiceChoice.kind, voiceKindFor, canPause, canSpeak: voices.length > 0,
  }
}
