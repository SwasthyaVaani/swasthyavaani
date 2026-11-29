import { Activity, ChevronDown, Globe2, Menu, MessageCircle, Settings, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { websiteCopy } from '../i18n/copy'
import { LANGUAGES, UI_LANGUAGES } from '../preferences/config'
import type { ConversationLanguage, UiLanguage } from '../preferences/config'
import { usePreferences } from '../preferences/usePreferences'

export function Brand({ label }: { label: string }) {
  return (
    <a className="brand" href="#home" aria-label={label}>
      <span className="brand-mark"><Activity size={21} strokeWidth={2.2} aria-hidden="true" /></span>
      <span lang="en">Swasthya<span>Vaani</span></span>
    </a>
  )
}

export function SiteHeader({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { preferences, updatePreferences } = usePreferences()
  const copy = websiteCopy[preferences.uiLanguage]
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeSection, setActiveSection] = useState(window.location.hash || '#home')
  const navigation = [
    { href: '#home', label: copy.home },
    { href: '#about', label: copy.about },
    { href: '#safety', label: copy.safety },
  ]

  useEffect(() => {
    function updateSection() {
      setActiveSection(window.location.hash || '#home')
    }

    window.addEventListener('hashchange', updateSection)
    return () => window.removeEventListener('hashchange', updateSection)
  }, [])

  return (
    <header className="site-header">
      <div className="shell header-inner">
        <Brand label={copy.brandHome} />
        <div className={menuOpen ? 'header-panel is-open' : 'header-panel'} id="header-panel">
          <nav aria-label={copy.nav} className="site-nav">
            {navigation.map(({ href, label }) => (
              <a href={href} key={href} aria-current={activeSection === href ? 'location' : undefined}
                onClick={() => setMenuOpen(false)}>{label}</a>
            ))}
          </nav>
          <div className="header-languages">
            <label className="language-control">
              <Globe2 size={16} aria-hidden="true" />
              <span className="sr-only">{copy.websiteLanguage}</span>
              <select value={preferences.uiLanguage} title={copy.websiteLanguage}
                onChange={(event) => updatePreferences({ uiLanguage: event.target.value as UiLanguage })}>
                {Object.entries(UI_LANGUAGES).map(([value, label]) => (
                  <option key={value} value={value} lang={value}>{label}</option>
                ))}
              </select>
              <ChevronDown className="language-chevron" size={13} aria-hidden="true" />
            </label>
            <label className="language-control conversation-language-control">
              <MessageCircle size={16} aria-hidden="true" />
              <span className="sr-only">{copy.conversationLanguage}</span>
              <select value={preferences.conversationLanguage} title={copy.conversationLanguage}
                onChange={(event) => updatePreferences({ conversationLanguage: event.target.value as ConversationLanguage })}>
                {Object.entries(LANGUAGES).map(([value, { label, locale }]) => (
                  <option key={value} value={value} lang={locale}>{label}</option>
                ))}
              </select>
              <ChevronDown className="language-chevron" size={13} aria-hidden="true" />
            </label>
          </div>
        </div>
        <div className="header-controls">
          <button className="icon-button settings-trigger" type="button"
            aria-label={copy.settings} title={copy.settings} aria-haspopup="dialog"
            onClick={() => { setMenuOpen(false); onOpenSettings() }}>
            <Settings size={20} aria-hidden="true" />
          </button>
          <button
            className="icon-button mobile-menu"
            type="button"
            aria-label={menuOpen ? copy.closeMenu : copy.openMenu}
            aria-controls="header-panel"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
          </button>
        </div>
      </div>
    </header>
  )
}
