import type { TutorPort } from '@/types/tagalog'

/**
 * Disabled TutorPort stub. Real adapters inject later from shared agent/secrets —
 * keep vendor SDKs out of this module.
 */
export const disabledTutorPort: TutorPort = {
  async suggestNext() {
    return null
  },
  async explain() {
    return null
  },
  async roleplay() {
    return null
  },
  async gradeUtterance() {
    return null
  }
}

export function isTutorAvailable(): boolean {
  return false
}
