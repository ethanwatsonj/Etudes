/**
 * Account connections (OAuth). Tokens stay in Electron userData / browser mock —
 * never in the data-root folder. Start with Google for Calendar/Drive later + familiar login.
 */

export type ConnectionProviderId = 'google'

export const CONNECTION_PROVIDERS: readonly ConnectionProviderId[] = ['google'] as const

export interface ConnectionProviderMeta {
  id: ConnectionProviderId
  /** Short Settings label */
  label: string
  /** One-line hint for why this provider matters */
  description: string
}

export const CONNECTION_PROVIDER_META: readonly ConnectionProviderMeta[] = [
  {
    id: 'google',
    label: 'Google',
    description: 'Sign in for Calendar and Drive later — familiar login for Etudes.'
  }
] as const

/** Public status only — never includes OAuth tokens. */
export interface ConnectionStatus {
  id: ConnectionProviderId
  connected: boolean
  /** True when OAuth client env is present (real sign-in can be wired). */
  oauthConfigured: boolean
  /** Display name / email when connected; stub label otherwise. */
  accountLabel: string | null
  connectedAt: string | null
  /** Honest human-readable detail (stub vs real, missing env, etc.). */
  detail: string | null
}

export type ConnectionActionResult =
  | { ok: true; status: ConnectionStatus }
  | { ok: false; reason: string; status: ConnectionStatus }
