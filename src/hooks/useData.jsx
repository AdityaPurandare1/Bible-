import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react'
import initialData from '../data/initialData.json'

const STORAGE_KEY = 'bible-data-v1'
const DataContext = createContext(null)

// Load order: 1) localStorage (local edits) 2) /data/bible.json fetched (shared source of truth)
// 3) bundled initialData.json (first-run fallback)
function loadInitial() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed?.items) return { ...parsed, _source: 'local' }
    }
  } catch {}
  return { ...initialData, _source: 'bundled' }
}

export function DataProvider({ children }) {
  const [state, setState] = useState(() => loadInitial())
  const [dirty, setDirty] = useState(false)
  const [toast, setToast] = useState(null)

  // On mount, try to fetch /data/bible.json (source of truth in repo). If present
  // and newer, prefer it — but only when no local edits are present.
  useEffect(() => {
    if (state._source === 'local') return
    const base = import.meta.env.BASE_URL
    fetch(`${base}data/bible.json`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.items) {
          setState({ ...data, _source: 'remote' })
        }
      })
      .catch(() => {})
  }, [])

  // Persist on any change
  useEffect(() => {
    const { _source, ...payload } = state
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    } catch {}
  }, [state])

  const showToast = useCallback((msg) => {
    setToast(msg)
    setTimeout(() => setToast(null), 2400)
  }, [])

  // ----------- item CRUD -----------
  const addItem = useCallback((item) => {
    setState((s) => {
      const id = item.id || `itm-${Date.now().toString(36)}`
      return { ...s, items: [...s.items, { ...blankItem(), ...item, id }] }
    })
    setDirty(true)
  }, [])

  const updateItem = useCallback((id, patch) => {
    setState((s) => ({
      ...s,
      items: s.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }))
    setDirty(true)
  }, [])

  const removeItem = useCallback((id) => {
    setState((s) => ({
      ...s,
      items: s.items.filter((it) => it.id !== id),
      pars: (s.pars || []).filter((p) => p.itemId !== id),
    }))
    setDirty(true)
  }, [])

  const bulkAddItems = useCallback((rows) => {
    setState((s) => {
      const now = Date.now()
      const newItems = rows.map((r, i) => ({
        ...blankItem(),
        ...r,
        id: r.id || `itm-${now.toString(36)}-${i}`,
      }))
      return { ...s, items: [...s.items, ...newItems] }
    })
    setDirty(true)
  }, [])

  const replaceAll = useCallback((data) => {
    setState({ ...data, _source: 'local' })
    setDirty(true)
  }, [])

  // ----------- venue -----------
  const addVenue = useCallback((name) => {
    setState((s) => ({ ...s, venues: [...new Set([...s.venues, name])] }))
    setDirty(true)
  }, [])

  // ----------- PAR ops -----------
  const upsertPar = useCallback((itemId, venue, patch) => {
    setState((s) => {
      const pars = s.pars || []
      const idx = pars.findIndex((p) => p.itemId === itemId && p.venue === venue)
      if (idx === -1) {
        return { ...s, pars: [...pars, { itemId, venue, par: 0, count: 0, ...patch }] }
      }
      const next = [...pars]
      next[idx] = { ...next[idx], ...patch }
      return { ...s, pars: next }
    })
    setDirty(true)
  }, [])

  const value = useMemo(
    () => ({
      ...state,
      dirty,
      setDirty,
      addItem,
      updateItem,
      removeItem,
      bulkAddItems,
      replaceAll,
      addVenue,
      upsertPar,
      showToast,
      toast,
    }),
    [state, dirty, addItem, updateItem, removeItem, bulkAddItems, replaceAll, addVenue, upsertPar, showToast, toast],
  )

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData must be used inside DataProvider')
  return ctx
}

export function blankItem() {
  return {
    id: '',
    venue: 'Bird Streets',
    category: 'Glassware',
    item: '',
    manufacturer: '',
    description: '',
    mfrItemNo: '',
    size: '',
    link: '',
    usage: '',
    notes: '',
    quantity: '',
    nameField: '',
    status: 'active',
    supplier: '',
    image: '',
  }
}

export const CATEGORIES = [
  'Glassware',
  'Flatware',
  'Plateware',
  'Smallwares',
  'Bottle Service',
  'Barware',
  'Collateral',
  'Samples',
]

export const STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'needs_sourcing', label: 'Needs Sourcing' },
  { value: 'discontinued', label: 'Discontinued' },
  { value: 'inactive', label: 'Inactive' },
]
