import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Pages può servire sia main dalla radice sia dist da GitHub Actions.
// In sviluppo e nelle build Vite usa sempre i sorgenti correnti.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [{
    name: 'vithangor-source-entry',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace(/<!-- static:start -->[\s\S]*?<!-- static:end -->/,
          '<script type="module" src="./src/main.tsx"></script>')
          .replace('href="./public/favicon.svg"', 'href="./favicon.svg"')
      },
    },
  }, react()],
  build: mode === 'branch' ? {
    outDir: 'web',
    copyPublicDir: false,
    assetsInlineLimit: 2_000_000,
    chunkSizeWarningLimit: 3000,
    rolldownOptions: { output: { entryFileNames: 'scheda.js', assetFileNames: 'scheda.[ext]' } },
  } : { chunkSizeWarningLimit: 1500 },
}))
