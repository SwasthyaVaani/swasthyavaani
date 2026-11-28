import { AudioLines, CornerDownLeft, Edit3, LoaderCircle, Mic, Square, X } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import type { FormEvent, RefObject } from 'react'
import type { useVoice } from '../hooks/useVoice'
import { QUESTION_LIMIT } from '../services/chatApi'

const bars = [8, 13, 19, 11, 25, 37, 23, 43, 30, 17, 25, 12, 18, 8]

const voiceLabels = {
  idle: 'बोलकर अपना सवाल पूछें',
  requesting: 'माइक की अनुमति का इंतज़ार है',
  listening: 'सुन रहे हैं…',
  processing: 'आपके शब्द लिख रहे हैं…',
  ready: 'आपका सवाल तैयार है',
  error: 'माइक से दोबारा कोशिश करें',
  unsupported: 'इस ब्राउज़र में माइक की सुविधा उपलब्ध नहीं है',
} as const

const voiceHelp = {
  idle: 'माइक दबाएं और हिंदी में बोलें।',
  requesting: 'आगे बढ़ने के लिए ब्राउज़र में माइक्रोफ़ोन की अनुमति दें।',
  listening: 'बोलने के बाद माइक का बटन दोबारा दबाएं।',
  processing: 'कुछ पल रुकें।',
  ready: 'भेजने से पहले नीचे अपने शब्द देख लें।',
  error: 'आप अपना सवाल लिखकर भी भेज सकते हैं।',
  unsupported: 'अपना सवाल नीचे लिखें।',
} as const

type VoiceComposerProps = {
  draft: string
  onDraftChange: (draft: string) => void
  onSubmit: () => Promise<void>
  loading: boolean
  voice: ReturnType<typeof useVoice>
  inputRef: RefObject<HTMLTextAreaElement | null>
}

function formatDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

function VoiceWave({ animate, reversed = false }: { animate: boolean; reversed?: boolean }) {
  return (
    <div className={reversed ? 'wave wave-right' : 'wave'} aria-hidden="true">
      {bars.map((bar, index) => (
        <motion.span
          key={index}
          style={{ height: bar }}
          animate={{ scaleY: animate ? [1, 0.45, 1.25, 1] : 1 }}
          transition={{ duration: 0.95, delay: index * 0.045, repeat: animate ? Infinity : 0 }}
        />
      ))}
    </div>
  )
}

export function VoiceComposer({
  draft, onDraftChange, onSubmit, loading, voice, inputRef,
}: VoiceComposerProps) {
  const reducedMotion = useReducedMotion()
  const state = voice.recognitionState
  const recording = state === 'listening'
  const requesting = state === 'requesting'
  const microphoneBusy = requesting || state === 'processing'
  const overLimit = Array.from(draft.trim()).length > QUESTION_LIMIT
  const canSend = Boolean(draft.trim()) && !overLimit && !loading && !recording && !microphoneBusy

  function toggleMicrophone() {
    if (recording || requesting) {
      voice.stop()
      return
    }
    voice.start()
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (canSend) void onSubmit()
  }

  const microphoneLabel = requesting ? 'अनुमति का इंतज़ार रद्द करें'
    : recording ? 'रिकॉर्डिंग रोकें'
    : state === 'ready' || state === 'error' ? 'फिर से रिकॉर्ड करें' : 'माइक चालू करें'
  const MicrophoneIcon = recording ? Square : requesting ? X : Mic

  return (
    <>
      <div className="voice-stage">
        <div className="voice-stage-content">
          <div className={recording ? 'mic-visual is-listening' : 'mic-visual'}>
            <VoiceWave animate={recording && !reducedMotion} />
            <div className="mic-rings">
              <button
                className="mic-button"
                type="button"
                aria-label={microphoneLabel}
                aria-pressed={recording}
                disabled={state === 'unsupported' || state === 'processing' || loading}
                onClick={toggleMicrophone}
              >
                <MicrophoneIcon size={recording ? 25 : 30} fill={recording ? 'currentColor' : 'none'} aria-hidden="true" />
              </button>
            </div>
            <VoiceWave animate={recording && !reducedMotion} reversed />
          </div>
          <div className="voice-text">
            <p className="voice-label" aria-live="polite">{voiceLabels[state]}</p>
            <div className="voice-hint">
              <span>{voiceHelp[state]}</span>
              {recording && <span className="voice-timer" aria-hidden="true">{formatDuration(voice.elapsed)}</span>}
            </div>
          </div>
        </div>
      </div>
      {voice.recognitionError && <p className="inline-alert" role="alert">{voice.recognitionError}</p>}
      <form className="voice-form" onSubmit={submit}>
        <div className="field-heading">
          <label htmlFor="question">या अपना सवाल लिखें</label>
          {state === 'ready' && (
            <button className="subtle-button" type="button" onClick={() => inputRef.current?.focus()}>
              <Edit3 size={14} aria-hidden="true" /> सवाल बदलें
            </button>
          )}
        </div>
        <div className="input-group">
          <textarea
            id="question"
            ref={inputRef}
            rows={2}
            placeholder="जैसे, अच्छी नींद के लिए क्या करूँ?"
            value={draft}
            readOnly={recording || microphoneBusy || loading}
            aria-invalid={overLimit || undefined}
            aria-describedby={overLimit ? 'privacy-description message-limit' : 'privacy-description'}
            onChange={(event) => onDraftChange(event.target.value)}
            onKeyDown={(event) => {
              if (canSend && event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) {
                event.preventDefault()
                void onSubmit()
              }
            }}
          />
          <button className="send-button" type="submit" aria-label="सवाल भेजें" aria-busy={loading || undefined} disabled={!canSend}>
            {loading ? <LoaderCircle className="button-spinner" size={19} aria-hidden="true" />
              : <CornerDownLeft size={19} aria-hidden="true" />}
          </button>
        </div>
        {overLimit && <p className="inline-alert" id="message-limit">कृपया सवाल {QUESTION_LIMIT} अक्षरों तक छोटा करें।</p>}
        {voice.partial && recording && (
          <p className="partial-transcript" aria-live="off"><AudioLines size={15} aria-hidden="true" /> {voice.partial}</p>
        )}
      </form>
    </>
  )
}
