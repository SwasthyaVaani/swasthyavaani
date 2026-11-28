import { useEffect, useRef, useState } from 'react'
import {
  canRecognizeSpeech, createSpeechRecognition, microphoneErrorMessage, recognitionErrorMessage, requestMicrophoneTrack,
} from '../services/speechRecognition'
import type { SpeechRecognitionSession } from '../services/speechRecognition'
import { createHindiUtterance, findHindiVoice } from '../services/speechSynthesis'

type RecognitionState = 'idle' | 'requesting' | 'listening' | 'processing' | 'ready' | 'error' | 'unsupported'
type PlaybackState = 'idle' | 'starting' | 'speaking' | 'completed' | 'error' | 'unavailable'

interface VoiceOptions {
  onTranscript: (text: string) => void
  onFinal?: () => void
}

interface Capture {
  session: SpeechRecognitionSession
  startedAt: number | null
  timer: number | undefined
  track?: MediaStreamTrack
}

const INITIAL_MIC: RecognitionState = canRecognizeSpeech() ? 'idle' : 'unsupported'

function disposeCapture(capture: Capture, abort: boolean) {
  window.clearTimeout(capture.timer)
  const { session } = capture
  session.onstart = null
  session.onresult = null
  session.onerror = null
  session.onend = null
  if (abort) session.abort()
  capture.track?.stop()
}

