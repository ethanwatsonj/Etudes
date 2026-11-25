import { resolve } from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Browser-only Vite config for UI annotate (`npm run dev:web`).
 * Shares `src/` with the Electron renderer; no main/preload bundle.
 */
export default defineConfig({
  root: resolve(__dirname, 'src'),
  publicDir: false,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src')
    }
  },
  server: {
    // Same default as electron-vite renderer so Cursor annotate keeps one URL.
    // If `npm run dev` is already bound to 5173, stop it (or pass --port) before this.
    port: 5173,
    strictPort: true
  },
  preview: {
    port: 4173,
    strictPort: true
  },
  build: {
    outDir: resolve(__dirname, 'out/web'),
    emptyOutDir: true
  }
})
