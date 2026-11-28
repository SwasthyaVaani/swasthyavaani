import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const question = 'अच्छी नींद के लिए क्या करूँ?'
const edited = 'बेहतर नींद की अच्छी आदतें कौन सी हैं?'
const followUp = 'इसके बारे में और बताएं।'

const languages = {
  en: {
    label: 'English', locale: 'en-IN', question: 'How does sleep affect health?',
    answer: 'English browser test fixture.', id: 'a2ea5535-7517-4400-ab42-25182cbccb23',
  },
  hi: {
    label: 'हिन्दी', locale: 'hi-IN', question,
    answer: 'यह केवल ब्राउज़र परीक्षण का उत्तर है।', id: 'ab570f8e-54c7-4827-a121-196242a18d49',
  },
  bho: {
    label: 'भोजपुरी', locale: 'bho', question: 'नींद से सेहत पर का असर पड़ेला?',
    answer: 'ई खाली ब्राउज़र जाँच के जवाब बा।', id: 'b2e05b00-eaff-46b5-8c37-7ccea1a95fcb',
  },
  mag: {
    label: 'मगही', locale: 'mag', question: 'नींद से सेहत पर का असर पड़ऽ हइ?',
    answer: 'ई खाली ब्राउज़र जाँच के जवाब हइ।', id: 'c9d4af48-abcf-412d-82d1-358209f745e9',
  },
} as const

type Language = keyof typeof languages
type VoiceScenario = 'supported' | 'denied' | 'unsupported' | 'language-unsupported' | 'network-once' | 'empty'
type VoiceOption = { voiceURI: string; name: string; lang: string; localService: boolean }

declare global {
  interface Window {
    speechTest: {
      listen: () => void
      heard: (text: string, final?: boolean) => void
      requestedLocales: string[]
      playedVoice: string
      isSpeaking: boolean
    }
    microphoneTest: {
      resolvePermission?: () => void
      trackStopped: boolean
      recognitionStarted: boolean
    }
  }
}

const englishVoice = { voiceURI: 'voice-en', name: 'Test English', lang: 'en-IN', localService: true }
const hindiVoice = { voiceURI: 'voice-hi', name: 'Test Hindi', lang: 'hi-IN', localService: true }
const bhojpuriVoice = { voiceURI: 'voice-bho', name: 'Test Bhojpuri', lang: 'bho-IN', localService: true }

async function installSpeechDouble(page: Page, scenario: VoiceScenario, voices: VoiceOption[] = [englishVoice, hindiVoice]) {
  await page.addInitScript(({ scenario, voices }) => {
    window.speechTest = {
      listen() {}, heard() {}, requestedLocales: [], playedVoice: '', isSpeaking: false,
    }
    const Recognition = scenario === 'unsupported' ? undefined : class {
      lang = ''
      processLocally = false
      onstart?: () => void
      onend?: () => void
      onerror?: (event: { error: string }) => void
      onresult?: (event: { results: unknown[] }) => void

      start() {
        window.speechTest.requestedLocales.push(this.lang)
        const firstNetworkFailure = scenario === 'network-once' && window.speechTest.requestedLocales.length === 1
        if (scenario === 'denied' || scenario === 'language-unsupported' || firstNetworkFailure) {
          const error = firstNetworkFailure ? 'network' : scenario === 'denied' ? 'not-allowed' : 'language-not-supported'
          setTimeout(() => this.onerror?.({ error }), 25)
          return
        }
        window.speechTest.listen = () => this.onstart?.()
        window.speechTest.heard = (text, final = false) => {
          this.onresult?.({ results: [{ isFinal: final, 0: { transcript: text } }] })
        }
      }
      stop() { setTimeout(() => this.onend?.(), 25) }
      abort() { this.onend?.() }
    }
    Object.defineProperty(window, 'SpeechRecognition', { value: Recognition })
    Object.defineProperty(window, 'webkitSpeechRecognition', { value: Recognition })
    if (scenario === 'language-unsupported') {
      Object.defineProperty(Recognition, 'available', {
        value: async ({ langs, processLocally }: { langs: string[]; processLocally: boolean }) => (
          processLocally && ['bho', 'mag'].includes(langs[0]) ? 'available' : 'unavailable'
        ),
      })
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        value: async () => ({ getAudioTracks: () => [{ stop() {} }] }),
      })
    }

    class Synthesis extends EventTarget {
      paused = false
      utterance?: SpeechSynthesisUtterance

      getVoices() { return voices }
      cancel() {
        this.utterance = undefined
        window.speechTest.isSpeaking = false
      }
      speak(utterance: SpeechSynthesisUtterance) {
        this.utterance = utterance
        window.speechTest.playedVoice = utterance.voice?.lang ?? ''
        window.speechTest.isSpeaking = true
        utterance.onstart?.(new Event('start') as SpeechSynthesisEvent)
      }
      pause() {
        this.paused = true
        this.utterance?.onpause?.(new Event('pause') as SpeechSynthesisEvent)
      }
      resume() {
        this.paused = false
        this.utterance?.onresume?.(new Event('resume') as SpeechSynthesisEvent)
      }
    }

    Object.defineProperty(window, 'speechSynthesis', { value: new Synthesis() })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class { constructor(public text: string) {} },
    })
  }, { scenario, voices })
}

