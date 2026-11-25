import { getAiPort } from '@/lib/ai/port'
import type { TutorPort } from '@/types/tagalog'

/**
 * TutorPort backed by the shared AI facade.
 * Still no-op until a real provider adapter is wired — keep vendor SDKs out.
 */
export const disabledTutorPort: TutorPort = {
  async suggestNext() {
    const result = await getAiPort().complete({
      prompt: 'Suggest the next Tagalog practice step.',
      system: 'You are a Tagalog tutor. Keep replies short.'
    })
    return result?.text ?? null
  },
  async explain(text: string) {
    const result = await getAiPort().complete({
      prompt: text,
      system: 'Explain this Tagalog phrase simply.'
    })
    return result?.text ?? null
  },
  async roleplay(scene: string) {
    const result = await getAiPort().complete({
      prompt: scene,
      system: 'Roleplay a short Tagalog conversation scene.'
    })
    return result?.text ?? null
  },
  async gradeUtterance(utterance: string, target?: string) {
    const result = await getAiPort().complete({
      prompt: target ? `Utterance: ${utterance}\nTarget: ${target}` : utterance,
      system: 'Gently grade this Tagalog utterance.'
    })
    return result?.text ?? null
  }
}

/**
 * Sync gate for UI. Remains false until a provider adapter reports ready
 * (having a stored key alone is not enough).
 */
export function isTutorAvailable(): boolean {
  return false
}
