import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base './' = percorsi relativi: funziona su GitHub Pages in qualsiasi sottocartella (es. utente.github.io/repo/)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1500 },
})
