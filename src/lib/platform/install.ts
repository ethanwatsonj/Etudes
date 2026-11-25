import { createBrowserEtudesApi } from '@/lib/platform/browser-api'

/**
 * Ensure `window.etudes` exists before React mounts.
 * Electron app: preload already exposed the real IPC bridge → no-op.
 * Any other context (npm run dev:web, Cursor browser tab hitting the Vite
 * URL, etc.): install the in-memory / localStorage mock.
 *
 * Important: do not gate on userAgent. Cursor’s embedded browser includes
 * “Electron” in UA even though preload never runs.
 */
export function installPlatformApi(): void {
  if (typeof window === 'undefined') return
  if (window.etudes) return
  window.etudes = createBrowserEtudesApi()
}
