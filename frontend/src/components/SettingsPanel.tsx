import { motion, useReducedMotion } from 'framer-motion'
import { Monitor, Moon, Pause, Play, Square, Sun, X } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import type { useVoice } from '../hooks/useVoice'
import { LANGUAGES, PALETTES, THEME_MODES, UI_LANGUAGES } from '../preferences/config'
import type { ConversationLanguage, Palette, UiLanguage } from '../preferences/config'
import { usePreferences } from '../preferences/usePreferences'
import '../styles/settings.css'

const labels = {
  en: {
    title: 'Settings', subtitle: 'Choose how SwasthyaVaani looks, reads, and sounds.', close: 'Close settings',
    appearance: 'Appearance', light: 'Light', dark: 'Dark', system: 'System', palette: 'Accent colour',
    website: 'Website language', conversation: 'Conversation language', voice: 'Voice preferences',
    recognition: 'Microphone recognition', playback: 'Response playback', selectVoice: 'Preferred speech voice',
    recognitionState: {
      available: 'Available for the selected language on this browser.',
      checking: 'Checking whether this browser can recognize the selected language on this device.',
      unverified: 'The browser can try this language. Type instead if recognition is unavailable.',
      unsupported: 'This browser does not support recognition in the selected language. You can type your question.',
      unavailable: 'This browser cannot use the microphone here. You can type your question.',
    },
    playbackState: {
      matched: 'A matching voice is available on this device.',
      approximation: 'Playback uses a Hindi voice as an approximation.',
      unavailable: 'No matching voice is available on this device. You can read answers on screen.',
    },
    approximate: 'Allow Hindi voice as an approximation', approximateLabel: 'Hindi approximation', autoVoice: 'Automatic',
    preview: 'Preview voice', pause: 'Pause preview', resume: 'Resume preview', stop: 'Stop preview',
    accessibility: 'Accessibility', reducedMotion: 'Reduce motion', textSize: 'Text size', normal: 'Standard', large: 'Large',
    highContrast: 'Increase contrast', reset: 'Reset to defaults',
    storage: 'Appearance, language, and voice preferences are saved on this device.',
  },
  hi: {
    title: 'सेटिंग्स', subtitle: 'स्वास्थ्यवाणी की भाषा, रूप और आवाज़ चुनें।', close: 'सेटिंग्स बंद करें',
    appearance: 'रूप', light: 'हल्का', dark: 'गहरा', system: 'डिवाइस के अनुसार', palette: 'रंग योजना',
    website: 'वेबसाइट की भाषा', conversation: 'बातचीत की भाषा', voice: 'आवाज़ की सेटिंग्स',
    recognition: 'माइक से आवाज़ पहचान', playback: 'जवाब सुनना', selectVoice: 'पसंदीदा आवाज़',
    recognitionState: {
      available: 'इस ब्राउज़र में चुनी हुई भाषा की आवाज़ पहचान उपलब्ध है।',
      checking: 'जाँच रहे हैं कि ब्राउज़र इस डिवाइस पर चुनी हुई भाषा पहचान सकता है या नहीं।',
      unverified: 'ब्राउज़र इस भाषा को पहचानने की कोशिश कर सकता है। पहचान उपलब्ध न हो, तो सवाल लिखें।',
      unsupported: 'इस ब्राउज़र में चुनी हुई भाषा की आवाज़ पहचान उपलब्ध नहीं है। आप सवाल लिख सकते हैं।',
      unavailable: 'यह ब्राउज़र यहाँ माइक का इस्तेमाल नहीं कर सकता। आप सवाल लिख सकते हैं।',
    },
    playbackState: {
      matched: 'इस डिवाइस पर चुनी हुई भाषा की आवाज़ उपलब्ध है।',
      approximation: 'जवाब सुनाने के लिए मिलती-जुलती हिन्दी आवाज़ इस्तेमाल होगी।',
      unavailable: 'इस डिवाइस पर उपयुक्त आवाज़ उपलब्ध नहीं है। आप जवाब स्क्रीन पर पढ़ सकते हैं।',
    },
    approximate: 'मिलती-जुलती हिन्दी आवाज़ की अनुमति दें', approximateLabel: 'मिलती-जुलती हिन्दी आवाज़', autoVoice: 'अपने आप चुनें',
    preview: 'आवाज़ का नमूना सुनें', pause: 'नमूना रोकें', resume: 'नमूना जारी रखें', stop: 'नमूना बंद करें',
    accessibility: 'सुगम्यता', reducedMotion: 'एनीमेशन कम करें', textSize: 'अक्षरों का आकार', normal: 'सामान्य', large: 'बड़ा',
    highContrast: 'कॉन्ट्रास्ट बढ़ाएँ', reset: 'मूल सेटिंग्स वापस लाएँ',
    storage: 'रूप, भाषा और आवाज़ की पसंद इस डिवाइस पर सहेजी जाती है।',
  },
} as const

