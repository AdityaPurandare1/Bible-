import * as XLSX from 'xlsx'
import { CATEGORIES, blankItem } from '../hooks/useData.jsx'

// ---------- EXPORT: items -> multi-sheet xlsx (one sheet per category) ----------
export function exportItemsToExcel(items, venue) {
  const wb = XLSX.utils.book_new()
  const venueItems = items.filter((i) => !venue || i.venue === venue)

  CATEGORIES.forEach((cat) => {
    const rows = venueItems
      .filter((i) => i.category === cat)
      .map((i) => ({
        Item: i.item,
        Manufacturer: i.manufacturer,
        Description: i.description,
        'Mfr Item #': i.mfrItemNo,
        Size: i.size,
        Link: i.link,
        Usage: i.usage,
        Notes: i.notes,
        Status: i.status,
        Supplier: i.supplier,
      }))
    if (rows.length === 0) return
    const ws = XLSX.utils.json_to_sheet(rows)
    XLSX.utils.book_append_sheet(wb, ws, cat.slice(0, 31))
  })

  const name = `${(venue || 'Bible').replace(/\s+/g, '_')}_Bible_${todayStamp()}.xlsx`
  XLSX.writeFile(wb, name)
}

// ---------- EXPORT: PAR order sheet by supplier ----------
export function exportOrderSheet(orderRows, venue) {
  const wb = XLSX.utils.book_new()
  const bySup = groupBy(orderRows.filter((r) => r.order > 0), (r) => r.supplier || 'Unassigned')

  // Summary sheet
  const summary = Object.entries(bySup).map(([sup, rows]) => ({
    Supplier: sup,
    'Line Items': rows.length,
    'Total Units': rows.reduce((a, r) => a + r.order, 0),
  }))
  const sws = XLSX.utils.json_to_sheet(summary)
  XLSX.utils.book_append_sheet(wb, sws, 'Summary')

  // One sheet per supplier
  Object.entries(bySup).forEach(([sup, rows]) => {
    const data = rows.map((r) => ({
      Item: r.item,
      Category: r.category,
      Manufacturer: r.manufacturer,
      'Mfr Item #': r.mfrItemNo,
      Size: r.size,
      PAR: r.par,
      Count: r.count,
      'Order Qty': r.order,
    }))
    const ws = XLSX.utils.json_to_sheet(data)
    XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName(sup))
  })

  const name = `${(venue || 'Bible').replace(/\s+/g, '_')}_Order_${todayStamp()}.xlsx`
  XLSX.writeFile(wb, name)
}

// ---------- EXPORT: JSON (the source of truth for git) ----------
export function exportJson(data) {
  const { _source, ...payload } = data
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `bible.json`
  a.click()
  URL.revokeObjectURL(url)
}

// ---------- IMPORT: xlsx -> items (bulk add) ----------
// Accepts either the ORIGINAL bible format (with header rows) or the CLEAN export format.
export function importItemsFromExcel(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const wb = XLSX.read(e.target.result, { type: 'array' })
        const allItems = []
        wb.SheetNames.forEach((sn) => {
          const category = matchCategory(sn)
          if (!category) return
          const sheet = wb.Sheets[sn]
          const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' })
          // Find header row: the one containing "Item" text
          const headerIdx = rows.findIndex(
            (r) => r.some((c) => normalize(c) === 'item'),
          )
          if (headerIdx === -1) return
          const headers = rows[headerIdx].map(normalize)
          const colIdx = (keys) => {
            for (const k of keys) {
              const i = headers.indexOf(k)
              if (i !== -1) return i
            }
            return -1
          }
          const iItem = colIdx(['item'])
          const iMfr = colIdx(['manufacturer', 'vendor'])
          const iDesc = colIdx(['description', 'description/color/pattern'])
          const iMfrNo = colIdx(['mfr item #', 'manufacturer item #', 'manufacturer\nitem #'])
          const iSize = colIdx(['size'])
          const iLink = colIdx(['link'])
          const iUsage = colIdx(['usage'])
          const iNotes = colIdx(['notes'])
          const iStatus = colIdx(['status'])
          const iSupplier = colIdx(['supplier'])

          for (let r = headerIdx + 1; r < rows.length; r++) {
            const row = rows[r]
            const itemName = row[iItem]
            if (!itemName || String(itemName).trim() === '') continue
            const rec = {
              ...blankItem(),
              category,
              item: String(itemName).trim(),
              manufacturer: safe(row[iMfr]),
              description: safe(row[iDesc]),
              mfrItemNo: safe(row[iMfrNo]),
              size: safe(row[iSize]),
              link: safe(row[iLink]),
              usage: safe(row[iUsage]),
              notes: safe(row[iNotes]),
              status: normalizeStatus(safe(row[iStatus])) || inferStatus(safe(row[iNotes])),
              supplier: safe(row[iSupplier]),
            }
            allItems.push(rec)
          }
        })
        resolve(allItems)
      } catch (err) {
        reject(err)
      }
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsArrayBuffer(file)
  })
}

// ---------- IMPORT: json ----------
export function importJson(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try { resolve(JSON.parse(e.target.result)) }
      catch (err) { reject(err) }
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsText(file)
  })
}

// ---------- helpers ----------
function normalize(v) {
  return String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
}

function safe(v) {
  if (v === null || v === undefined) return ''
  return String(v).trim()
}

function matchCategory(sheetName) {
  const n = normalize(sheetName)
  for (const c of CATEGORIES) {
    if (normalize(c) === n) return c
  }
  // Fuzzy match
  if (n.includes('glass')) return 'Glassware'
  if (n.includes('flat')) return 'Flatware'
  if (n.includes('plate')) return 'Plateware'
  if (n.includes('small')) return 'Smallwares'
  if (n.includes('bottle')) return 'Bottle Service'
  if (n.includes('bar')) return 'Barware'
  if (n.includes('collateral')) return 'Collateral'
  if (n.includes('sample')) return 'Samples'
  return null
}

function normalizeStatus(s) {
  const n = normalize(s)
  if (!n) return null
  if (n.includes('discontinu')) return 'discontinued'
  if (n.includes('source') || n.includes('needs')) return 'needs_sourcing'
  if (n === 'inactive' || n.includes('archived')) return 'inactive'
  if (n === 'active') return 'active'
  return null
}

function inferStatus(notes) {
  const n = normalize(notes)
  if (n.includes('discontinu')) return 'discontinued'
  if (n.includes('source new') || n.includes('change to') || n.includes('needs sourc')) return 'needs_sourcing'
  return 'active'
}

function groupBy(arr, keyFn) {
  return arr.reduce((acc, x) => {
    const k = keyFn(x)
    acc[k] ||= []
    acc[k].push(x)
    return acc
  }, {})
}

function sanitizeSheetName(s) {
  return String(s).replace(/[\\/?*\[\]:]/g, '').slice(0, 31) || 'Sheet'
}

function todayStamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`
}
