import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const storageKey = 'swasthyavaani.preferences.v1'
const paletteLabels = [
  ['emerald', 'Clinical Emerald'], ['ocean', 'Ocean Blue'],
  ['indigo', 'Lavender Indigo'], ['terracotta', 'Warm Terracotta'],
] as const

async function openSettings(page: Page) {
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await expect(settings).toBeVisible()
  return settings
}

async function themeColours(page: Page) {
  return page.evaluate(() => {
    const sample = document.createElement('span')
    document.body.append(sample)
    const resolve = (property: string) => {
      sample.style.color = `var(${property})`
      return getComputedStyle(sample).color
    }
    const values = {
      page: resolve('--page'), surface: resolve('--surface'), text: resolve('--text'),
      muted: resolve('--muted'), accent: resolve('--accent'), onAccent: resolve('--on-accent'),
      focus: resolve('--focus'),
    }
    sample.remove()
    return values
  })
}

function relativeLuminance(colour: string) {
  const match = colour.match(/^rgba?\(\s*([\d.]+),\s*([\d.]+),\s*([\d.]+)/)
  if (!match) throw new Error(`Unexpected computed colour ${colour}`)
  const [red, green, blue] = match.slice(1).map(Number).map((value) => {
    const s = value / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function contrast(first: string, second: string) {
  const a = relativeLuminance(first)
  const b = relativeLuminance(second)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

test('system theme follows the browser and explicit themes survive reload', async ({ page }) => {
  const root = page.locator('html')
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await expect(root).toHaveAttribute('data-theme', 'light')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(root).toHaveAttribute('data-theme', 'dark')
  const settings = await openSettings(page)
  await expect(settings.getByRole('radio', { name: 'System', exact: true })).toBeChecked()
  await settings.getByText('Light', { exact: true }).click()
  await expect(root).toHaveAttribute('data-theme', 'light')
  await page.reload()
  await expect(root).toHaveAttribute('data-theme', 'light')
  await (await openSettings(page)).getByText('Dark', { exact: true }).click()
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(root).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(root).toHaveAttribute('data-theme', 'dark')
  await (await openSettings(page)).getByText('System', { exact: true }).click()
  await expect(root).toHaveAttribute('data-theme', 'light')
})

for (const theme of ['Light', 'Dark'] as const) {
  test(`${theme} applies four distinctive palettes with readable controls`, async ({ page }) => {
    await page.goto('/')
    const settings = await openSettings(page)
    await settings.getByText(theme, { exact: true }).click()
    const accents = new Set<string>()
    for (const [id, label] of paletteLabels) {
      await settings.getByText(label, { exact: true }).click()
      await expect(page.locator('html')).toHaveAttribute('data-palette', id)
      await expect(settings.getByRole('radio', { name: label })).toBeChecked()
      const colour = await themeColours(page)
      accents.add(colour.accent)
      expect(contrast(colour.text, colour.page), `${id} page text`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(colour.muted, colour.surface), `${id} secondary text`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(colour.onAccent, colour.accent), `${id} primary action`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(colour.focus, colour.surface), `${id} focus outline`).toBeGreaterThanOrEqual(3)
      await expect(page.locator('.primary-link')).toHaveCSS('background-color', colour.accent)
    }
    expect(accents.size).toBe(4)
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-palette', 'terracotta')
  })
}

test('saved appearance is applied before React starts', async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, JSON.stringify({
    theme: 'dark', palette: 'indigo', uiLanguage: 'hi', reducedMotion: true,
    textSize: 'large', highContrast: true,
  })), storageKey)
  await page.route(/\/src\/main\.tsx|\/assets\/index-[^/]+\.js/, (route) => route.abort())
  await page.goto('/')
  const root = page.locator('html')
  await expect(root).toHaveAttribute('data-theme', 'dark')
  await expect(root).toHaveAttribute('data-palette', 'indigo')
  await expect(root).toHaveAttribute('lang', 'hi')
  await expect(root).toHaveAttribute('data-motion', 'reduce')
  await expect(root).toHaveAttribute('data-text-size', 'large')
  await expect(root).toHaveAttribute('data-contrast', 'high')
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(0)
})

test('language settings are independent, persist, and reset with accessibility settings', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('combobox', { name: 'Website language' })).toHaveValue('en')
  await expect(page.getByRole('combobox', { name: 'Conversation language' })).toHaveValue('hi')
  await page.getByRole('combobox', { name: 'Conversation language' }).selectOption('bho')
  await expect(page.getByRole('heading', { name: 'Your health assistant' })).toBeVisible()
  const settings = await openSettings(page)
  await settings.getByText('Lavender Indigo', { exact: true }).click()
  await settings.getByRole('checkbox', { name: 'Reduce motion' }).check()
  await settings.getByRole('checkbox', { name: 'Increase contrast' }).check()
  await settings.getByText('Large', { exact: true }).click()
  await expect(page.locator('html')).toHaveCSS('font-size', '18px')
  await settings.getByRole('group', { name: 'Website language', exact: true }).getByText('हिन्दी').click()
  const hindiSettings = page.getByRole('dialog', { name: 'सेटिंग्स' })
  await expect(hindiSettings.getByRole('radio', { name: 'भोजपुरी' })).toBeChecked()
  await hindiSettings.press('Escape')
  await expect(hindiSettings).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'सेटिंग्स', exact: true })).toBeFocused()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce')
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high')
  await expect(page.locator('html')).toHaveAttribute('data-text-size', 'large')
  await expect(page.getByRole('combobox', { name: 'बातचीत की भाषा' })).toHaveValue('bho')
  await page.getByRole('button', { name: 'सेटिंग्स', exact: true }).click()
  await hindiSettings.getByRole('button', { name: 'मूल सेटिंग्स वापस लाएँ' }).click()
  const englishSettings = page.getByRole('dialog', { name: 'Settings' })
  await expect(englishSettings.getByRole('radio', { name: 'System' })).toBeChecked()
  await expect(englishSettings.getByRole('radio', { name: 'Clinical Emerald' })).toBeChecked()
  await expect(englishSettings.getByRole('group', { name: 'Conversation language' }).getByRole('radio', { name: 'हिन्दी' })).toBeChecked()
  await expect(englishSettings.getByRole('checkbox', { name: 'Reduce motion' })).not.toBeChecked()
  await expect(englishSettings.getByRole('checkbox', { name: 'Increase contrast' })).not.toBeChecked()
  await expect(page.locator('html')).toHaveCSS('font-size', '16px')
  await englishSettings.getByRole('button', { name: 'Close settings' }).click()
  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Website language' })).toHaveValue('en')
  await expect(page.getByRole('combobox', { name: 'Conversation language' })).toHaveValue('hi')
})

