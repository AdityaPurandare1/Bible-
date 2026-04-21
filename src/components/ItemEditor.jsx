import { useEffect, useState } from 'react'
import { CATEGORIES, STATUSES } from '../hooks/useData.jsx'

export default function ItemEditor({ item, onSave, onDelete, onClose, existingSuppliers = [] }) {
  const [form, setForm] = useState(item)

  useEffect(() => {
    setForm(item)
  }, [item?.id])

  const update = (patch) => setForm((f) => ({ ...f, ...patch }))

  const handleSave = (e) => {
    e?.preventDefault?.()
    if (!form.item?.trim()) {
      alert('Item name is required')
      return
    }
    onSave(form)
  }

  const handleDelete = () => {
    if (window.confirm(`Remove "${form.item}" from the Bible?`)) {
      onDelete(form.id)
    }
  }

  const imgSrc = resolveImage(form.image)

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label="Edit item">
        <div className="drawer-head">
          <div>
            <div className="drawer-subtitle">
              {form.id ? 'Edit Item' : 'New Item'} &middot; {form.category}
            </div>
            <h2 className="drawer-title">{form.item || 'Untitled'}</h2>
          </div>
          <button className="close-btn" onClick={onClose} aria-label="Close">×</button>
        </div>

        <form className="drawer-body" onSubmit={handleSave}>
          {imgSrc ? (
            <img src={imgSrc} alt={form.item} className="drawer-image" />
          ) : (
            <div className="drawer-image" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted-2)', fontSize: 12 }}>
              No image
            </div>
          )}

          <div className="field-row">
            <div className="field">
              <label className="label">Item Name</label>
              <input
                className="input"
                value={form.item || ''}
                onChange={(e) => update({ item: e.target.value })}
                autoFocus={!form.id}
              />
            </div>
            <div className="field">
              <label className="label">Category</label>
              <select className="select" value={form.category} onChange={(e) => update({ category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <label className="label">Manufacturer / Vendor</label>
              <input className="input" value={form.manufacturer || ''} onChange={(e) => update({ manufacturer: e.target.value })} />
            </div>
            <div className="field">
              <label className="label">Size</label>
              <input className="input" value={form.size || ''} onChange={(e) => update({ size: e.target.value })} />
            </div>
          </div>

          <div className="field">
            <label className="label">Description / Color / Pattern</label>
            <textarea className="textarea" value={form.description || ''} onChange={(e) => update({ description: e.target.value })} />
          </div>

          <div className="field-row">
            <div className="field">
              <label className="label">Mfr Item #</label>
              <input className="input input-mono" value={form.mfrItemNo || ''} onChange={(e) => update({ mfrItemNo: e.target.value })} />
            </div>
            <div className="field">
              <label className="label">Link</label>
              <input className="input" value={form.link || ''} onChange={(e) => update({ link: e.target.value })} placeholder="URL or source" />
            </div>
          </div>

          <div className="field">
            <label className="label">Supplier (for ordering)</label>
            <input
              className="input"
              value={form.supplier || ''}
              onChange={(e) => update({ supplier: e.target.value })}
              list="supplier-list"
              placeholder="e.g. Webstaurant Store"
            />
            <datalist id="supplier-list">
              {existingSuppliers.map((s) => <option key={s} value={s} />)}
            </datalist>
          </div>

          <div className="field">
            <label className="label">Status</label>
            <div className="status-select">
              {STATUSES.map((s) => (
                <label key={s.value} className={`status-radio ${form.status === s.value ? 'checked' : ''}`}>
                  <input
                    type="radio"
                    name="status"
                    checked={form.status === s.value}
                    onChange={() => update({ status: s.value })}
                  />
                  <span className={`status ${s.value}`}>{s.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <label className="label">Usage</label>
              <input className="input" value={form.usage || ''} onChange={(e) => update({ usage: e.target.value })} />
            </div>
            <div className="field">
              <label className="label">Image Path</label>
              <input
                className="input input-mono"
                value={form.image || ''}
                onChange={(e) => update({ image: e.target.value })}
                placeholder="images/glassware/glassware-003.png"
              />
            </div>
          </div>

          <div className="field">
            <label className="label">Notes</label>
            <textarea className="textarea" value={form.notes || ''} onChange={(e) => update({ notes: e.target.value })} />
          </div>

          {/* invisible submit for enter-key */}
          <button type="submit" style={{ display: 'none' }} />
        </form>

        <div className="drawer-foot">
          {form.id ? (
            <button className="btn danger btn-sm" onClick={handleDelete} type="button">Delete Item</button>
          ) : <span />}
          <div className="row">
            <button className="btn ghost" onClick={onClose} type="button">Cancel</button>
            <button className="btn primary" onClick={handleSave} type="button">
              {form.id ? 'Save Changes' : 'Add Item'}
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}

export function resolveImage(path) {
  if (!path) return null
  if (path.startsWith('http') || path.startsWith('data:')) return path
  const base = import.meta.env.BASE_URL
  const clean = path.replace(/^\//, '')
  return `${base}${clean}`
}
