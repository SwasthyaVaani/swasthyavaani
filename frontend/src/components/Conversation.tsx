import { Activity, Check, Copy, MessageCircle, Pause, Play, RotateCcw, ShieldCheck, Square, Volume2 } from 'lucide-react'
import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import type { RefObject } from 'react'
import type { useHealthChat } from '../hooks/useHealthChat'
import type { useVoice } from '../hooks/useVoice'
import { websiteCopy } from '../i18n/copy'
import { LANGUAGES } from '../preferences/config'
import type { ConversationLanguage, UiLanguage } from '../preferences/config'

type ConversationProps = {
  turns: ReturnType<typeof useHealthChat>['turns']
  loading: boolean
  voice: ReturnType<typeof useVoice>
  lastTurnRef: RefObject<HTMLElement | null>
  uiLanguage: UiLanguage
  preferredVoices: Partial<Record<ConversationLanguage, string>>
  reducedMotion: boolean
}

export function Conversation({
  turns, loading, voice, lastTurnRef, uiLanguage, preferredVoices, reducedMotion,
}: ConversationProps) {
  const copy = websiteCopy[uiLanguage]
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [copyError, setCopyError] = useState(false)
  const [playedTurns, setPlayedTurns] = useState<ReadonlySet<string>>(() => new Set())
  const captureBusy = ['listening', 'requesting', 'processing'].includes(voice.recognitionState)

  useEffect(() => {
    if (!copiedId && !copyError) return
    const timer = window.setTimeout(() => {
      setCopiedId(null)
      setCopyError(false)
    }, 2600)
    return () => window.clearTimeout(timer)
  }, [copiedId, copyError])

  async function copyAnswer(id: string, answer: string) {
    try {
      await navigator.clipboard.writeText(answer)
      setCopyError(false)
      setCopiedId(id)
    } catch {
      setCopiedId(null)
      setCopyError(true)
    }
  }

  return (
    <div className="conversation" aria-label={copy.conversation}>
      <div role="log" aria-label={copy.turns}>
        {turns.map((turn, index) => {
          const active = voice.speakingId === turn.id
          const paused = voice.playbackState === 'paused'
          const started = voice.playbackState === 'speaking'
          const isSafety = turn.source === 'safety'
          const voiceKind = voice.voiceKindFor(turn.answerLanguage)
          const played = playedTurns.has(turn.id)
          const answerLanguage = LANGUAGES[turn.answerLanguage]
          const questionLanguage = LANGUAGES[turn.conversationLanguage]

          return (
            <motion.article
              key={turn.id}
              className="turn"
              ref={index === turns.length - 1 ? lastTurnRef : undefined}
              initial={reducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22 }}
            >
              <div className="question-bubble">
                <MessageCircle size={16} aria-hidden="true" />
                <div>
                  <strong>{copy.yourQuestion}</strong>
                  <p lang={questionLanguage.locale}>{turn.question}</p>
                </div>
              </div>
              <div className="answer-block">
                <p className="answer-label">
                  {isSafety ? <ShieldCheck size={18} aria-hidden="true" /> : <Activity size={18} aria-hidden="true" />}
                  {isSafety ? copy.safetyAnswer : copy.assistantAnswer}
                  <span className="answer-language" lang={answerLanguage.locale}>{answerLanguage.label}</span>
                </p>
                <p className="answer-text" lang={answerLanguage.locale}>{turn.answer}</p>
                {turn.safetyNotice && (
                  <p className="answer-notice" lang={LANGUAGES[turn.safetyNoticeLanguage].locale}>{turn.safetyNotice}</p>
                )}
                <div className="response-actions">
                  {active ? (
                    <>
                      {voice.canPause && (started || paused) && (
                        <button type="button" className="response-button speaking"
                          onClick={paused ? voice.resumePlayback : voice.pausePlayback}>
                          {paused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
                          {paused ? copy.resume : copy.pause}
                        </button>
                      )}
                      <button type="button" className="response-button" onClick={voice.stopPlayback}>
                        <Square size={14} aria-hidden="true" /> {copy.stop}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="response-button"
                      disabled={voiceKind === 'unavailable' || captureBusy}
                      onClick={() => {
                        setPlayedTurns((previous) => new Set([...previous, turn.id]))
                        voice.play(turn.id, turn.answer, turn.answerLanguage, preferredVoices[turn.answerLanguage])
                      }}
                    >
                      {played ? <RotateCcw size={15} aria-hidden="true" /> : <Volume2 size={17} aria-hidden="true" />}
                      {played ? copy.replay : copy.play}
                    </button>
                  )}
                  <button type="button" className="response-button" onClick={() => void copyAnswer(turn.id, turn.answer)}>
                    {copiedId === turn.id ? <Check size={16} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                    {copiedId === turn.id ? copy.copied : copy.copy}
                  </button>
                  {active && (
                    <span className="playback-status" role="status">
                      {paused ? copy.pausedSpeech : started ? copy.playingSpeech : copy.startingSpeech}
                    </span>
                  )}
                </div>
                {voiceKind === 'approximation' && <p className="conversation-note">{copy.approximateVoice}</p>}
                {voiceKind === 'unavailable' && <p className="conversation-note">{copy.noVoice}</p>}
              </div>
            </motion.article>
          )
        })}
      </div>
      {voice.playbackError && <p className="conversation-note" role="alert">{voice.playbackError}</p>}
      {voice.playbackState === 'completed' && <span className="sr-only" role="status">{copy.completedSpeech}</span>}
      <span className="sr-only" role="status">{copiedId ? copy.copied : ''}</span>
      {copyError && <p className="conversation-note" role="alert">{copy.copyError}</p>}
      {loading && (
        <p className="loading-note" role="status">
          <span className="spinner" aria-hidden="true" /> {copy.generating}
        </p>
      )}
    </div>
  )
}
