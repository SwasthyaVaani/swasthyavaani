import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const question = 'अच्छी नींद के लिए क्या करूँ?'
const edited = 'बेहतर नींद की अच्छी आदतें कौन सी हैं?'
const answer = 'यह केवल ब्राउज़र परीक्षण का उत्तर है।'
const conversationId = 'ab570f8e-54c7-4827-a121-196242a18d49'

type VoiceScenario = 'supported' | 'denied' | 'unsupported' | 'empty'

declare global {
  interface Window {
    speechTest: {
      listen: () => void
      heard: (text: string, final?: boolean) => void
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

async function installSpeechDouble(page: Page, scenario: VoiceScenario, hindiVoice = true) {
  await page.addInitScript(({ scenario, hindiVoice }) => {
    window.speechTest = {
      listen() {}, heard() {}, playedVoice: '', isSpeaking: false,
    }
    const Recognition = scenario === 'unsupported' ? undefined : class {
      onstart?: () => void
      onend?: () => void
      onerror?: (event: { error: string }) => void
      onresult?: (event: { results: unknown[] }) => void

      start() {
        if (scenario === 'denied') {
          setTimeout(() => this.onerror?.({ error: 'not-allowed' }), 25)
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
    const synthesis = new EventTarget()
    Object.assign(synthesis, {
      getVoices: () => [
        { name: 'Test English', lang: 'en-IN', localService: true },
        ...(hindiVoice ? [{ name: 'Test Hindi', lang: 'hi-IN', localService: true }] : []),
      ],
      cancel: () => { window.speechTest.isSpeaking = false },
      speak: (utterance: SpeechSynthesisUtterance) => {
        window.speechTest.playedVoice = utterance.voice?.lang ?? ''
        window.speechTest.isSpeaking = true
        utterance.onstart?.(new Event('start') as SpeechSynthesisEvent)
      },
    })
    Object.defineProperty(window, 'speechSynthesis', { value: synthesis })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class { constructor(public text: string) {} },
    })
  }, { scenario, hindiVoice })
}

async function replyWithFixture(page: Page, delay?: Promise<void>) {
  await page.route('**/api/v1/health', (route) => route.fulfill({ json: { status: 'ok', services: { ai: 'configured' } } }))
  await page.route('**/api/v1/chat', async (route) => {
    const { message } = route.request().postDataJSON()
    await delay
    await route.fulfill({ json: {
      question: message, answer, language: 'hi-IN', conversation_id: conversationId,
      safety_notice: 'सामान्य जानकारी।', metadata: { source: 'ai', model: 'test-fixture' },
    } })
  })
}

const composer = (page: Page) => page.getByRole('textbox', { name: 'या अपना सवाल लिखें' })
const submit = (page: Page) => page.getByRole('button', { name: 'सवाल भेजें' })

for (const scenario of ['denied', 'unsupported', 'empty'] as const) {
  test(`speech ${scenario} preserves the text fallback`, async ({ page }) => {
    await installSpeechDouble(page, scenario)
    await page.goto('/')
    await composer(page).fill(question)
    const mic = page.getByRole('button', { name: 'माइक चालू करें' })
    if (scenario === 'unsupported') {
      await expect(mic).toBeDisabled()
      await expect(page.getByText('इस ब्राउज़र में माइक की सुविधा उपलब्ध नहीं है')).toBeVisible()
    } else {
      await mic.click()
      if (scenario === 'empty') {
        await page.evaluate(() => window.speechTest.listen())
        await page.getByRole('button', { name: 'रिकॉर्डिंग रोकें' }).click()
        await expect(page.getByRole('alert')).toContainText('आवाज़ सुनाई नहीं दी')
      } else {
        await expect(page.getByRole('alert')).toContainText('माइक की अनुमति नहीं मिली')
      }
    }
    await expect(composer(page)).toHaveValue(question)
    await expect(submit(page)).toBeEnabled()
  })
}

test('canceling a pending microphone request releases a late audio track', async ({ page }) => {
  await page.addInitScript(() => {
    window.microphoneTest = { trackStopped: false, recognitionStarted: false }
    Object.defineProperty(window, 'SpeechRecognition', { value: class {
      static available() {}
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
  await page.getByRole('button', { name: 'माइक चालू करें' }).click()
  await page.getByRole('button', { name: 'अनुमति का इंतज़ार रद्द करें' }).click()
  await page.evaluate(() => window.microphoneTest.resolvePermission?.())
  await expect.poll(() => page.evaluate(() => window.microphoneTest.trackStopped)).toBe(true)
  expect(await page.evaluate(() => window.microphoneTest.recognitionStarted)).toBe(false)
  await expect(composer(page)).toHaveValue(question)
})

test('voice review, loading, Hindi playback, history, and clear with test fixtures', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await installSpeechDouble(page, 'supported')
  let release!: () => void
  const delayedReply = new Promise<void>((resolve) => { release = resolve })
  await replyWithFixture(page, delayedReply)
  await page.goto('/')
  await page.getByRole('button', { name: 'माइक चालू करें' }).click()
  await expect(page.getByText('माइक की अनुमति का इंतज़ार है')).toBeVisible()
  await expect(page.getByText('सुन रहे हैं…')).toHaveCount(0)
  await page.evaluate(() => window.speechTest.listen())
  await expect(page.getByText('सुन रहे हैं…')).toBeVisible()
  await page.evaluate(() => window.speechTest.heard('अच्छी नींद'))
  await expect(page.locator('.partial-transcript')).toContainText('अच्छी नींद')
  await page.evaluate((text) => window.speechTest.heard(text, true), question)
  await page.getByRole('button', { name: 'रिकॉर्डिंग रोकें' }).click()
  await expect(composer(page)).toHaveValue(question)
  await expect(page.getByText('आपका सवाल तैयार है')).toBeVisible()
  await page.getByRole('button', { name: 'सवाल बदलें' }).click()
  await expect(composer(page)).toBeFocused()
  await composer(page).fill(edited)
  await submit(page).click()
  await expect(page.getByText('जवाब तैयार हो रहा है…')).toBeVisible()
  await expect(submit(page)).toBeDisabled()
  release()
  await expect(page.getByText(answer)).toBeVisible()
  await expect(page.getByText(edited, { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'जवाब सुनें' }).click()
  expect(await page.evaluate(() => window.speechTest.playedVoice)).toBe('hi-IN')
  await page.getByRole('button', { name: 'आवाज़ रोकें' }).click()
  expect(await page.evaluate(() => window.speechTest.isSpeaking)).toBe(false)
  await page.getByRole('button', { name: 'जवाब कॉपी करें' }).click()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(answer)

  await page.getByRole('button', { name: 'एक और सवाल पूछें' }).click()
  await composer(page).fill('इसके बारे में और बताएं।')
  const nextRequest = page.waitForRequest((request) => request.url().endsWith('/api/v1/chat'))
  await submit(page).click()
  expect((await nextRequest).postDataJSON()).toMatchObject({
    conversation_id: conversationId,
    history: [{ question: edited, answer }],
    language: 'hi-IN',
  })
  await expect(page.getByText(answer)).toHaveCount(2)
  await page.getByRole('button', { name: 'बातचीत साफ करें' }).click()
  await expect(page.getByText(answer)).toHaveCount(0)
  await expect(composer(page)).toHaveValue('')
})

test('real backend labels emergency information and allows reading without a Hindi voice', async ({ page }) => {
  await installSpeechDouble(page, 'unsupported', false)
  await page.goto('/')
  await composer(page).fill('मुझे सांस नहीं आ रही है।')
  await submit(page).click()
  await expect(page.getByText('सुरक्षा सूचना', { exact: true })).toBeVisible()
  await expect(page.getByText(/भारत में हैं, तो 112/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'जवाब सुनें' })).toBeDisabled()
  await expect(page.getByText('इस डिवाइस पर हिंदी आवाज़ उपलब्ध नहीं है। आप जवाब पढ़ सकते हैं।')).toBeVisible()
})

test('real backend unconfigured error preserves the question and supports retry', async ({ page, request }) => {
  const health = await (await request.get('/api/v1/health')).json()
  test.skip(health.services.ai !== 'unconfigured', 'Run with no AI key to verify the unconfigured path')
  await page.goto('/')
  await expect(page.getByText('AI जवाब चालू करने के लिए सर्वर पर API कुंजी जोड़ें।')).toBeVisible()
  await composer(page).fill(question)
  const first = page.waitForResponse((r) => r.url().endsWith('/api/v1/chat'))
  await submit(page).click()
  expect((await first).status()).toBe(503)
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(composer(page)).toHaveValue(question)
  const second = page.waitForResponse((r) => r.url().endsWith('/api/v1/chat'))
  await page.getByRole('button', { name: 'फिर से भेजें' }).click()
  expect((await second).status()).toBe(503)
  await expect(composer(page)).toHaveValue(question)
})

test('an offline submission keeps the typed draft', async ({ page, context }) => {
  await page.goto('/')
  await composer(page).fill(question)
  await context.setOffline(true)
  await expect(page.getByText('इंटरनेट कनेक्शन उपलब्ध नहीं है। आपका सवाल यहाँ रहेगा।')).toBeVisible()
  await submit(page).click()
  await expect(page.getByRole('alert')).toContainText('कनेक्शन आने पर फिर भेजें')
  await expect(composer(page)).toHaveValue(question)
  await context.setOffline(false)
  await expect(submit(page)).toBeEnabled()
})

test('phone layout fits and exposes navigation and the typed question', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'मेनू खोलें' }).click()
  await page.getByRole('navigation').getByRole('link', { name: 'हमारे बारे में' }).click()
  await expect(page.getByRole('heading', { name: 'स्वास्थ्यवाणी के बारे में' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'मेनू खोलें' })).toHaveAttribute('aria-expanded', 'false')
  await expect(composer(page)).toBeEditable()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})
