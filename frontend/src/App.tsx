import {
  ArrowDown, ArrowRight, AudioLines, CircleAlert, Droplets, Leaf, LockKeyhole, MessageCircle,
  MoonStar, ShieldCheck, Thermometer, Trash2,
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Conversation } from './components/Conversation'
import { Brand, SiteHeader } from './components/SiteHeader'
import { VoiceComposer } from './components/VoiceComposer'
import { useHealthChat } from './hooks/useHealthChat'
import { useVoice } from './hooks/useVoice'
import { QUESTION_LIMIT } from './services/chatApi'

const questions = [
  { icon: Thermometer, color: 'coral', question: 'बुखार होने पर क्या ध्यान रखें?' },
  { icon: Droplets, color: 'blue', question: 'पानी पीने की अच्छी आदतें क्या हैं?' },
  { icon: Leaf, color: 'green', question: 'संतुलित भोजन क्यों ज़रूरी है?' },
  { icon: MoonStar, color: 'lilac', question: 'नींद का सेहत पर क्या असर पड़ता है?' },
]

const serviceMessages = {
  checking: '',
  configured: '',
  unconfigured: 'AI जवाब चालू करने के लिए सर्वर पर API कुंजी जोड़ें।',
  unavailable: 'सर्वर से संपर्क नहीं हो पा रहा है। आपका सवाल यहाँ रहेगा।',
}

export default function App() {
  const chat = useHealthChat()
  const voice = useVoice({ onTranscript: chat.setDraft })
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const lastTurnRef = useRef<HTMLElement>(null)
  const turnCount = chat.turns.length
  const captureBusy = voice.recognitionState === 'requesting' || voice.recognitionState === 'listening'
    || voice.recognitionState === 'processing'
  const serviceMessage = chat.online ? serviceMessages[chat.availability] : 'इंटरनेट कनेक्शन उपलब्ध नहीं है। आपका सवाल यहाँ रहेगा।'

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
      <a className="skip-link" href="#conversation">सीधे बातचीत पर जाएं</a>
      <SiteHeader />
      <main>
        <div className="shell hero">
          <section className="hero-intro" aria-labelledby="hero-title">
            <span className="hero-eyebrow">
              <AudioLines size={16} strokeWidth={2.2} aria-hidden="true" /> हिंदी में स्वास्थ्य जानकारी
            </span>
            <h1 id="hero-title">आपकी सेहत की बात,<br /><span>अब आपकी भाषा में।</span></h1>
            <p className="hero-description">
              सेहत से जुड़े सवाल हिंदी में पूछें। बोलकर या लिखकर बातचीत शुरू करें और आसान भाषा में जवाब पढ़ें या सुनें।
            </p>
            <a className="primary-link" href="#conversation">
              बातचीत शुरू करें <ArrowDown size={17} aria-hidden="true" />
            </a>
          </section>

          <section className="workspace" id="conversation" aria-labelledby="workspace-title" tabIndex={-1}>
            <div className="workspace-header">
              <span className="workspace-icon"><AudioLines size={21} aria-hidden="true" /></span>
              <div>
                <h2 id="workspace-title">आपका स्वास्थ्य सहायक</h2>
                <p>बोलें या लिखें</p>
              </div>
              {chat.turns.length > 0 && (
                <button
                  className="icon-button clear-button" type="button" aria-label="बातचीत साफ करें"
                  title="बातचीत साफ करें" onClick={clearConversation}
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
            />
            <p className="private-note" id="privacy-description"><LockKeyhole size={14} aria-hidden="true" /> सामान्य सवाल पूछें। निजी स्वास्थ्य जानकारी, नाम या फ़ोन नंबर साझा न करें।</p>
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
                  >फिर से भेजें</button>
                )}
              </div>
            )}

            {(chat.turns.length > 0 || chat.loading) && (
              <div className="conversation-region">
                <Conversation turns={chat.turns} loading={chat.loading} voice={voice} lastTurnRef={lastTurnRef} />
                {chat.turns.length > 0 && !chat.loading && (
                  <button type="button" className="another-question" disabled={captureBusy} onClick={askAnotherQuestion}>
                    <MessageCircle size={16} aria-hidden="true" /> एक और सवाल पूछें <ArrowRight size={15} aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </section>
        </div>

        <aside className="shell" aria-label="स्वास्थ्य संबंधी सूचना">
          <div className="safety-strip">
            <span className="safety-icon"><ShieldCheck size={22} aria-hidden="true" /></span>
            <p><strong>सामान्य स्वास्थ्य जानकारी</strong><span>निदान, इलाज या दवा के लिए डॉक्टर से सलाह लें।</span></p>
            <a href="#safety">सुरक्षा जानकारी <ArrowRight size={16} aria-hidden="true" /></a>
          </div>
        </aside>

        <section className="shell suggested" aria-labelledby="suggested-title">
          <div className="section-heading">
            <h2 id="suggested-title">क्या पूछ सकते हैं?</h2>
            <p>शुरू करने के लिए कोई सवाल चुनें।</p>
          </div>
          <div className="question-grid">
            {questions.map(({ icon: Icon, color, question }) => (
              <button
                className="question-option" type="button" key={question} onClick={() => chooseQuestion(question)}
                disabled={captureBusy || chat.loading}
              >
                <span className={`question-icon ${color}`}><Icon size={20} strokeWidth={1.9} aria-hidden="true" /></span>
                <span>{question}</span>
                <ArrowRight className="question-arrow" size={16} aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>

        <div className="guide-wrap">
          <div className="shell guide">
            <section id="about" aria-labelledby="about-title">
              <AudioLines size={25} aria-hidden="true" />
              <h2 id="about-title">स्वास्थ्यवाणी के बारे में</h2>
              <p>
                सेहत की जानकारी ढूँढ़ना मुश्किल हो सकता है, खासकर जब वह आपकी भाषा में न हो।
                स्वास्थ्यवाणी पर आप हिंदी में अपने सवाल बोल सकते हैं और सरल भाषा में जवाब पा सकते हैं।
                आगे हम और भारतीय भाषाएँ जोड़ना चाहते हैं।
              </p>
              <p>यह डेमो 18 साल या उससे अधिक उम्र के लोगों के लिए है।</p>
            </section>
            <section id="safety" aria-labelledby="safety-title">
              <ShieldCheck size={25} aria-hidden="true" />
              <h2 id="safety-title">स्वास्थ्य और सुरक्षा</h2>
              <p>
                स्वास्थ्यवाणी सामान्य जानकारी देती है। व्यक्तिगत सलाह, निदान और इलाज के लिए योग्य डॉक्टर से मिलें।
                स्थिति गंभीर लगे तो तुरंत स्थानीय आपातकालीन सेवा से संपर्क करें।
              </p>
              <p>
                आपका ब्राउज़र आवाज़ पहचानने के लिए अपनी ऑनलाइन सेवा इस्तेमाल कर सकता है।
                आपका सवाल और बातचीत के कुछ पिछले संदेश जवाब बनाने वाली AI सेवा को भेजे जाते हैं।
              </p>
            </section>
          </div>
        </div>
      </main>
      <footer className="site-footer">
        <div className="shell footer-inner">
          <Brand />
          <a className="footer-link" href="#safety">सुरक्षा और गोपनीयता <ArrowRight size={15} aria-hidden="true" /></a>
        </div>
      </footer>
    </>
  )
}
