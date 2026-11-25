import type { AiAvailability, AiCompleteInput, AiCompleteResult, AiPort } from '@/types/ai'

/**
 * Renderer-side AI port. Talks to main via IPC (or browser mock).
 * Modules should use this — never vendor SDKs.
 */
export function createAiPort(): AiPort {
  return {
    async status(): Promise<AiAvailability> {
      return window.etudes.aiStatus()
    },
    async complete(input: AiCompleteInput): Promise<AiCompleteResult | null> {
      return window.etudes.aiComplete(input)
    }
  }
}

let shared: AiPort | null = null

/** Shared singleton for modules (Tagalog TutorPort, future agent UI). */
export function getAiPort(): AiPort {
  if (!shared) shared = createAiPort()
  return shared
}
