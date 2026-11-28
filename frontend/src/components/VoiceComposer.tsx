import { AudioLines, ArrowUp, Edit3, LoaderCircle, Mic, MicOff, Square, X } from 'lucide-react'
import { motion } from 'framer-motion'
import type { FormEvent, RefObject } from 'react'
import type { useVoice } from '../hooks/useVoice'
import { websiteCopy } from '../i18n/copy'
import type { UiLanguage } from '../preferences/config'
import { QUESTION_LIMIT } from '../services/chatApi'

const bars = [8, 13, 19, 11, 25, 37, 23, 43, 30, 17, 25, 12, 18, 8]

type VoiceComposerProps = {
  draft: string
  onDraftChange: (draft: string) => void
  onSubmit: () => Promise<void>
  loading: boolean
  voice: ReturnType<typeof useVoice>
  inputRef: RefObject<HTMLTextAreaElement | null>
  uiLanguage: UiLanguage
  conversationLocale: string
  reducedMotion: boolean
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
  draft, onDraftChange, onSubmit, loading, voice, inputRef, uiLanguage, conversationLocale, reducedMotion,
}: VoiceComposerProps) {
  const copy = websiteCopy[uiLanguage].voice
  const state = voice.recognitionState
  const recording = state === 'listening'
  const requesting = state === 'requesting'
  const microphoneBusy = requesting || state === 'processing'
  const microphoneUnavailable = state === 'unsupported' || state === 'unsupported-language' || state === 'checking-language'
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

  const microphoneLabel = requesting ? copy.cancel : recording ? copy.stop
    : state === 'ready' || state === 'error' || state === 'permission-denied' ? copy.again : copy.start
  const MicrophoneIcon = recording ? Square : requesting ? X : microphoneUnavailable ? MicOff : Mic

  return (
    <>
      <div className="voice-stage" data-state={state}>
        <div className="voice-stage-content">
          <div className={recording ? 'mic-visual is-listening' : 'mic-visual'}>
            <VoiceWave animate={recording && !reducedMotion} />
            <div className="mic-rings">
              <button
                className="mic-button"
                type="button"
                aria-label={microphoneLabel}
                aria-pressed={recording}
                aria-describedby="voice-state"
                disabled={microphoneUnavailable || state === 'processing' || loading}
                onClick={toggleMicrophone}
              >
                <MicrophoneIcon size={recording ? 24 : 28} fill={recording ? 'currentColor' : 'none'} aria-hidden="true" />
              </button>
            </div>
            <VoiceWave animate={recording && !reducedMotion} reversed />
          </div>
          <div className="voice-text">
            <p className="voice-label" id="voice-state" aria-live="polite">{copy.state[state]}</p>
            <div className="voice-hint">
              <span>{copy.hint[state]}</span>
              {recording && <span className="voice-timer" aria-hidden="true">{formatDuration(voice.elapsed)}</span>}
            </div>
          </div>
        </div>
      </div>
      {voice.recognitionError && <p className="inline-alert" role="alert">{voice.recognitionError}</p>}
      <form className="voice-form" onSubmit={submit}>
        <div className="field-heading">
          <label htmlFor="question">{copy.input}</label>
          {state === 'ready' && (
            <button className="subtle-button" type="button" onClick={() => inputRef.current?.focus()}>
              <Edit3 size={14} aria-hidden="true" /> {copy.edit}
            </button>
          )}
        </div>
        <div className="input-group">
          <textarea
            id="question"
            ref={inputRef}
            lang={conversationLocale}
            rows={2}
            placeholder={copy.placeholder}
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
          <button className="send-button" type="submit" aria-label={copy.send} aria-busy={loading || undefined} disabled={!canSend}>
            {loading ? <LoaderCircle className="button-spinner" size={19} aria-hidden="true" />
              : <ArrowUp size={20} aria-hidden="true" />}
          </button>
        </div>
        {overLimit && <p className="inline-alert" id="message-limit">{copy.limit(QUESTION_LIMIT)}</p>}
        {voice.partial && recording && (
          <p className="partial-transcript" lang={conversationLocale} aria-live="off">
            <AudioLines size={15} aria-hidden="true" /> {voice.partial}
          </p>
        )}
      </form>
    </>
  )
}