function fixture(message: string, selected: Language, answerLanguage = selected, source: 'ai' | 'safety' = 'ai') {
  const noticeLanguage = answerLanguage === 'en' ? 'en' : 'hi'
  return {
    question: message,
    answer: source === 'safety' ? 'परीक्षण की सुरक्षा सूचना।' : languages[answerLanguage].answer,
    language: languages[answerLanguage].locale,
    conversation_language: selected,
    answer_language: answerLanguage,
    safety_notice_language: noticeLanguage,
    conversation_id: languages[selected].id,
    safety_notice: noticeLanguage === 'en' ? 'General information only.' : 'सामान्य जानकारी।',
    metadata: { source, model: source === 'ai' ? 'test-fixture' : null },
  }
}

async function replyWithFixture(page: Page, delay?: Promise<void>) {
  await page.route('**/api/v1/chat', async (route) => {
    const { message, conversation_language: language } = route.request().postDataJSON()
    await delay
    await route.fulfill({ json: fixture(message, language) })
  })
}

const composer = (page: Page) => page.getByRole('textbox', { name: 'Or type your question' })
const submit = (page: Page) => page.getByRole('button', { name: 'Send question' })
const mic = (page: Page) => page.getByRole('button', { name: 'Start microphone' })
const conversationLanguage = (page: Page) => page.getByRole('combobox', { name: 'Conversation language' })
const websiteLanguage = (page: Page) => page.getByRole('combobox', { name: 'Website language' })
const chatRequest = (page: Page) => page.waitForRequest((request) => request.url().endsWith('/api/v1/chat'))
const log = (page: Page) => page.getByRole('log', { name: 'Questions and answers' })
const turnFor = (page: Page, text: string) => log(page).getByRole('article').filter({ hasText: text })

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/health', (route) => route.fulfill({
    json: { status: 'ok', services: { ai: 'configured' } },
  }))
  // These browser regression tests use explicit fixtures. No chat request can reach a live key.
  await page.route('**/api/v1/chat', (route) => route.abort())
})

for (const scenario of ['denied', 'unsupported', 'empty'] as const) {
  test(`speech fixture: ${scenario} keeps a typed draft and text fallback`, async ({ page }) => {
    await installSpeechDouble(page, scenario)
    await page.goto('/')
    await composer(page).fill(question)
    if (scenario === 'unsupported') {
      await expect(mic(page)).toBeDisabled()
      await expect(page.getByText('This browser cannot recognize speech')).toBeVisible()
    } else {
      await mic(page).click()
      if (scenario === 'empty') {
        await page.evaluate(() => window.speechTest.listen())
        await page.getByRole('button', { name: 'Stop recording' }).click()
        await expect(page.getByRole('alert')).toContainText('No words were recognized')
      } else {
        await expect(page.getByText('Microphone permission was denied', { exact: true })).toBeVisible()
        await expect(page.getByRole('alert')).toContainText('Allow it in your browser settings')
      }
    }
    await expect(composer(page)).toHaveValue(question)
    await expect(submit(page)).toBeEnabled()
  })
}