const previews: Record<ConversationLanguage, string> = {
  en: 'Hello. This is a preview of your selected voice.',
  hi: 'नमस्ते। आप अपनी चुनी हुई आवाज़ सुन रहे हैं।',
  bho: 'प्रणाम। ई रउआँ के चुनल आवाज के नमूना ह।',
  mag: 'परनाम। ई अपने के चुनल आवाज के नमूना हई।',
}

const PREVIEW_ID = 'settings-preview'
const themeIcons = { light: Sun, dark: Moon, system: Monitor }
const websiteLanguages = Object.entries(UI_LANGUAGES) as [UiLanguage, string][]
const conversationLanguages = Object.keys(LANGUAGES) as ConversationLanguage[]
const palettes = Object.keys(PALETTES) as Palette[]

interface Choice<T extends string> {
  value: T
  label: string
  lang?: string
  decoration?: ReactNode
}

function ChoiceGroup<T extends string>({ name, legend, value, choices, onChange, className }: {
  name: string
  legend: string
  value: T
  choices: readonly Choice<T>[]
  onChange: (value: T) => void
  className?: string
}) {
  return (
    <fieldset className={`settings-block ${className ?? ''}`}>
      <legend>{legend}</legend>
      <div className="settings-choice-grid">
        {choices.map((choice) => (
          <label className="settings-choice" key={choice.value}>
            <input
              type="radio" name={name} value={choice.value} checked={value === choice.value}
              onChange={() => onChange(choice.value)}
            />
            <span className="settings-choice-body">
              {choice.decoration}
              <span lang={choice.lang}>{choice.label}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function SettingsPanel({ open, onClose, voice }: {
  open: boolean
  onClose: () => void
  voice: ReturnType<typeof useVoice>
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { preferences, updatePreferences, resetPreferences } = usePreferences()
  const reduceSystemMotion = useReducedMotion()
  const copy = labels[preferences.uiLanguage]
  const language = preferences.conversationLanguage
  const dialect = language === 'bho' || language === 'mag'
  const previewing = voice.speakingId === PREVIEW_ID
  const paused = voice.playbackState === 'paused'
  const capturing = ['requesting', 'listening', 'processing'].includes(voice.recognitionState)
  const preferredVoice = preferences.preferredVoices[language]
  const selectedVoice = voice.voices.some(({ uri }) => uri === preferredVoice) ? preferredVoice : ''

  useLayoutEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open && !element.open) element.showModal()
    if (!open && element.open) element.close()
  }, [open])

  function close() {
    if (previewing) voice.stopPlayback()
    onClose()
  }

  return (
    <dialog
      className="settings-panel" ref={dialog} aria-labelledby="settings-title" aria-describedby="settings-intro"
      onCancel={(event) => { event.preventDefault(); close() }}
      onClick={(event) => { if (event.currentTarget === event.target) close() }}
    >
      {open && (
        <motion.div
          className="settings-content"
          initial={preferences.reducedMotion || reduceSystemMotion ? false : { opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.18 }}
        >
          <header className="settings-top">
            <div>
              <h2 id="settings-title">{copy.title}</h2>
              <p id="settings-intro">{copy.subtitle}</p>
            </div>
            <button className="settings-close" type="button" onClick={close} aria-label={copy.close}>
              <X size={20} aria-hidden="true" />
            </button>
          </header>
          <ChoiceGroup
            name="theme-mode" legend={copy.appearance} value={preferences.theme}
            choices={THEME_MODES.map((value) => {
              const Icon = themeIcons[value]
              return { value, label: copy[value], decoration: <Icon size={18} aria-hidden="true" /> }
            })}
            onChange={(theme) => updatePreferences({ theme })}
          />
          <ChoiceGroup
            name="accent-palette" legend={copy.palette} value={preferences.palette} className="settings-palettes"
            choices={palettes.map((value) => ({
              value,
              label: PALETTES[value][preferences.uiLanguage],
              decoration: <span className="settings-swatches" aria-hidden="true">
                {PALETTES[value].colors.map((colour) => <i key={colour} style={{ backgroundColor: colour }} />)}
              </span>,
            }))}
            onChange={(palette) => updatePreferences({ palette })}
          />
          <ChoiceGroup
            name="website-language" legend={copy.website} value={preferences.uiLanguage} className="settings-languages"
            choices={websiteLanguages.map(([value, label]) => ({ value, label, lang: value }))}
            onChange={(uiLanguage) => updatePreferences({ uiLanguage })}
          />
          <ChoiceGroup
            name="conversation-language" legend={copy.conversation} value={language} className="settings-languages"
            choices={conversationLanguages.map((value) => ({ value, label: LANGUAGES[value].label, lang: LANGUAGES[value].locale }))}
            onChange={(conversationLanguage) => updatePreferences({ conversationLanguage })}
          />
          <section className="settings-block settings-voice" aria-labelledby="settings-voice-title">
            <h3 id="settings-voice-title">{copy.voice}</h3>
            <dl className="settings-compatibility">
              <div><dt>{copy.recognition}</dt><dd role="status">{copy.recognitionState[voice.recognitionSupport]}</dd></div>
              <div><dt>{copy.playback}</dt><dd role="status">{copy.playbackState[voice.voiceKind]}</dd></div>
            </dl>
            {dialect && (
              <label className="settings-checkbox">
                <input
                  type="checkbox" checked={preferences.allowHindiApproximation}
                  onChange={(event) => updatePreferences({ allowHindiApproximation: event.target.checked })}
                />
                {copy.approximate}
              </label>
            )}
            <label className="settings-select">
              {copy.selectVoice}
              <select
                value={selectedVoice} disabled={voice.voices.length === 0}
                onChange={(event) => updatePreferences({
                  preferredVoices: { ...preferences.preferredVoices, [language]: event.target.value || undefined },
                })}
              >
                <option value="">{copy.autoVoice}</option>
                {voice.voices.map(({ uri, name, lang, isApproximation }) => (
                  <option value={uri} key={uri} lang={lang}>{name}{isApproximation ? ` · ${copy.approximateLabel}` : ''}</option>
                ))}
              </select>
            </label>
            <div className="settings-preview">
              {previewing ? (
                <>
                  {voice.canPause && voice.playbackState !== 'starting' && (
                    <button type="button" onClick={paused ? voice.resumePlayback : voice.pausePlayback}>
                      {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
                      {paused ? copy.resume : copy.pause}
                    </button>
                  )}
                  <button type="button" onClick={voice.stopPlayback}><Square size={15} aria-hidden="true" />{copy.stop}</button>
                </>
              ) : (
                <button
                  type="button" disabled={!voice.canSpeak || capturing}
                  onClick={() => voice.play(PREVIEW_ID, previews[language], language, preferredVoice)}
                >
                  <Play size={16} aria-hidden="true" />{copy.preview}
                </button>
              )}
              {voice.playbackError && <p role="alert">{voice.playbackError}</p>}
            </div>
          </section>
          <section className="settings-block settings-accessibility" aria-labelledby="settings-accessibility-title">
            <h3 id="settings-accessibility-title">{copy.accessibility}</h3>
            <label className="settings-checkbox">
              <input
                type="checkbox" checked={preferences.reducedMotion}
                onChange={(event) => updatePreferences({ reducedMotion: event.target.checked })}
              />
              {copy.reducedMotion}
            </label>
            <label className="settings-checkbox">
              <input
                type="checkbox" checked={preferences.highContrast}
                onChange={(event) => updatePreferences({ highContrast: event.target.checked })}
              />
              {copy.highContrast}
            </label>
            <ChoiceGroup
              name="text-size" legend={copy.textSize} value={preferences.textSize}
              choices={[{ value: 'normal', label: copy.normal }, { value: 'large', label: copy.large }]}
              onChange={(textSize) => updatePreferences({ textSize })}
            />
          </section>
          <footer className="settings-bottom">
            <p>{copy.storage}</p>
            <button type="button" className="settings-reset" onClick={resetPreferences}>{copy.reset}</button>
          </footer>
        </motion.div>
      )}
    </dialog>
  )
}
