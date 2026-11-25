export type DiarySessionKind = 'timer' | 'guided' | 'video'

export interface DiarySessionDurationConfig {
  default: number
  min: number
  max: number
  step: number
}

export interface DiarySessionMode {
  id: string
  kind: DiarySessionKind
  label: string
  stepsFile?: string
  url?: string
  durationMinutes?: DiarySessionDurationConfig
}

export interface DiarySessionStep {
  title: string
  body: string
}

export interface DiarySessionCompletion {
  accomplishmentText: string
  tags?: string[]
}

/** Catalog template as loaded for the renderer (modes + optional resolved steps). */
export interface DiarySessionTemplate {
  schemaVersion: 1
  id: string
  title: string
  emoji: string | null
  kind: DiarySessionKind
  modes: DiarySessionMode[]
  durationMinutes: DiarySessionDurationConfig | null
  completion: DiarySessionCompletion
  enabled: boolean
  updatedAt: string
  path: string
}

export interface DiarySessionDetail extends DiarySessionTemplate {
  /** Steps keyed by mode id for guided modes that have a steps file. */
  stepsByMode: Record<string, DiarySessionStep[]>
}

export interface DiarySessionCompleteInput {
  date: string
  sessionId: string
  modeId: string
  minutes?: number
  partial?: boolean
  modeLabel?: string
}