for (const dialect of ['bho', 'mag'] as const) {
  test(`speech fixture: unsupported ${dialect} requests the exact dialect tag and still sends text`, async ({ page }) => {
    await installSpeechDouble(page, 'language-unsupported')
    await replyWithFixture(page)
    await page.goto('/')
    await conversationLanguage(page).selectOption(dialect)
    await mic(page).click()
    await expect(page.getByText('Speech recognition is unavailable for this language')).toBeVisible()
    await expect(page.getByRole('alert')).toContainText('does not support the selected conversation language')
    await expect(mic(page)).toBeDisabled()
    expect(await page.evaluate(() => window.speechTest.requestedLocales)).toEqual([dialect])
    await composer(page).fill(languages[dialect].question)
    const sent = chatRequest(page)
    await submit(page).click()
    expect((await sent).postDataJSON()).toMatchObject({ conversation_language: dialect })
    await expect(log(page).getByText(languages[dialect].answer)).toBeVisible()
  })

  test(`unverified ${dialect} speech uses typed fallback without starting the microphone`, async ({ page }) => {
    await installSpeechDouble(page, 'supported')
    await page.goto('/')
    await conversationLanguage(page).selectOption(dialect)
    await expect(page.getByText('Speech recognition is unavailable for this language')).toBeVisible()
    await expect(mic(page)).toBeDisabled()
    expect(await page.evaluate(() => window.speechTest.requestedLocales)).toEqual([])
    await composer(page).fill(languages[dialect].question)
    await expect(submit(page)).toBeEnabled()
  })
}

test('a temporary speech-service outage stays retryable after changing languages', async ({ page }) => {
  await installSpeechDouble(page, 'network-once')
  await page.goto('/')
  await composer(page).fill(question)
  await mic(page).click()
  await expect(page.getByRole('alert')).toContainText('The speech recognition service could not be reached')
  await conversationLanguage(page).selectOption('en')
  await conversationLanguage(page).selectOption('hi')
  await expect(composer(page)).toHaveValue(question)
  await mic(page).click()
  await page.evaluate(() => window.speechTest.listen())
  await expect(page.getByText('Listening…')).toBeVisible()
  expect(await page.evaluate(() => window.speechTest.requestedLocales)).toEqual(['hi-IN', 'hi-IN'])
})

test('canceling a pending microphone request releases a late audio track', async ({ page }) => {
  await page.addInitScript(() => {
    window.microphoneTest = { trackStopped: false, recognitionStarted: false }
    Object.defineProperty(window, 'SpeechRecognition', { value: class {
      static available() { return Promise.resolve('unavailable') }
      start() { window.microphoneTest.recognitionStarted = true }
      abort() {}
    } })
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: () => new Promise((resolve) => {
      window.microphoneTest.resolvePermission = () => resolve({
        getAudioTracks: () => [{ stop: () => { window.microphoneTest.trackStopped = true } }],
      })
    }) })
  })
  await page.goto('/')
  await composer(page).fill(question)
  await mic(page).click()
  await page.getByRole('button', { name: 'Cancel microphone request' }).click()
  await page.evaluate(() => window.microphoneTest.resolvePermission?.())
  await expect.poll(() => page.evaluate(() => window.microphoneTest.trackStopped)).toBe(true)
  expect(await page.evaluate(() => window.microphoneTest.recognitionStarted)).toBe(false)
  await expect(composer(page)).toHaveValue(question)
})