export function useVoice(options: VoiceOptions) {
  const callbacks = useRef(options)
  const capture = useRef<Capture | null>(null)
  const utterance = useRef<SpeechSynthesisUtterance | null>(null)
  const playbackTimer = useRef<number | undefined>(undefined)
  const [recognitionState, setRecognitionState] = useState<RecognitionState>(INITIAL_MIC)
  const [recognitionError, setRecognitionError] = useState<string | null>(null)
  const [partial, setPartial] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const [speakingId, setSpeakingId] = useState<string | null>(null)
  const [canSpeak, setCanSpeak] = useState(() => Boolean(findHindiVoice()))
  const [playbackState, setPlaybackState] = useState<PlaybackState>('idle')
  const [playbackError, setPlaybackError] = useState<string | null>(null)

  useEffect(() => { callbacks.current = options }, [options])

  useEffect(() => {
    const synth = window.speechSynthesis
    const updateVoices = () => {
      const supported = Boolean(findHindiVoice())
      setCanSpeak(supported)
      setPlaybackState((current) => supported && current === 'unavailable' ? 'idle' : current)
      if (supported) setPlaybackError((current) => current === missingVoice ? null : current)
    }
    synth?.addEventListener('voiceschanged', updateVoices)
    updateVoices()
    return () => {
      synth?.removeEventListener('voiceschanged', updateVoices)
      if (capture.current) disposeCapture(capture.current, true)
      const activeUtterance = utterance.current
      capture.current = null
      utterance.current = null
      window.clearTimeout(playbackTimer.current)
      if (activeUtterance) synth?.cancel()
    }
  }, [])

  useEffect(() => {
    if (recognitionState !== 'listening') return
    const interval = window.setInterval(() => {
      const startedAt = capture.current?.startedAt
      if (startedAt != null) setElapsed(Math.floor((Date.now() - startedAt) / 1000))
    }, 250)
    return () => window.clearInterval(interval)
  }, [recognitionState])

  function stopPlayback() {
    const active = utterance.current
    utterance.current = null
    window.clearTimeout(playbackTimer.current)
    if (active) window.speechSynthesis.cancel()
    setSpeakingId(null)
    setPlaybackError(null)
    setPlaybackState('idle')
  }

  function resetRecognition() {
    if (capture.current) {
      disposeCapture(capture.current, true)
      capture.current = null
    }
    setRecognitionError(null)
    setPartial('')
    setElapsed(0)
    setRecognitionState(canRecognizeSpeech() ? 'idle' : 'unsupported')
  }

  function failCapture(active: Capture, message: string, abort = true) {
    if (capture.current !== active) return
    capture.current = null
    disposeCapture(active, abort)
    setPartial('')
    setRecognitionError(message)
    setRecognitionState('error')
  }

  function start() {
    if (capture.current) return
    const session = createSpeechRecognition()
    if (!session) {
      setRecognitionState('unsupported')
      return
    }
    stopPlayback()
    setElapsed(0)
    setPartial('')
    setRecognitionError(null)
    setRecognitionState('requesting')
    const active: Capture = { session, startedAt: null, timer: undefined }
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
      const utterances = Array.from(results)
      finalText = utterances.filter((result) => result.isFinal).map((result) => result[0].transcript).join(' ').trim()
      setPartial(utterances.map((result) => result[0].transcript).join(' ').trim())
    }
    session.onerror = ({ error }) => failCapture(active, recognitionErrorMessage(error), false)
    session.onend = () => {
      if (capture.current !== active) return
      if (!finalText) {
        failCapture(active, recognitionErrorMessage('no-speech'), false)
        return
      }
      capture.current = null
      disposeCapture(active, false)
      if (active.startedAt != null) setElapsed(Math.floor((Date.now() - active.startedAt) / 1000))
      setPartial('')
      setRecognitionState('ready')
      callbacks.current.onTranscript(finalText)
      callbacks.current.onFinal?.()
    }
    active.timer = window.setTimeout(() => {
      failCapture(active, 'माइक की अनुमति का इंतज़ार पूरा हुआ। फिर कोशिश करें या सवाल टाइप करें।')
    }, 45000)
    function startSession(track?: MediaStreamTrack) {
      if (capture.current !== active) {
        track?.stop()
        return
      }
      active.track = track
      try {
        if (track) active.session.start(track)
        else active.session.start()
      } catch {
        failCapture(active, recognitionErrorMessage('start-failed'), false)
      }
    }

    const microphone = requestMicrophoneTrack()
    if (microphone) {
      void microphone.then(startSession, (failure) => failCapture(active, microphoneErrorMessage(failure), false))
    } else {
      startSession()
    }
  }

  function stop() {
    const active = capture.current
    if (!active) return
    if (active.startedAt === null) {
      resetRecognition()
      return
    }
    setElapsed(Math.floor((Date.now() - active.startedAt) / 1000))
    setRecognitionState('processing')
    active.timer = window.setTimeout(() => failCapture(active, recognitionErrorMessage('no-speech')), 6500)
    try {
      active.session.stop()
    } catch {
      failCapture(active, recognitionErrorMessage('aborted'))
    }
  }

  function play(id: string, text: string) {
    stopPlayback()
    const next = createHindiUtterance(text)
    if (!next) {
      setCanSpeak(false)
      setPlaybackState('unavailable')
      setPlaybackError(missingVoice)
      return
    }
    utterance.current = next
    setSpeakingId(id)
    setPlaybackState('starting')
    const finish = (state: PlaybackState) => {
      if (utterance.current !== next) return
      utterance.current = null
      window.clearTimeout(playbackTimer.current)
      setSpeakingId(null)
      setPlaybackState(state)
      if (state === 'error') {
        setPlaybackError('जवाब पढ़ा नहीं जा सका। फिर कोशिश करें या जवाब स्क्रीन पर पढ़ें।')
      }
    }
    next.onstart = () => {
      if (utterance.current !== next) return
      window.clearTimeout(playbackTimer.current)
      setPlaybackState('speaking')
    }
    next.onend = () => finish('completed')
    next.onerror = () => finish('error')
    playbackTimer.current = window.setTimeout(() => {
      finish('error')
      window.speechSynthesis.cancel()
    }, 5500)
    try {
      window.speechSynthesis.speak(next)
    } catch {
      finish('error')
    }
  }

  return {
    recognitionState, recognitionError, partial, elapsed, start, stop, resetRecognition,
    play, stopPlayback, speakingId, playbackState, playbackError, canSpeak,
  }
}

const missingVoice = 'इस डिवाइस पर हिन्दी पढ़ने वाली आवाज़ उपलब्ध नहीं है। जवाब स्क्रीन पर पढ़ें।'
