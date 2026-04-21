import { useMemo, useState, useRef } from 'react'
import { useData, CATEGORIES, STATUSES, blankItem } from '../hooks/useData.jsx'
import { useCurrentVenue } from '../components/Layout.jsx'
import ItemEditor, { resolveImage } from '../components/ItemEditor.jsx'
import { exportItemsToExcel, importItemsFromExcel } from '../utils/excel.js'

export default function BiblePage() {
  const { items, addItem, updateItem, removeItem, bulkAddItems, showToast } = useData()
  const { currentVenue } = useCurrentVenue()
  const fileRef = useRef(null)

  const [category, setCategory] = useState('All')
  const [status, setStatus] = useState('All')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null) // item object or null
  const [sortKey, setSortKey] = useState('item')
  const [sortDir, setSortDir] = useState('asc')

  const venueItems = useMemo(
    () => items.filter((i) => i.venue === currentVenue),
    [items, currentVenue],
  )

  const suppliers = useMemo(
    () => [...new Set(venueItems.map((i) => i.supplier).filter(Boolean))].sort(),
    [venueItems],
  )

  const filtered = useMemo(() => {
    let out = venueItems
    if (category !== 'All') out = out.filter((i) => i.category === category)
    if (status !== 'All') out = out.filter((i) => i.status === status)
    const q = query.trim().toLowerCase()
    if (q) {
      out = out.filter((i) =>
        [i.item, i.manufacturer, i.description, i.mfrItemNo, i.supplier, i.notes]
          .filter(Boolean)
          .some((v) => v.toLowerCase().includes(q)),
      )
    }
    out = [...out].sort((a, b) => {
      const av = (a[sortKey] || '').toString().toLowerCase()
      const bv = (b[sortKey] || '').toString().toLowerCase()
      if (av < bv) return sortDir === 'asc' ? -1 : 1
      if (av > bv) return sortDir === 'asc' ? 1 : -1
      return 0
    })
    return out
  }, [venueItems, category, status, query, sortKey, sortDir])

  const counts = useMemo(() => {
    const by = {}
    CATEGORIES.forEach((c) => (by[c] = 0))
    venueItems.forEach((i) => (by[i.category] = (by[i.category] || 0) + 1))
    return by
  }, [venueItems])

  const statusCounts = useMemo(() => {
    const out = { active: 0, needs_sourcing: 0, discontinued: 0, inactive: 0 }
    venueItems.forEach((i) => { if (out[i.status] !== undefined) out[i.status]++ })
    return out
  }, [venueItems])

  const handleSort = (k) => {
    if (sortKey === k) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else { setSortKey(k); setSortDir('asc') }
  }

  const handleSave = (form) => {
    if (form.id && items.some((i) => i.id === form.id)) {
      updateItem(form.id, form)
      showToast('Saved')
    } else {
      addItem({ ...form, venue: currentVenue })
      showToast('Item added')
    }
    setEditing(null)
  }

  const handleDelete = (id) => {
    removeItem(id)
    showToast('Item removed')
    setEditing(null)
  }

  const handleAddNew = () => {
    setEditing({ ...blankItem(), venue: currentVenue, category: category !== 'All' ? category : 'Glassware' })
  }

  const handleImport = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const rows = await importItemsFromExcel(file)
      if (!rows.length) {
        showToast('No items found in file')
        return
      }
      const ok = window.confirm(`Import ${rows.length} items into “${currentVenue}”?`)
      if (!ok) return
      bulkAddItems(rows.map((r) => ({ ...r, venue: currentVenue })))
      showToast(`Imported ${rows.length} items`)
    } catch (err) {
      alert('Could not read file: ' + err.message)
    }
  }

  const handleExport = () => {
    exportItemsToExcel(venueItems, currentVenue)
    showToast('Excel downloaded')
  }

  return (
    <div>
      <div className="section-head">
        <div>
          <h2 className="section-title">The Bible <span className="cat-tag">— {currentVenue}</span></h2>
          <p className="section-lede">
            The canonical record of every item this venue runs. Review for discontinued SKUs, assign suppliers, and track anything that needs sourcing.
          </p>
        </div>
        <div className="row">
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.xlsm"
            style={{ display: 'none' }}
            onChange={handleImport}
          />
          <button className="btn" onClick={() => fileRef.current?.click()} title="Bulk import items from Excel">
            ↓ Import Excel
          </button>
          <button className="btn" onClick={handleExport}>↑ Export Excel</button>
          <button className="btn primary" onClick={handleAddNew}>+ New Item</button>
        </div>
      </div>

      <div className="meta-bar">
        <div className="stat"><span className="stat-num">{venueItems.length}</span><span className="stat-label">Total Items</span></div>
        <div className="stat"><span className="stat-num">{statusCounts.active}</span><span className="stat-label">Active</span></div>
        <div className="stat"><span className="stat-num">{statusCounts.needs_sourcing}</span><span className="stat-label">Needs Sourcing</span></div>
        <div className="stat"><span className="stat-num">{statusCounts.discontinued}</span><span className="stat-label">Discontinued</span></div>
        <div className="stat"><span className="stat-num">{statusCounts.inactive}</span><span className="stat-label">Inactive</span></div>
        <div className="spacer" />
        <div className="stat"><span className="stat-num">{suppliers.length}</span><span className="stat-label">Unique Suppliers</span></div>
      </div>

      <div className="toolbar">
        <div className="toolbar-group">
          <button className={`chip ${category === 'All' ? 'active' : ''}`} onClick={() => setCategory('All')}>
            All <span className="count-badge">{venueItems.length}</span>
          </button>
          {CATEGORIES.map((c) => (
            <button key={c} className={`chip ${category === c ? 'active' : ''}`} onClick={() => setCategory(c)}>
              {c} <span className="count-badge">{counts[c] || 0}</span>
            </button>
          ))}
        </div>

        <div className="toolbar-group">
          <button className={`chip ${status === 'All' ? 'active' : ''}`} onClick={() => setStatus('All')}>All Statuses</button>
          {STATUSES.map((s) => (
            <button key={s.value} className={`chip ${status === s.value ? 'active' : ''}`} onClick={() => setStatus(s.value)}>
              {s.label}
            </button>
          ))}
        </div>

        <div className="search-input">
          <span style={{ color: 'var(--muted)' }}>⌕</span>
          <input
            placeholder="Search by item, manufacturer, item #, notes…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && <button className="btn ghost btn-sm" onClick={() => setQuery('')}>clear</button>}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <h3>Nothing matches these filters</h3>
          <p>Adjust the filters above, or add a new item to begin cataloguing this venue.</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th className="cell-image"></th>
                <SortHeader k="item" label="Item" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <SortHeader k="category" label="Category" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <SortHeader k="manufacturer" label="Manufacturer" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <th>Description</th>
                <th>Size</th>
                <th>Mfr Item #</th>
                <SortHeader k="supplier" label="Supplier" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <SortHeader k="status" label="Status" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id} onClick={() => setEditing(item)} style={{ cursor: 'pointer' }}>
                  <td className="cell-image">
                    {item.image ? (
                      <img src={resolveImage(item.image)} className="thumb" alt="" loading="lazy" />
                    ) : (
                      <span className="thumb-empty">n/a</span>
                    )}
                  </td>
                  <td className="cell-item">{item.item}</td>
                  <td><span className="cat-tag">{item.category}</span></td>
                  <td>{item.manufacturer}</td>
                  <td className="cell-desc">{item.description}</td>
                  <td className="cell-mono">{item.size}</td>
                  <td className="cell-mono">{item.mfrItemNo}</td>
                  <td className={item.supplier ? '' : 'cell-muted'}>
                    {item.supplier || <span style={{ fontStyle: 'italic' }}>— unassigned</span>}
                  </td>
                  <td>
                    <span className={`status ${item.status}`}>
                      {STATUSES.find((s) => s.value === item.status)?.label || item.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <ItemEditor
          item={editing}
          onSave={handleSave}
          onDelete={handleDelete}
          onClose={() => setEditing(null)}
          existingSuppliers={suppliers}
        />
      )}
    </div>
  )
}

function SortHeader({ k, label, sortKey, sortDir, onSort }) {
  const active = sortKey === k
  return (
    <th className="sortable" onClick={() => onSort(k)}>
      {label}
      <span className="sort-ind">{active ? (sortDir === 'asc' ? '▲' : '▼') : '◇'}</span>
    </th>
  )
}
