import {
  getLesson,
  orderedLessons,
  type Lesson
} from '@/modules/tagalog/lessons'
import type { TagalogProgressEvent } from '@/types/tagalog'

/** Said-aloud refs look like `lessonId/itemId`. */
export function saidItemIdsForLesson(
  lessonId: string,
  progress: TagalogProgressEvent[]
): Set<string> {
  const prefix = `${lessonId}/`
  const said = new Set<string>()
  for (const event of progress) {
    if (event.kind !== 'voice' || event.result !== 'said' || !event.ref) continue
    if (!event.ref.startsWith(prefix)) continue
    said.add(event.ref.slice(prefix.length))
  }
  return said
}

export function lessonCompletionRatio(
  lesson: Lesson,
  progress: TagalogProgressEvent[]
): number {
  if (lesson.items.length === 0) return 0
  const said = saidItemIdsForLesson(lesson.id, progress)
  let n = 0
  for (const item of lesson.items) {
    if (said.has(item.id)) n += 1
  }
  return n / lesson.items.length
}

export function isLessonComplete(lesson: Lesson, progress: TagalogProgressEvent[]): boolean {
  // Complete when most phrases were marked said — listen/speak priority over perfection.
  return lessonCompletionRatio(lesson, progress) >= 0.6
}

export function isLessonUnlocked(lessonId: string, progress: TagalogProgressEvent[]): boolean {
  const path = orderedLessons()
  const idx = path.findIndex((l) => l.id === lessonId)
  if (idx <= 0) return true
  const prev = path[idx - 1]
  if (!prev) return true
  return isLessonComplete(prev, progress)
}

export function currentLessonId(progress: TagalogProgressEvent[]): string {
  const path = orderedLessons()
  for (const lesson of path) {
    if (!isLessonComplete(lesson, progress) && isLessonUnlocked(lesson.id, progress)) {
      return lesson.id
    }
  }
  return path[path.length - 1]?.id ?? 'u1-listen'
}

/** Light streak: consecutive local calendar days with any voice “said”. */
export function voiceStreakDays(progress: TagalogProgressEvent[]): number {
  const days = new Set<string>()
  for (const event of progress) {
    if (event.kind !== 'voice' || event.result !== 'said') continue
    days.add(event.at.slice(0, 10))
  }
  if (days.size === 0) return 0

  const today = new Date()
  const ymd = (d: Date): string => {
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
  }

  let streak = 0
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  // Allow yesterday start if nothing said today yet.
  if (!days.has(ymd(cursor))) {
    cursor.setDate(cursor.getDate() - 1)
    if (!days.has(ymd(cursor))) return 0
  }
  while (days.has(ymd(cursor))) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

export function lessonById(id: string): Lesson | undefined {
  return getLesson(id)
}
