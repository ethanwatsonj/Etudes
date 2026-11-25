/**
 * Provider-agnostic AI / agent surface.
 * Modules talk to this port — never import vendor SDKs (OpenAI, Anthropic, etc.).
 */

export type AiCapability = 'complete' | 'tutor'

export interface AiCompleteInput {
  prompt: string
  system?: string
}

export interface AiCompleteResult {
  text: string
}

export interface AiAvailability {
  /** A default AI key is configured in secrets */
  hasKey: boolean
  /** Encryption backend ready (Electron safeStorage or browser mock) */
  encryptionAvailable: boolean
  /** Stub returns false until a real provider adapter is wired */
  providerReady: boolean
  /** Why AI calls are disabled, if any */
  reason: string | null
}

/**
 * Thin agent facade. Stub implementation returns null / unavailable;
 * real adapters inject later from main-process provider + secrets.
 */
export interface AiPort {
  status(): Promise<AiAvailability>
  complete(input: AiCompleteInput): Promise<AiCompleteResult | null>
}
