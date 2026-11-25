/** Thin platform detection for Electron vs browser annotate shell. */

export type PlatformKind = 'electron' | 'web'

/** Marker set on the localStorage/in-memory API from `createBrowserEtudesApi`. */
export const BROWSER_MOCK_FLAG = '__etudesBrowserMock' as const

type MaybeMock = { [BROWSER_MOCK_FLAG]?: true }

/**
 * True only when the real Electron preload bridge is present.
 * Do NOT trust userAgent alone — Cursor’s browser (and other Electron shells)
 * also match /Electron/, which previously skipped the web mock and left
 * `window.etudes` undefined → App stuck on “Loading…”.
 */
export function isElectron(): boolean {
  if (typeof window === 'undefined' || !window.etudes) return false
  return (window.etudes as MaybeMock)[BROWSER_MOCK_FLAG] !== true
}

export function getPlatform(): PlatformKind {
  return isElectron() ? 'electron' : 'web'
}

/** macOS traffic-light clearance for hiddenInset title bars (sidebar brand row). */
export const TRAFFIC_LIGHT_PAD_LEFT = 72
