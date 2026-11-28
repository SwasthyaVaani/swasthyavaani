import { Activity, Check, Copy, MessageCircle, ShieldCheck, Square, Volume2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { RefObject } from 'react'
import type { useHealthChat } from '../hooks/useHealthChat'
import type { useVoice } from '../hooks/useVoice'

type ConversationProps = {
  turns: ReturnType<typeof useHealthChat>['turns']
  loading: boolean
  voice: ReturnType<typeof useVoice>
  lastTurnRef: RefObject<HTMLElement | null>
}

export function Conversation({ turns, loading, voice, lastTurnRef }: ConversationProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [copyError, setCopyError] = useState(false)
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
    <div className="conversation" aria-label="बातचीत">
      <div role="log" aria-label="सवाल और जवाब">
        {turns.map((turn, index) => {
          const speaking = voice.speakingId === turn.id
          const isSafety = turn.source === 'safety'
          return (
            <article className="turn" key={turn.id} ref={index === turns.length - 1 ? lastTurnRef : undefined}>
              <div className="question-bubble">
                <MessageCircle size={17} aria-hidden="true" />
                <div><strong>आपका सवाल</strong><p>{turn.question}</p></div>
              </div>
              <div className="answer-block">
                <p className="answer-label">
                  {isSafety ? <ShieldCheck size={18} aria-hidden="true" /> : <Activity size={18} aria-hidden="true" />}
                  {isSafety ? 'सुरक्षा सूचना' : 'स्वास्थ्यवाणी का जवाब'}
                </p>
                <p className="answer-text">{turn.answer}</p>
                {turn.safetyNotice && <p className="answer-notice">{turn.safetyNotice}</p>}
                <div className="response-actions">
                  <button
                    type="button"
                    className={speaking ? 'response-button speaking' : 'response-button'}
                    disabled={!speaking && (!voice.canSpeak || captureBusy)}
                    onClick={() => speaking ? voice.stopPlayback() : voice.play(turn.id, turn.answer)}
                  >
                    {speaking ? <Square size={15} aria-hidden="true" /> : <Volume2 size={17} aria-hidden="true" />}
                    {speaking ? 'आवाज़ रोकें' : 'जवाब सुनें'}
                  </button>
                  <button type="button" className="response-button" onClick={() => void copyAnswer(turn.id, turn.answer)}>
                    {copiedId === turn.id ? <Check size={16} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                    {copiedId === turn.id ? 'कॉपी हो गया' : 'जवाब कॉपी करें'}
                  </button>
                  {speaking && (
                    <span className="playback-status" role="status">
                      {voice.playbackState === 'starting' ? 'आवाज़ शुरू हो रही है…' : 'जवाब पढ़ रहे हैं…'}
                    </span>
                  )}
                </div>
              </div>
            </article>
          )
        })}
      </div>
      {!voice.canSpeak && turns.length > 0 && <p className="conversation-note">इस डिवाइस पर हिंदी आवाज़ उपलब्ध नहीं है। आप जवाब पढ़ सकते हैं।</p>}
      {voice.playbackError && <p className="conversation-note" role="alert">{voice.playbackError}</p>}
      {voice.playbackState === 'completed' && <span className="sr-only" role="status">जवाब सुनाना पूरा हुआ।</span>}
      <span className="sr-only" role="status">{copiedId ? 'जवाब कॉपी हो गया।' : ''}</span>
      {copyError && <p className="conversation-note" role="alert">कॉपी नहीं हो सका। जवाब का टेक्स्ट चुनकर कॉपी करें।</p>}
      {loading && (
        <p className="loading-note" role="status">
          <span className="spinner" aria-hidden="true" /> जवाब तैयार हो रहा है…
        </p>
      )}
    </div>
  )
}
