/**
 * Account connections (OAuth). Tokens stay in Electron userData / browser mock —
 * never in the data-root folder. Start with Google for Calendar/Drive later + familiar login.
 */

export type ConnectionProviderId = 'google'

export const CONNECTION_PROVIDERS: readonly ConnectionProviderId[] = ['google'] as const

export interface ConnectionScope {
  /** OAuth scope string or logical id */
  id: string
  /** Human label for Settings cards */
  label: string
  /** Why Etudes asks for this */
  purpose: string
}

export interface ConnectionProviderMeta {
  id: ConnectionProviderId
  /** Short Settings label */
  label: string
  /** One-line product purpose */
  description: string
  /** Where this shows up in the app */
  uses: string[]
  /** Declared scopes — shown before connect; never grant until OAuth is real */
  scopes: ConnectionScope[]
  /** Optional docs / console link */
  docsHint?: string
}

export const CONNECTION_PROVIDER_META: readonly ConnectionProviderMeta[] = [
  {
    id: 'google',
    label: 'Google',
    description: 'Sign in once for calendar, drive, and shared identity across Etudes.',
    uses: ['Calendar (later)', 'Drive / files (later)', 'Account identity'],
    scopes: [
      {
        id: 'openid',
        label: 'OpenID',
        purpose: 'Know who signed in'
      },
      {
        id: 'email',
        label: 'Email',
        purpose: 'Show account on this card'
      },
      {
        id: 'https://www.googleapis.com/auth/calendar.readonly',
        label: 'Calendar (read)',
        purpose: 'Surface events when Calendar lands'
      },
      {
        id: 'https://www.googleapis.com/auth/drive.file',
        label: 'Drive (app files)',
        purpose: 'Optional file sync — only files Etudes creates'
      }
    ],
    docsHint: 'Set ETUDES_GOOGLE_CLIENT_ID (Electron) or VITE_ETUDES_GOOGLE_CLIENT_ID (web).'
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
