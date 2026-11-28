import { Activity, ChevronDown, Languages, Menu, X } from 'lucide-react'
import { useState } from 'react'

const navigation = [
  { href: '#home', label: 'होम' },
  { href: '#about', label: 'हमारे बारे में' },
  { href: '#safety', label: 'सुरक्षा' },
]

export function Brand() {
  return (
    <a className="brand" href="#home" aria-label="स्वास्थ्यवाणी होम">
      <Activity className="brand-mark" aria-hidden="true" />
      <span lang="en">Swasthya<span>Vaani</span></span>
    </a>
  )
}

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="site-header" id="home">
      <div className="shell header-inner">
        <Brand />
        <nav aria-label="मुख्य नेविगेशन" className={menuOpen ? 'site-nav is-open' : 'site-nav'} id="main-nav">
          {navigation.map(({ href, label }) => (
            <a href={href} key={href} onClick={() => setMenuOpen(false)}>{label}</a>
          ))}
        </nav>
        <div className="header-controls">
          <label className="language-control">
            <Languages size={17} aria-hidden="true" />
            <span className="sr-only">भाषा</span>
            <select defaultValue="hi-IN">
              <option value="hi-IN">हिंदी</option>
            </select>
            <ChevronDown className="language-chevron" size={14} aria-hidden="true" />
          </label>
          <button
            className="mobile-menu icon-button"
            type="button"
            aria-label={menuOpen ? 'मेनू बंद करें' : 'मेनू खोलें'}
            aria-controls="main-nav"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
    </header>
  )
}
