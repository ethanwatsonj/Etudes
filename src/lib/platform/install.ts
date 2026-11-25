import { isElectron } from '@/lib/platform'
import { createBrowserEtudesApi } from '@/lib/platform/browser-api'

/**
 * Ensure `window.etudes` exists before React mounts.
 * Electron: preload already exposed the real IPC bridge.
 * Browser (`npm run dev:web`): install the in-memory / localStorage mock.
 */
export function installPlatformApi(): void {
  if (typeof window === 'undefined') return
  if (window.etudes) return
  if (isElectron()) {
    console.warn('[etudes] Electron detected but window.etudes is missing — check preload')
    return
  }
  window.etudes = createBrowserEtudesApi()
}
