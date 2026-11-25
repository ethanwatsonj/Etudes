import type { AiAvailability, AiCompleteInput, AiCompleteResult } from '../../../src/types/ai'
import { getEncryptionInfo, hasSecret, readSecret } from '../secrets/store'

/**
 * Stub AI provider. Checks the `ai.default` secret slot but does not call any
 * vendor API yet — adapters plug in later without rewriting modules.
 */
export function getAiAvailability(): AiAvailability {
  const enc = getEncryptionInfo()
  const hasKey = hasSecret('ai.default')
  if (!enc.available) {
    return {
      hasKey,
      encryptionAvailable: false,
      providerReady: false,
      reason: enc.reason ?? 'Encryption unavailable'
    }
  }
  if (!hasKey) {
    return {
      hasKey: false,
      encryptionAvailable: true,
      providerReady: false,
      reason: 'Add an AI API key in Settings to enable AI hooks'
    }
  }
  // Key present; real HTTP adapter not wired yet (intentionally stubbed).
  return {
    hasKey: true,
    encryptionAvailable: true,
    providerReady: false,
    reason: 'AI provider adapter not wired yet — key is stored securely'
  }
}

export function completeAi(_input: AiCompleteInput): AiCompleteResult | null {
  const availability = getAiAvailability()
  if (!availability.hasKey) return null
  // Touch the secret so future adapters have a single read path; discard value.
  void readSecret('ai.default')
  // No vendor call in this stub.
  return null
}