for (const width of [390, 768, 1440]) {
  test(`navigation and settings stay usable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const menu = page.getByRole('button', { name: 'Open menu' })
    if (await menu.isVisible()) {
      await menu.click()
      await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible()
      await expect(page.getByRole('combobox', { name: 'Conversation language' })).toBeVisible()
    }
    const settings = await openSettings(page)
    await expect(settings.getByText('Accessibility')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    const box = await settings.boundingBox()
    expect(box?.width).toBeLessThanOrEqual(width)
    await settings.getByRole('button', { name: 'Close settings' }).click()
    await expect(page.getByRole('button', { name: 'Settings', exact: true })).toBeFocused()
  })
}

test('a selected voice survives reload and drives the voice preview', async ({ page }) => {
  await page.addInitScript(() => {
    class SynthesisFixture extends EventTarget {
      getVoices() {
        return [
          { name: 'Hindi One', voiceURI: 'hi-one', lang: 'hi-IN', localService: true },
          { name: 'Hindi Two', voiceURI: 'hi-two', lang: 'hi-IN', localService: true },
        ]
      }
      speak(utterance: SpeechSynthesisUtterance) {
        document.documentElement.setAttribute('data-test-voice', utterance.voice?.voiceURI ?? '')
        utterance.onstart?.(new Event('start') as SpeechSynthesisEvent)
      }
      cancel() {}
    }
    Object.defineProperty(window, 'speechSynthesis', { value: new SynthesisFixture() })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class {} })
  })
  await page.goto('/')
  let settings = await openSettings(page)
  await settings.getByRole('combobox', { name: 'Preferred speech voice' }).selectOption('hi-two')
  await page.reload()
  settings = await openSettings(page)
  await expect(settings.getByRole('combobox', { name: 'Preferred speech voice' })).toHaveValue('hi-two')
  await settings.getByRole('button', { name: 'Preview voice' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-test-voice', 'hi-two')
  await settings.getByRole('button', { name: 'Stop preview' }).click()
  await settings.getByRole('button', { name: 'Reset to defaults' }).click()
  await expect(settings.getByRole('combobox', { name: 'Preferred speech voice' })).toHaveValue('')
})
