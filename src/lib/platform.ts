/** Thin platform detection for Electron vs browser annotate shell. */

export type PlatformKind = 'electron' | 'web'

export function isElectron(): boolean {
  if (typeof navigator === 'undefined') return false
  return /Electron/i.test(navigator.userAgent)
}

export function getPlatform(): PlatformKind {
  return isElectron() ? 'electron' : 'web'
}

/** macOS traffic-light clearance for hiddenInset title bars (sidebar brand row). */
export const TRAFFIC_LIGHT_PAD_LEFT = 72
