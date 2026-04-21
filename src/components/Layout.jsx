import { NavLink, useLocation } from 'react-router-dom'
import { useData } from '../hooks/useData.jsx'
import { exportJson } from '../utils/excel.js'

export default function Layout({ children }) {
  const { venues, items, addVenue, showToast, ...data } = useData()
  const [currentVenue, setCurrentVenue] = useVenue()

  const bibleCount = items.filter((i) => i.venue === currentVenue).length
  const parCount = (data.pars || []).filter((p) => p.venue === currentVenue).length

  const handleAddVenue = () => {
    const name = window.prompt('New venue name:')
    if (name?.trim()) {
      addVenue(name.trim())
      setCurrentVenue(name.trim())
      showToast(`Venue “${name.trim()}” added`)
    }
  }

  const handleExportJson = () => {
    exportJson(data)
    showToast('bible.json downloaded — commit to /public/data/ in your repo')
  }

  const today = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date())

  return (
    <div className="app">
      <header className="masthead">
        <div className="masthead-top">
          <div className="brand">
            <span className="brand-eyebrow">Venue Operations No. 01 &middot; Est. 2025</span>
            <h1 className="brand-title">
              The <em>Bible</em>
            </h1>
          </div>

          <div className="masthead-meta">
            <span>{today}</span>
            <span className="rule" />
            <label className="venue-selector" aria-label="Venue">
              <span className="brand-eyebrow" style={{ fontSize: 9 }}>Venue</span>
              <select
                value={currentVenue}
                onChange={(e) => {
                  if (e.target.value === '__new__') handleAddVenue()
                  else setCurrentVenue(e.target.value)
                }}
              >
                {venues.map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
                <option value="__new__">+ Add venue…</option>
              </select>
            </label>
          </div>
        </div>

        <nav className="nav">
          <div className="nav-tabs">
            <NavLink to="/bible" end className={({ isActive }) => `nav-tab ${isActive ? 'active' : ''}`}>
              The Bible <span className="num">{String(bibleCount).padStart(3, '0')}</span>
            </NavLink>
            <NavLink to="/pars" className={({ isActive }) => `nav-tab ${isActive ? 'active' : ''}`}>
              Par &amp; Counts <span className="num">{String(parCount).padStart(3, '0')}</span>
            </NavLink>
          </div>
          <div className="nav-actions">
            <button className="btn ghost btn-sm" onClick={handleExportJson} title="Download bible.json to commit to your repo">
              ⤓ Export JSON
            </button>
          </div>
        </nav>
      </header>

      <main className="page">
        {/* pass venue via URL hash-state is overkill; use context via hook */}
        <VenueContext.Provider value={{ currentVenue, setCurrentVenue }}>
          {children}
        </VenueContext.Provider>
      </main>
    </div>
  )
}

// ----- tiny local venue context (kept out of global data state) -----
import { createContext, useContext, useState, useEffect } from 'react'

const VenueContext = createContext(null)
const VENUE_KEY = 'bible-current-venue'

function venueInitializer(defaultVenue) {
  try {
    const v = localStorage.getItem(VENUE_KEY)
    return v || defaultVenue
  } catch { return defaultVenue }
}

function useVenue() {
  const { venues } = useData()
  const [venue, setVenue] = useState(() => venueInitializer(venues[0] || 'Bird Streets'))
  useEffect(() => {
    try { localStorage.setItem(VENUE_KEY, venue) } catch {}
  }, [venue])
  // If selected venue no longer exists, fall back to first
  useEffect(() => {
    if (!venues.includes(venue) && venues[0]) setVenue(venues[0])
  }, [venues, venue])
  return [venue, setVenue]
}

export function useCurrentVenue() {
  const ctx = useContext(VenueContext)
  if (!ctx) throw new Error('useCurrentVenue must be used inside Layout')
  return ctx
}
