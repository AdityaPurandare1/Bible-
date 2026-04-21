# The Bible — Venue Operations Platform

A lightweight internal tool for managing every piece of smallwares, glassware, plateware, and barware that a venue runs. Built to replace the Excel bible with something the team can search, filter, update, and use to drive ordering decisions — then deploy as a static site on GitHub Pages.

Two pages, one source of truth:

1. **The Bible** — the canonical record of every item at a venue. Search, filter by category/status, tag items as *Active*, *Needs Sourcing*, *Discontinued*, or *Inactive*, assign suppliers, add/remove items, and bulk-import from Excel.
2. **Par &amp; Counts** — set par levels, have the venue enter current counts, and the order quantity (PAR − Count) calculates instantly and groups by supplier so you know exactly what to order and from whom. Export a multi-sheet order workbook per supplier.

---

## Quick start

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # outputs /dist
```

## Deploying to GitHub Pages

1. Create a new repo on GitHub and push this project to the `main` branch.
2. In the repo, go to **Settings → Pages → Build and deployment → Source**, and select **GitHub Actions**.
3. Push to `main`. The workflow in `.github/workflows/deploy.yml` will build with the correct base path (`/<repo-name>/`) and deploy automatically.
4. Your site will be at `https://<your-username>.github.io/<repo-name>/`.

## How the team uses it

The site is static — there is no backend and no database. That keeps it zero-cost and git-friendly, and makes the eventual migration to your main platform straightforward (the data is already in a clean JSON shape).

The data flow has three layers:

| Layer | What it does | When it runs |
|---|---|---|
| `public/data/bible.json` | Shared source of truth in the repo | Fetched on page load |
| `localStorage` | Your personal working copy with unsaved edits | Every keystroke |
| JSON export | Download `bible.json` to commit back | When you click **Export JSON** |

### Team workflow for shared edits

1. Teammate opens the site — it fetches `public/data/bible.json` (latest committed version).
2. They add/edit/delete items. Changes are kept in their browser's `localStorage`.
3. When ready to share, they click **⤓ Export JSON** in the masthead. A `bible.json` file downloads.
4. They (or an admin) commit that file to `public/data/bible.json` on `main`. GitHub Actions redeploys automatically. Everyone sees the update on next reload.

This keeps the workflow simple and auditable — every change is a git commit. When you move to a real backend, you can replace step 3–4 with a direct API write and the rest of the UI stays identical.

### Bulk import from Excel

Click **↓ Import Excel** on the Bible page. It accepts:
- The **original bible format** (multi-sheet, per category, with header rows and image cells)
- The **clean export format** (what this platform produces via Export Excel)

Either way it auto-detects sheet names as categories and pulls Item / Manufacturer / Description / Mfr Item # / Size / Link / Notes / Status / Supplier columns.

---

## Data model

Each item is a record like:

```json
{
  "id": "bs-0001",
  "venue": "Bird Streets",
  "category": "Glassware",
  "item": "Bordeaux",
  "manufacturer": "Stolze",
  "description": "Stolzle, Starlight",
  "mfrItemNo": "No. Z2450035",
  "size": "22-3/4 oz",
  "link": "",
  "usage": "",
  "notes": "Change to Fortessa",
  "status": "needs_sourcing",
  "supplier": "",
  "image": "images/glassware/glassware-003.png"
}
```

Statuses:
- `active` — in regular rotation
- `needs_sourcing` — needs a new supplier or replacement item
- `discontinued` — SKU no longer made; replacement needed
- `inactive` — archived, kept in history but not in current use

Par records live separately and are keyed by `(itemId, venue)`:

```json
{ "itemId": "bs-0001", "venue": "Bird Streets", "par": 24, "count": 18 }
```

Order quantity is derived on the fly: `max(par - count, 0)`.

---

## Project structure

```
bible-platform/
├── .github/workflows/deploy.yml    # Auto-deploy to GitHub Pages
├── public/
│   ├── data/bible.json             # Source of truth — edit via the UI, commit here
│   └── images/                     # Product images, organized by category
├── src/
│   ├── components/
│   │   ├── Layout.jsx              # Masthead, venue selector, nav tabs
│   │   └── ItemEditor.jsx          # Side drawer for editing one item
│   ├── pages/
│   │   ├── BiblePage.jsx           # Item catalog + filters + CRUD + import/export
│   │   └── PARsPage.jsx            # PARs, counts, order calculation, supplier groups
│   ├── hooks/useData.jsx           # Global data context + localStorage persistence
│   ├── utils/excel.js              # xlsx read/write, JSON import/export
│   ├── data/initialData.json       # First-run bundled data (fallback)
│   ├── styles.css                  # All styling
│   ├── App.jsx
│   └── main.jsx
├── index.html
├── package.json
└── vite.config.js
```

---

## Multi-venue

The venue selector is in the top-right of every page. Add a venue with **+ Add venue…** — from then on, the Bible and PARs pages both filter to that venue. Items carry a `venue` field; PAR records are keyed per venue, so counts for `Bird Streets` don't collide with counts for another venue.

---

## Migration path to a real backend

When you're ready to move this to your main platform, the migration is mechanical:

1. Replace the `loadInitial` / `useEffect` fetch in `src/hooks/useData.jsx` with API calls to your backend.
2. Replace the `addItem` / `updateItem` / `removeItem` / `upsertPar` handlers with write endpoints.
3. Drop the JSON import/export (or keep them as admin tooling — they're handy).

The UI and all state shape stay identical.

---

## Tech

- **Vite + React** (no TypeScript, no heavy framework — easy to read and extend)
- **React Router** with hash-based routing (works on GitHub Pages without 404 redirects)
- **SheetJS** for xlsx read/write in the browser
- Zero runtime dependencies beyond those — keeps the bundle small and the deploy simple.

## License

Internal use.
