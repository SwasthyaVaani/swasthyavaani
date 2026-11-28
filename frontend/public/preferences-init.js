// Runs before the stylesheet applies. Keep these display defaults in sync with preferences/config.ts.
(() => {
  let saved = {}
  try {
    saved = JSON.parse(localStorage.getItem('swasthyavaani.preferences.v1')) ?? {}
  } catch {
    // System appearance is still available when storage is blocked.
  }
  const root = document.documentElement
  const systemTheme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  root.dataset.theme = saved.theme === 'light' || saved.theme === 'dark' ? saved.theme : systemTheme
  root.dataset.palette = ['emerald', 'ocean', 'indigo', 'terracotta'].includes(saved.palette) ? saved.palette : 'emerald'
  root.dataset.textSize = saved.textSize === 'large' ? 'large' : 'normal'
  root.dataset.motion = saved.reducedMotion === true ? 'reduce' : 'system'
  root.dataset.contrast = saved.highContrast === true ? 'high' : 'normal'
  root.lang = saved.uiLanguage === 'hi' ? 'hi' : 'en'
})()