test('speech fixtures exercise transcript review, loading, Hindi play/pause/resume/replay, copy and clear', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await installSpeechDouble(page, 'supported')
  let release!: () => void
  const delayedReply = new Promise<void>((resolve) => { release = resolve })
  await replyWithFixture(page, delayedReply)
  await page.goto('/')
  await mic(page).click()
  await expect(page.getByText('Waiting for microphone permission')).toBeVisible()
  await expect(page.getByText('Listening…')).toHaveCount(0)
  await page.evaluate(() => window.speechTest.listen())
  await expect(page.getByText('Listening…')).toBeVisible()
  expect(await page.evaluate(() => window.speechTest.requestedLocales)).toEqual(['hi-IN'])
  await page.evaluate(() => window.speechTest.heard('अच्छी नींद'))
  await expect(page.locator('.partial-transcript')).toContainText('अच्छी नींद')
  await page.evaluate((text) => window.speechTest.heard(text, true), question)
  await page.getByRole('button', { name: 'Stop recording' }).click()
  await expect(composer(page)).toHaveValue(question)
  await expect(page.getByText('Your transcript is ready')).toBeVisible()
  await page.getByRole('button', { name: 'Edit transcript' }).click()
  await expect(composer(page)).toBeFocused()
  await composer(page).fill(edited)
  await submit(page).click()
  await expect(page.getByText('Preparing your answer…')).toBeVisible()
  await expect(submit(page)).toBeDisabled()
  release()

  const turn = turnFor(page, edited)
  await expect(turn.getByText(languages.hi.answer)).toBeVisible()
  await turn.getByRole('button', { name: 'Play answer' }).click()
  expect(await page.evaluate(() => window.speechTest.playedVoice)).toBe('hi-IN')
  await turn.getByRole('button', { name: 'Pause', exact: true }).click()
  await expect(turn.getByText('Playback paused')).toBeVisible()
  await turn.getByRole('button', { name: 'Resume', exact: true }).click()
  await expect(turn.getByText('Reading the answer…')).toBeVisible()
  await turn.getByRole('button', { name: 'Stop playback' }).click()
  expect(await page.evaluate(() => window.speechTest.isSpeaking)).toBe(false)
  await turn.getByRole('button', { name: 'Replay answer' }).click()
  expect(await page.evaluate(() => window.speechTest.isSpeaking)).toBe(true)
  await turn.getByRole('button', { name: 'Stop playback' }).click()
  await turn.getByRole('button', { name: 'Copy answer' }).click()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(languages.hi.answer)

  await page.getByRole('button', { name: 'Ask another question' }).click()
  await expect(composer(page)).toBeFocused()
  await page.getByRole('button', { name: 'Clear conversation' }).click()
  await expect(page.getByText(languages.hi.answer)).toHaveCount(0)
  await expect(composer(page)).toHaveValue('')
})

test('four selected conversation languages reach the API and retain independent in-tab memory', async ({ page }) => {
  await installSpeechDouble(page, 'unsupported')
  await replyWithFixture(page)
  await page.goto('/')

  for (const [code, language] of Object.entries(languages)) {
    await conversationLanguage(page).selectOption(code)
    await expect(websiteLanguage(page)).toHaveValue('en')
    await expect(composer(page)).toHaveAttribute('lang', language.locale)
    await composer(page).fill(language.question)
    const request = chatRequest(page)
    await submit(page).click()
    expect((await request).postDataJSON()).toEqual({ message: language.question, conversation_language: code, history: [] })
    const turn = turnFor(page, language.question)
    await expect(turn.locator('.answer-language')).toHaveText(language.label)
    await expect(turn.getByText(language.answer)).toHaveAttribute('lang', language.locale)
    await expect(turn.locator('.answer-notice')).toHaveAttribute('lang', code === 'en' ? 'en-IN' : 'hi-IN')
  }

  const magDraft = 'मगही में एक अउर सवाल'
  await composer(page).fill(magDraft)
  await conversationLanguage(page).selectOption('hi')
  await expect(composer(page)).toHaveValue('')
  await composer(page).fill(followUp)
  const request = chatRequest(page)
  await submit(page).click()
  expect((await request).postDataJSON()).toEqual({
    message: followUp, conversation_language: 'hi', conversation_id: languages.hi.id,
    history: [{ question, answer: languages.hi.answer }],
  })
  await expect(log(page).getByRole('article')).toHaveCount(5)
  await conversationLanguage(page).selectOption('mag')
  await expect(composer(page)).toHaveValue(magDraft)
})

test('reviewed safety text uses its actual language and voice after a dialect question', async ({ page }) => {
  await installSpeechDouble(page, 'unsupported')
  await page.route('**/api/v1/chat', async (route) => {
    const { message } = route.request().postDataJSON()
    await route.fulfill({ json: fixture(message, 'bho', 'hi', 'safety') })
  })
  await page.goto('/')
  await conversationLanguage(page).selectOption('bho')
  await composer(page).fill('हमरा साँस नइ आवत।')
  await submit(page).click()
  const turn = turnFor(page, 'हमरा साँस नइ आवत।')
  await expect(turn.locator('.question-bubble p')).toHaveAttribute('lang', 'bho')
  await expect(turn.locator('.answer-label')).toContainText('Safety information')
  await expect(turn.locator('.answer-text')).toHaveAttribute('lang', 'hi-IN')
  await expect(turn.locator('.answer-notice')).toHaveAttribute('lang', 'hi-IN')
  await turn.getByRole('button', { name: 'Play answer' }).click()
  expect(await page.evaluate(() => window.speechTest.playedVoice)).toBe('hi-IN')
  await expect(turn.getByText(/Hindi voice approximation/)).toHaveCount(0)
})

