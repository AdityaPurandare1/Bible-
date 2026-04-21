import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// For GitHub Pages project sites, set base to '/<repo-name>/'
// E.g. if repo is 'bird-streets-bible', set BASE=/bird-streets-bible/
// This can also be set via env var VITE_BASE at build time.
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE || '/',
})
