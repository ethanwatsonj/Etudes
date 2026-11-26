/** When Ethan plans to do an open item — not calendar days, just buckets. */
export type AccomplishmentWhen = 'today' | 'week' | 'eventually'

export interface DiaryAccomplishment {
  id: string
  text: string
  /**
   * Planned vs done. Explicit `false` = planned (todo).
   * Explicit `true`, or legacy items without this field, count as done.
   */
  done?: boolean
  /**
   * Open-item bucket. Missing/unknown on open items → today.
   * Kept when completing so reopen restores the same bucket.
   */
  when?: AccomplishmentWhen
  /** Optional metadata when logged from a diary session launcher. */
  source?: string
  sessionId?: string
  modeId?: string
  completedAt?: string
}

/** Planned = explicitly `done: false`. Everything else (incl. legacy) is done. */
export function isAccomplishmentDone(item: DiaryAccomplishment): boolean {
  return item.done !== false
}

/** Default bucket for new/legacy open items is Today. */
export function accomplishmentWhen(item: DiaryAccomplishment): AccomplishmentWhen {
  if (item.when === 'week' || item.when === 'eventually') return item.when
  return 'today'
}

export interface DiaryFrontmatter {
  id: string
  date: string
  title: string
  tags: string[]
  mood: string | null
  accomplishments: DiaryAccomplishment[]
  createdAt: string
  updatedAt: string
}

export interface DiaryEntry {
  path: string
  date: string
  frontmatter: DiaryFrontmatter
  body: string
}

export interface DiaryListItem {
  date: string
  title: string
  path: string
  tags: string[]
  accomplishmentCount: number
}

export interface DiaryUpsertInput {
  date: string
  title: string
  body: string
  tags?: string[]
  accomplishments?: DiaryAccomplishment[]
}
