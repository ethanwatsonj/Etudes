/**
 * Secure local API-key slots. Keys live in Electron userData via safeStorage —
 * never in the data-root folder or the repo. Slot ids are vendor-agnostic.
 */

/** Known secret slots. Add voice/STT slots later — not Deepgram-specific. */
export type SecretSlotId = 'ai.default'

export const SECRET_SLOTS: readonly SecretSlotId[] = ['ai.default'] as const

export interface SecretSlotMeta {
  id: SecretSlotId
  /** Short Settings label */
  label: string
  /** One-line hint — no vendor names */
  description: string
}

export const SECRET_SLOT_META: readonly SecretSlotMeta[] = [
  {
    id: 'ai.default',
    label: 'AI API key',
    description: 'Used by in-app AI hooks (tutor, agent). Provider adapters plug in later.'
  }
] as const

/** Public status only — never includes the secret value. */
export interface SecretStatus {
  id: SecretSlotId
  configured: boolean
  updatedAt: string | null
}

export interface SecretsEncryptionInfo {
  /** Electron safeStorage encryption available on this machine */
  available: boolean
  /** Human-readable reason when unavailable (browser mock, Linux without keyring, etc.) */
  reason: string | null
}
