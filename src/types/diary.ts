export interface DiaryAccomplishment {
  id: string
  text: string
  /** Optional metadata when logged from a diary session launcher. */
  source?: string
  sessionId?: string
  modeId?: string
  completedAt?: string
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
