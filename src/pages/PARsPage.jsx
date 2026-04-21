import { useMemo, useState } from 'react'
import { useData, CATEGORIES } from '../hooks/useData.jsx'
import { useCurrentVenue } from '../components/Layout.jsx'
import { resolveImage } from '../components/ItemEditor.jsx'
import { exportOrderSheet } from '../utils/excel.js'

export default function PARsPage() {
  const { items, pars = [], upsertPar, showToast } = useData()
  const { currentVenue } = useCurrentVenue()

  const [category, setCategory] = useState('All')
  const [query, setQuery] = useState('')
  const [showOnlyNeeded, setShowOnlyNeeded] = useState(false)

  // Only active + needs-sourcing items are eligible for PAR tracking
  const eligibleItems = useMemo(
    () =>
      items.filter(
        (i) => i.venue === currentVenue && (i.status === 'active' || i.status === 'needs_sourcing'),
      ),
    [items, currentVenue],
  )

  const parByItem = useMemo(() => {
    const m = new Map()
    pars.filter((p) => p.venue === currentVenue).forEach((p) => m.set(p.itemId, p))
    return m
  }, [pars, currentVenue])

  const rows = useMemo(() => {
    const merged = eligibleItems.map((i) => {
      const p = parByItem.get(i.id)
      const par = Number(p?.par ?? 0) || 0
      const count = Number(p?.count ?? 0) || 0
      const order = Math.max(par - count, 0)
      return {
        itemId: i.id,
        item: i.item,
        category: i.category,
        manufacturer: i.manufacturer,
        mfrItemNo: i.mfrItemNo,
        size: i.size,
        supplier: i.supplier || '',
        image: i.image,
        par,
        count,
        order,
      }
    })
    let out = merged
    if (category !== 'All') out = out.filter((r) => r.category === category)
    const q = query.trim().toLowerCase()
    if (q) out = out.filter((r) => [r.item, r.manufacturer, r.supplier, r.mfrItemNo].some((v) => v.toLowerCase().includes(q)))
    if (showOnlyNeeded) out = out.filter((r) => r.order > 0)
    return out.sort((a, b) => a.category.localeCompare(b.category) || a.item.localeCompare(b.item))
  }, [eligibleItems, parByItem, category, query, showOnlyNeeded])

  const supplierGroups = useMemo(() => {
    const groups = {}
    rows.filter((r) => r.order > 0).forEach((r) => {
      const key = r.supplier?.trim() || 'Unassigned Supplier'
      groups[key] ||= []
      groups[key].push(r)
    })
    return Object.entries(groups).sort(([a], [b]) => {
      if (a === 'Unassigned Supplier') return 1
      if (b === 'Unassigned Supplier') return -1
      return a.localeCompare(b)
    })
  }, [rows])

  const totalOrder = rows.reduce((a, r) => a + r.order, 0)
  const itemsNeedingOrder = rows.filter((r) => r.order > 0).length

  const handleParChange = (itemId, par) => {
    upsertPar(itemId, currentVenue, { par: Number(par) || 0 })
  }
  const handleCountChange = (itemId, count) => {
    upsertPar(itemId, currentVenue, { count: Number(count) || 0 })
  }

  const handleResetCounts = () => {
    if (!window.confirm(`Reset all current counts for ${currentVenue} to 0?`)) return
    rows.forEach((r) => upsertPar(r.itemId, currentVenue, { count: 0 }))
    showToast('Counts reset')
  }

  const handleExport = () => {
    exportOrderSheet(rows, currentVenue)
    showToast('Order sheet downloaded')
  }

  return (
    <div>
      <div className="section-head">
        <div>
          <h2 className="section-title">Par Levels &amp; Counts <span className="cat-tag">— {currentVenue}</span></h2>
          <p className="section-lede">
            Set par levels once, then have venue teams punch in current counts. Order quantities calculate instantly and group by supplier so you know exactly what to order and from whom.
          </p>
        </div>
        <div className="row">
          <button className="btn" onClick={handleResetCounts}>⟲ Reset Counts</button>
          <button className="btn primary" onClick={handleExport} disabled={itemsNeedingOrder === 0}>
            ↑ Export Order Sheet
          </button>
        </div>
      </div>

      <div className="meta-bar">
        <div className="stat"><span className="stat-num">{eligibleItems.length}</span><span className="stat-label">Tracked Items</span></div>
        <div className="stat"><span className="stat-num">{itemsNeedingOrder}</span><span className="stat-label">Need Reorder</span></div>
        <div className="stat"><span className="stat-num">{totalOrder}</span><span className="stat-label">Units to Order</span></div>
        <div className="stat"><span className="stat-num">{supplierGroups.length}</span><span className="stat-label">Supplier POs</span></div>
      </div>

      <div className="toolbar">
        <div className="toolbar-group">
          <button className={`chip ${category === 'All' ? 'active' : ''}`} onClick={() => setCategory('All')}>All Categories</button>
          {CATEGORIES.map((c) => (
            <button key={c} className={`chip ${category === c ? 'active' : ''}`} onClick={() => setCategory(c)}>{c}</button>
          ))}
        </div>
        <div className="toolbar-group">
          <button className={`chip ${showOnlyNeeded ? 'active' : ''}`} onClick={() => setShowOnlyNeeded((v) => !v)}>
            Only items needing reorder
          </button>
        </div>
        <div className="search-input">
          <span style={{ color: 'var(--muted)' }}>⌕</span>
          <input placeholder="Search…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      <div className="pars-grid">
        {/* LEFT: PAR/count table */}
        {rows.length === 0 ? (
          <div className="empty-state">
            <h3>No tracked items</h3>
            <p>Add or activate items in the Bible to start tracking par levels here.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="cell-image"></th>
                  <th>Item</th>
                  <th>Category</th>
                  <th>Supplier</th>
                  <th style={{ textAlign: 'right' }}>PAR</th>
                  <th style={{ textAlign: 'right' }}>Count</th>
                  <th style={{ textAlign: 'right' }}>Order</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.itemId}>
                    <td className="cell-image">
                      {r.image ? (
                        <img src={resolveImage(r.image)} className="thumb" alt="" loading="lazy" />
                      ) : (
                        <span className="thumb-empty">n/a</span>
                      )}
                    </td>
                    <td>
                      <div className="cell-item">{r.item}</div>
                      <div className="small cell-mono">{r.mfrItemNo || '—'} · {r.size || '—'}</div>
                    </td>
                    <td><span className="cat-tag">{r.category}</span></td>
                    <td className={r.supplier ? '' : 'cell-muted'}>
                      {r.supplier || <span style={{ fontStyle: 'italic' }}>unassigned</span>}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <input
                        type="number"
                        min="0"
                        className="count-input par-input"
                        value={r.par || ''}
                        placeholder="0"
                        onChange={(e) => handleParChange(r.itemId, e.target.value)}
                      />
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <input
                        type="number"
                        min="0"
                        className="count-input"
                        value={r.count || ''}
                        placeholder="0"
                        onChange={(e) => handleCountChange(r.itemId, e.target.value)}
                      />
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <span className={`order-cell ${r.order === 0 ? 'zero' : 'need'}`}>
                        {r.order}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* RIGHT: Supplier panel */}
        <div className="supplier-panel">
          <h3>Order Sheet</h3>
          <div className="lede">Grouped by supplier</div>

          {supplierGroups.length === 0 ? (
            <div className="supplier-empty">
              Nothing to order. Enter counts below PAR to build an order.
            </div>
          ) : (
            <>
              {supplierGroups.map(([supplier, items]) => (
                <div key={supplier} className="supplier-group">
                  <h4>
                    <span>{supplier}</span>
                    <span className="cell-mono" style={{ color: 'var(--muted)', fontSize: 11 }}>
                      {items.reduce((a, r) => a + r.order, 0)} units
                    </span>
                  </h4>
                  {items.map((r) => (
                    <div key={r.itemId} className="supplier-item">
                      <span className="name">{r.item}{r.size ? ` · ${r.size}` : ''}</span>
                      <span className="qty">{r.order}</span>
                    </div>
                  ))}
                </div>
              ))}

              <div className="supplier-total">
                <span>Grand Total</span>
                <span className="cell-mono">{totalOrder} units</span>
              </div>
            </>
          )}
        </div>
      </div>

      <p className="small" style={{ marginTop: 24, textAlign: 'center' }}>
        <span className="ornament">◦ ◦ ◦</span>
      </p>
    </div>
  )
}