test('a dialect reply prefers a matching voice and Hindi approximation requires opt-in', async ({ page }) => {
  await installSpeechDouble(page, 'unsupported', [englishVoice, hindiVoice, bhojpuriVoice])
  await replyWithFixture(page)
  await page.goto('/')
  await conversationLanguage(page).selectOption('bho')
  await composer(page).fill(languages.bho.question)
  await submit(page).click()
  const bhoTurn = turnFor(page, languages.bho.question)
  await bhoTurn.getByRole('button', { name: 'Play answer' }).click()
  expect(await page.evaluate(() => window.speechTest.playedVoice)).toBe('bho-IN')
  await bhoTurn.getByRole('button', { name: 'Stop playback' }).click()

  await conversationLanguage(page).selectOption('mag')
  await composer(page).fill(languages.mag.question)
  await submit(page).click()
  const magTurn = turnFor(page, languages.mag.question)
  await expect(magTurn.getByRole('button', { name: 'Play answer' })).toBeDisabled()
  await expect(magTurn.getByText(/A compatible voice is unavailable/)).toBeVisible()

  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  const settings = page.getByRole('dialog', { name: 'Settings' })
  const approximate = settings.getByRole('checkbox', { name: 'Allow Hindi voice as an approximation' })
  await expect(approximate).not.toBeChecked()
  await approximate.check()
  await settings.getByRole('button', { name: 'Close settings' }).click()
  await expect(magTurn.getByText(/Hindi voice approximation/)).toBeVisible()
  await magTurn.getByRole('button', { name: 'Play answer' }).click()
  expect(await page.evaluate(() => window.speechTest.playedVoice)).toBe('hi-IN')
})

test('localized provider error keeps the draft and retry stays available', async ({ page }) => {
  await page.route('**/api/v1/health', (route) => route.fulfill({
    json: { status: 'ok', services: { ai: 'unconfigured' } },
  }))
  await page.route('**/api/v1/chat', (route) => route.fulfill({
    status: 503, json: { detail: { code: 'ai_unconfigured', message: 'Undisplayed server diagnostic' } },
  }))
  await page.goto('/')
  await expect(page.getByText('AI answers are unavailable until a provider key is configured on the server.')).toBeVisible()
  await composer(page).fill(question)
  await submit(page).click()
  await expect(page.getByRole('alert')).toContainText('AI replies need an API key configured on the server.')
  await expect(composer(page)).toHaveValue(question)

  await websiteLanguage(page).selectOption('hi')
  await expect(page.getByRole('alert')).toContainText('सर्वर पर API कुंजी सेट करनी है')
  const retry = chatRequest(page)
  await page.getByRole('button', { name: 'फिर से भेजें' }).click()
  expect((await retry).postDataJSON()).toEqual({ message: question, conversation_language: 'hi', history: [] })
  await expect(page.getByRole('textbox', { name: 'या अपना सवाल लिखें' })).toHaveValue(question)
})

test('an offline submission keeps the typed draft', async ({ page, context }) => {
  await page.goto('/')
  await composer(page).fill(question)
  await context.setOffline(true)
  await expect(page.getByText('You are offline. Your question will stay here.')).toBeVisible()
  await submit(page).click()
  await expect(page.getByRole('alert')).toContainText('Reconnect and send your question again.')
  await expect(composer(page)).toHaveValue(question)
  await context.setOffline(false)
  await expect(submit(page)).toBeEnabled()
})

test('phone layout fits and exposes navigation and the typed question', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.getByRole('navigation').getByRole('link', { name: 'About' }).click()
  await expect(page.getByRole('heading', { name: 'About SwasthyaVaani' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open menu' })).toHaveAttribute('aria-expanded', 'false')
  await expect(composer(page)).toBeEditable()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})
