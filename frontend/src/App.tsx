import {
  ArrowDown, ArrowRight, AudioLines, CircleAlert, Droplets, Leaf, LockKeyhole, MessageCircle,
  MoonStar, ShieldCheck, Thermometer, Trash2,
} from 'lucide-react'
import { useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { Conversation } from './components/Conversation'
import { SettingsPanel } from './components/SettingsPanel'
import { Brand, SiteHeader } from './components/SiteHeader'
import { VoiceComposer } from './components/VoiceComposer'
import { useHealthChat } from './hooks/useHealthChat'
import { useVoice } from './hooks/useVoice'
import { suggestedQuestions, websiteCopy } from './i18n/copy'
import { LANGUAGES } from './preferences/config'
import { usePreferences } from './preferences/usePreferences'
import { QUESTION_LIMIT } from './services/chatApi'

const questionIcons = [Thermometer, Droplets, Leaf, MoonStar]

export default function App() {
  const { preferences } = usePreferences()
  const { uiLanguage, conversationLanguage, preferredVoices, allowHindiApproximation } = preferences
  const copy = websiteCopy[uiLanguage]
  const conversationLocale = LANGUAGES[conversationLanguage]
  const chat = useHealthChat({ language: conversationLanguage, uiLanguage })
  const voice = useVoice({
    language: conversationLanguage,
    uiLanguage,
    onTranscript: chat.setDraft,
    preferredVoice: preferredVoices[conversationLanguage],
    allowHindiApproximation,
  })
  const deviceReducedMotion = useReducedMotion()
  const reducedMotion = Boolean(preferences.reducedMotion || deviceReducedMotion)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const lastTurnRef = useRef<HTMLElement>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const turnCount = chat.turns.length
  const captureBusy = ['requesting', 'listening', 'processing'].includes(voice.recognitionState)
  const serviceMessage = chat.online ? copy.services[chat.availability] : copy.offline

  useEffect(() => {
    document.title = copy.pageTitle
  }, [copy.pageTitle])

  useEffect(() => {
    if (turnCount > 0) lastTurnRef.current?.scrollIntoView({ block: 'nearest' })
  }, [turnCount])

  function chooseQuestion(question: string) {
    chat.setDraft(question)
    voice.resetRecognition()
    inputRef.current?.focus()
  }

  function clearConversation() {
    voice.stopPlayback()
    voice.resetRecognition()
    chat.clear()
    inputRef.current?.focus()
  }

  function askAnotherQuestion() {
    voice.stopPlayback()
    voice.resetRecognition()
    inputRef.current?.focus()
  }

  async function submitQuestion() {
    voice.resetRecognition()
    await chat.send()
  }

  return (
    <>
      <a className="skip-link" href="#conversation">{copy.skip}</a>
      <div className="home-anchor" id="home" aria-hidden="true" />
      <SiteHeader onOpenSettings={() => setSettingsOpen(true)} />
      <main>
        <div className="shell hero">
          <section className="hero-intro" aria-labelledby="hero-title">
            <h1 id="hero-title"><span>{copy.heroLead}</span><span>{copy.heroAccent}</span></h1>
            <p className="hero-description">{copy.heroDescription}</p>
            <a className="primary-link" href="#conversation">
              {copy.startConversation} <ArrowDown size={17} aria-hidden="true" />
            </a>
          </section>

          <section className="workspace" id="conversation" aria-labelledby="workspace-title" tabIndex={-1}>
            <div className="workspace-header">
              <span className="workspace-icon"><AudioLines size={21} aria-hidden="true" /></span>
              <h2 id="workspace-title">{copy.workspace}</h2>
              <span className="workspace-language" lang={conversationLocale.locale}>{conversationLocale.label}</span>
              {turnCount > 0 && (
                <button
                  className="icon-button clear-button" type="button" aria-label={copy.clear}
                  title={copy.clear} onClick={clearConversation}
                >
                  <Trash2 size={18} aria-hidden="true" />
                </button>
              )}
            </div>

            <VoiceComposer
              draft={chat.draft}
              onDraftChange={chat.setDraft}
              onSubmit={submitQuestion}
              loading={chat.loading}
              voice={voice}
              inputRef={inputRef}
              uiLanguage={uiLanguage}
              conversationLocale={conversationLocale.locale}
              reducedMotion={reducedMotion}
            />
            <p className="private-note" id="privacy-description">
              <LockKeyhole size={14} aria-hidden="true" /> {copy.privacy}
            </p>
            {serviceMessage && (
              <p className="service-note" role="status">
                <CircleAlert size={16} aria-hidden="true" /> {serviceMessage}
              </p>
            )}
            {chat.error && (
              <div className="chat-error" role="alert">
                <CircleAlert size={18} aria-hidden="true" />
                <p>{chat.error}</p>
                {chat.draft.trim() && (
                  <button type="button" className="subtle-button"
                    disabled={captureBusy || chat.loading || Array.from(chat.draft.trim()).length > QUESTION_LIMIT}
                    onClick={() => void submitQuestion()}
                  >{copy.retry}</button>
                )}
              </div>
            )}

            {(turnCount > 0 || chat.loading) && (
              <div className="conversation-region">
                <Conversation turns={chat.turns} loading={chat.loading} voice={voice} lastTurnRef={lastTurnRef}
                  uiLanguage={uiLanguage} preferredVoices={preferredVoices} reducedMotion={reducedMotion} />
                {turnCount > 0 && !chat.loading && (
                  <button type="button" className="another-question" disabled={captureBusy} onClick={askAnotherQuestion}>
                    <MessageCircle size={16} aria-hidden="true" /> {copy.askAnother} <ArrowRight size={15} aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </section>
        </div>

        <aside className="shell" aria-label={copy.safetyTitle}>
          <div className="safety-strip">
            <span className="safety-icon"><ShieldCheck size={21} aria-hidden="true" /></span>
            <p><strong>{copy.safetyTitle}</strong><span>{copy.safetySummary}</span></p>
            <a href="#safety">{copy.safetyLink} <ArrowRight size={16} aria-hidden="true" /></a>
          </div>
        </aside>

        <section className="shell suggested" aria-labelledby="suggested-title">
          <div className="section-heading">
            <h2 id="suggested-title">{copy.ideasTitle}</h2>
            <p>{copy.ideasDescription}</p>
          </div>
          <div className="question-grid">
            {suggestedQuestions[conversationLanguage].map((question, index) => {
              const Icon = questionIcons[index]
              return (
                <button
                  className="question-option" type="button" key={question} onClick={() => chooseQuestion(question)}
                  disabled={captureBusy || chat.loading}
                >
                  <span className="question-icon"><Icon size={19} strokeWidth={1.8} aria-hidden="true" /></span>
                  <span lang={conversationLocale.locale}>{question}</span>
                  <ArrowRight className="question-arrow" size={16} aria-hidden="true" />
                </button>
              )
            })}
          </div>
        </section>

        <div className="guide-wrap">
          <div className="shell guide">
            <section id="about" aria-labelledby="about-title">
              <AudioLines size={25} aria-hidden="true" />
              <h2 id="about-title">{copy.aboutTitle}</h2>
              <p>{copy.aboutBody}</p>
            </section>
            <section id="safety" aria-labelledby="safety-title">
              <ShieldCheck size={25} aria-hidden="true" />
              <h2 id="safety-title">{copy.safetyDetailsTitle}</h2>
              <p>{copy.safetyDetails}</p>
              <p>{copy.processingNotice}</p>
            </section>
          </div>
        </div>
      </main>
      <footer className="site-footer">
        <div className="shell footer-inner">
          <Brand label={copy.brandHome} />
          <a className="footer-link" href="#safety">{copy.footer} <ArrowRight size={15} aria-hidden="true" /></a>
        </div>
      </footer>
      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} voice={voice} />
    </>
  )
}
