/** Tagalog module types — file-backed under `{dataRoot}/tagalog/`. */

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'

export type TagalogProgressKind = 'read' | 'flashcard' | 'conversation' | 'voice'

export type TagalogResourceKind =
  | 'course'
  | 'audio'
  | 'dictionary'
  | 'reading'
  | 'video'
  | 'other'

export type TagalogResourceLicense = 'cc-by' | 'public-domain' | 'unknown' | 'other'

/** Practice is listen/speak lessons; legacy tabs retired. */
export type TagalogPracticeTab = 'lessons'

export interface TagalogProfile {
  schemaVersion: 1
  language: 'tl'
  displayName: string
  level: {
    cefr: CefrLevel | null
    selfLabel: string
  }
  goals: string[]
  focus: string[]
  prefs: {
    dailyMinutesTarget: number
    romanization: boolean
    voiceWhenAvailable: boolean
  }
  updatedAt: string
}

export interface TagalogProgressEvent {
  at: string
  kind: TagalogProgressKind
  ref?: string
  result?: string
}

export interface TagalogVocabCard {
  id: string
  tl: string
  en: string
  tags: string[]
  due: string | null
  intervalDays: number
  ease: number
  lastResult: string | null
}

export interface TagalogResourceFrontmatter {
  id: string
  title: string
  url: string
  license: TagalogResourceLicense
  kind: TagalogResourceKind
  level: CefrLevel | null
  tags: string[]
  addedAt: string
  lastCheckedAt: string | null
}

export interface TagalogResource {
  path: string
  filename: string
  frontmatter: TagalogResourceFrontmatter
  body: string
}

export interface TagalogResourceInput {
  id?: string
  title: string
  url: string
  notes?: string
  license?: TagalogResourceLicense
  kind?: TagalogResourceKind
  level?: CefrLevel | null
  tags?: string[]
}

export interface TagalogReadingFrontmatter {
  id: string
  title: string
  level: CefrLevel | null
  tags: string[]
}

export interface TagalogReading {
  path: string
  filename: string
  frontmatter: TagalogReadingFrontmatter
  body: string
}

export interface TagalogSessionFrontmatter {
  id: string
  date: string
  mode: 'conversation' | 'tutor' | 'voice'
  levelAtTime: CefrLevel | null
  goalsTouched: string[]
}

export interface TagalogSession {
  path: string
  frontmatter: TagalogSessionFrontmatter
  body: string
}

/** Provider-agnostic tutor surface — no-op until agent/secrets land. */
export interface TutorPort {
  suggestNext(): Promise<string | null>
  explain(text: string): Promise<string | null>
  roleplay(scene: string): Promise<string | null>
  gradeUtterance(utterance: string, target?: string): Promise<string | null>
}
