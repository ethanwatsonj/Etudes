import type { AiAvailability, AiCompleteInput, AiCompleteResult } from '../../../src/types/ai'
import { getEncryptionInfo, hasSecret, readSecret } from '../secrets/store'

/**
 * AI provider backed by the `ai.default` secret (Gemini generateContent).
 * Modules must not import vendor SDKs — only this adapter talks to the network.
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
  return {
    hasKey: true,
    encryptionAvailable: true,
    providerReady: true,
    reason: null
  }
}

/** Gemini 2.0 Flash complete — returns null when unavailable or on failure. */
export async function completeAi(input: AiCompleteInput): Promise<AiCompleteResult | null> {
  const availability = getAiAvailability()
  if (!availability.hasKey || !availability.encryptionAvailable) return null

  const key = readSecret('ai.default')
  if (!key) return null

  const system = input.system?.trim() ?? ''
  const prompt = input.prompt.trim()
  if (!prompt) return null

  const textBody = system ? `${system}\n\n${prompt}` : prompt
  const url =
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' +
    encodeURIComponent(key)

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: textBody }] }],
        generationConfig: { temperature: 0.2 }
      })
    })
    if (!res.ok) {
      const errText = await res.text()
      console.warn('[etudes:ai] Gemini error', res.status, errText.slice(0, 200))
      return null
    }
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
    }
    const text =
      data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
    const trimmed = text.trim()
    if (!trimmed) return null
    return { text: trimmed }
  } catch (err) {
    console.warn('[etudes:ai] complete failed', err)
    return null
  }
}
