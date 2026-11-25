export interface DiaryAccomplishment {
  id: string
  text: string
  /**
   * Planned vs done. Explicit `false` = planned (todo).
   * Explicit `true`, or legacy items without this field, count as done.
   */
  done?: boolean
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
