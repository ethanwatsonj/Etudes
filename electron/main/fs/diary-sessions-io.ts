import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import matter from 'gray-matter'
import yaml from 'js-yaml'
import { diarySessionsDir } from '../../../src/lib/paths'
import type { DiaryEntry } from '../../../src/types/diary'
import type {
  DiarySessionCompleteInput,
  DiarySessionDetail,
  DiarySessionDurationConfig,
  DiarySessionKind,
  DiarySessionMode,
  DiarySessionStep,
  DiarySessionTemplate
} from '../../../src/types/diary-sessions'
import { getDiaryEntry, upsertDiaryEntry } from './diary-io'
import { requireDataRoot } from './data-root'

const CLEANUP_YAML = `schemaVersion: 1
id: cleanup
title: Cleanup
emoji: null
kind: timer
modes:
  - id: default
    kind: timer
    label: Timed tidy
durationMinutes:
  default: 15
  min: 10
  max: 20
  step: 5
completion:
  accomplishmentText: "Cleanup ({minutes} min)"
  tags: [home]
enabled: true
updatedAt: 2026-11-25T09:00:00-05:00
`

const YOGA_YAML = `schemaVersion: 1
id: yoga
title: Yoga
emoji: null
kind: guided
modes:
  - id: guided
    kind: guided
    label: Guided in-app
    stepsFile: yoga.steps.md
  - id: adrienne
    kind: video
    label: Yoga with Adrienne
    url: https://www.youtube.com/watch?v=v7AYKMP6rOE
completion:
  accomplishmentText: "Yoga — {modeLabel}"
  tags: [movement]
enabled: true
updatedAt: 2026-11-25T09:00:00-05:00
`

const YOGA_STEPS_MD = `---
sessionId: yoga
modeId: guided
schemaVersion: 1
---

## 1. Arrive
Sit or stand. Three breaths. Soften the jaw.

## 2. Cat–cow
Slow rounds; match breath to movement. ~2 min.

## 3. Down dog → walk to forward fold
Pedal the feet. Hang heavy. ~2 min.

## 4. Close
One pose of your choice. Thank yourself. Done.
`

const INDEX_YAML = `schemaVersion: 1
order: [yoga, cleanup]
`

function sessionsRoot(dataRoot: string): string {
  return join(dataRoot, diarySessionsDir())
}

function ensureSessionsCatalog(dataRoot: string): void {
  const root = sessionsRoot(dataRoot)
  mkdirSync(root, { recursive: true })

  const cleanupPath = join(root, 'cleanup.yaml')
  const yogaPath = join(root, 'yoga.yaml')
  const stepsPath = join(root, 'yoga.steps.md')
  const indexPath = join(root, '_index.yaml')

  if (!existsSync(cleanupPath)) writeFileSync(cleanupPath, CLEANUP_YAML, 'utf8')
  if (!existsSync(yogaPath)) writeFileSync(yogaPath, YOGA_YAML, 'utf8')
  if (!existsSync(stepsPath)) writeFileSync(stepsPath, YOGA_STEPS_MD, 'utf8')
  if (!existsSync(indexPath)) writeFileSync(indexPath, INDEX_YAML, 'utf8')
}

function isKind(value: unknown): value is DiarySessionKind {
  return value === 'timer' || value === 'guided' || value === 'video'
}

function normalizeDuration(raw: unknown): DiarySessionDurationConfig | null {
  if (!raw || typeof raw !== 'object') return null
  const data = raw as Record<string, unknown>
  const def = typeof data.default === 'number' ? data.default : null
  const min = typeof data.min === 'number' ? data.min : null
  const max = typeof data.max === 'number' ? data.max : null
  const step = typeof data.step === 'number' ? data.step : 1
  if (def === null || min === null || max === null) return null
  return { default: def, min, max, step }
}

function normalizeModes(
  raw: unknown,
  fallbackKind: DiarySessionKind,
  duration: DiarySessionDurationConfig | null
): DiarySessionMode[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [
      {
        id: 'default',
        kind: fallbackKind,
        label: 'Default',
        durationMinutes: duration ?? undefined
      }
    ]
  }

  const modes: DiarySessionMode[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const record = item as Record<string, unknown>
    if (typeof record.id !== 'string' || !record.id.trim()) continue
    if (!isKind(record.kind)) continue
    const label =
      typeof record.label === 'string' && record.label.trim()
        ? record.label.trim()
        : record.id
    const mode: DiarySessionMode = {
      id: record.id.trim(),
      kind: record.kind,
      label
    }
    if (typeof record.stepsFile === 'string' && record.stepsFile.trim()) {
      mode.stepsFile = record.stepsFile.trim()
    }
    if (typeof record.url === 'string' && record.url.trim()) {
      mode.url = record.url.trim()
    }
    const modeDuration = normalizeDuration(record.durationMinutes)
    if (modeDuration) mode.durationMinutes = modeDuration
    else if (record.kind === 'timer' && duration) mode.durationMinutes = duration
    modes.push(mode)
  }

  return modes.length > 0
    ? modes
    : [
        {
          id: 'default',
          kind: fallbackKind,
          label: 'Default',
          durationMinutes: duration ?? undefined
        }
      ]
}

function parseStepsMarkdown(raw: string): DiarySessionStep[] {
  const parsed = matter(raw)
  const body = parsed.content.replace(/^\n/, '')
  const steps: DiarySessionStep[] = []
  const sections = body.split(/^##\s+/m).map((part) => part.trim()).filter(Boolean)

  for (const section of sections) {
    const lines = section.split('\n')
    const title = (lines[0] ?? '').replace(/^\d+\.\s*/, '').trim()
    const stepBody = lines.slice(1).join('\n').trim()
    if (!title) continue
    steps.push({ title, body: stepBody })
  }

  return steps
}

function loadStepsFile(dir: string, stepsFile: string): DiarySessionStep[] {
  const filePath = join(dir, stepsFile)
  if (!existsSync(filePath)) return []
  try {
    return parseStepsMarkdown(readFileSync(filePath, 'utf8'))
  } catch {
    return []
  }
}

function parseTemplateFile(filePath: string): DiarySessionTemplate | null {
  try {
    const raw = yaml.load(readFileSync(filePath, 'utf8'))
    if (!raw || typeof raw !== 'object') return null
    const data = raw as Record<string, unknown>
    if (typeof data.id !== 'string' || !data.id.trim()) return null
    if (typeof data.title !== 'string' || !data.title.trim()) return null
    if (!isKind(data.kind)) return null

    const durationMinutes = normalizeDuration(data.durationMinutes)
    const modes = normalizeModes(data.modes, data.kind, durationMinutes)
    const completionRaw =
      data.completion && typeof data.completion === 'object'
        ? (data.completion as Record<string, unknown>)
        : {}
    const accomplishmentText =
      typeof completionRaw.accomplishmentText === 'string' &&
      completionRaw.accomplishmentText.trim()
        ? completionRaw.accomplishmentText.trim()
        : '{title}'

    return {
      schemaVersion: 1,
      id: data.id.trim(),
      title: data.title.trim(),
      emoji: typeof data.emoji === 'string' ? data.emoji : null,
      kind: data.kind,
      modes,
      durationMinutes,
      completion: {
        accomplishmentText,
        tags: Array.isArray(completionRaw.tags)
          ? completionRaw.tags.map(String)
          : undefined
      },
      enabled: data.enabled !== false,
      updatedAt:
        typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
      path: filePath
    }
  } catch {
    return null
  }
}

function readIndexOrder(dir: string): string[] {
  const indexPath = join(dir, '_index.yaml')
  if (!existsSync(indexPath)) return []
  try {
    const raw = yaml.load(readFileSync(indexPath, 'utf8'))
    if (!raw || typeof raw !== 'object') return []
    const order = (raw as Record<string, unknown>).order
    return Array.isArray(order) ? order.map(String) : []
  } catch {
    return []
  }
}

function sortTemplates(templates: DiarySessionTemplate[], order: string[]): DiarySessionTemplate[] {
  const rank = new Map(order.map((id, index) => [id, index]))
  return [...templates].sort((a, b) => {
    const ai = rank.has(a.id) ? rank.get(a.id)! : Number.MAX_SAFE_INTEGER
    const bi = rank.has(b.id) ? rank.get(b.id)! : Number.MAX_SAFE_INTEGER
    if (ai !== bi) return ai - bi
    return a.title.localeCompare(b.title)
  })
}

export function listDiarySessions(): DiarySessionTemplate[] {
  const dataRoot = requireDataRoot()
  ensureSessionsCatalog(dataRoot)
  const dir = sessionsRoot(dataRoot)
  const files = readdirSync(dir).filter(
    (name) => name.endsWith('.yaml') && name !== '_index.yaml'
  )
  const templates: DiarySessionTemplate[] = []
  for (const name of files) {
    const parsed = parseTemplateFile(join(dir, name))
    if (parsed && parsed.enabled) templates.push(parsed)
  }
  return sortTemplates(templates, readIndexOrder(dir))
}

export function getDiarySession(id: string): DiarySessionDetail | null {
  const dataRoot = requireDataRoot()
  ensureSessionsCatalog(dataRoot)
  const dir = sessionsRoot(dataRoot)
  const filePath = join(dir, `${id}.yaml`)
  if (!existsSync(filePath)) {
    // also allow matching by id inside any yaml
    const match = listDiarySessions().find((item) => item.id === id)
    if (!match) return null
    return attachSteps(match, dir)
  }
  const template = parseTemplateFile(filePath)
  if (!template || !template.enabled) return null
  return attachSteps(template, dir)
}

function attachSteps(template: DiarySessionTemplate, dir: string): DiarySessionDetail {
  const stepsByMode: Record<string, DiarySessionStep[]> = {}
  for (const mode of template.modes) {
    if (mode.kind === 'guided' && mode.stepsFile) {
      stepsByMode[mode.id] = loadStepsFile(dir, mode.stepsFile)
    }
  }
  return { ...template, stepsByMode }
}

function formatAccomplishmentText(
  template: string,
  vars: { title: string; modeLabel: string; minutes?: number }
): string {
  return template
    .split('{title}')
    .join(vars.title)
    .split('{modeLabel}')
    .join(vars.modeLabel)
    .split('{minutes}')
    .join(vars.minutes != null ? String(vars.minutes) : '')
}

function newAccomplishmentId(): string {
  return `a_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

export function completeDiarySession(input: DiarySessionCompleteInput): DiaryEntry {
  const detail = getDiarySession(input.sessionId)
  if (!detail) throw new Error(`Unknown session: ${input.sessionId}`)

  const mode =
    detail.modes.find((item) => item.id === input.modeId) ?? detail.modes[0]
  if (!mode) throw new Error(`Session ${input.sessionId} has no modes`)

  const modeLabel = input.modeLabel?.trim() || mode.label
  let text = formatAccomplishmentText(detail.completion.accomplishmentText, {
    title: detail.title,
    modeLabel,
    minutes: input.minutes
  }).trim()

  if (input.partial) {
    text = text ? `${text} (partial)` : `${detail.title} (partial)`
  }
  if (!text) text = detail.title

  const existing = getDiaryEntry(input.date)
  const accomplishments = [...(existing?.frontmatter.accomplishments ?? [])]
  accomplishments.push({
    id: newAccomplishmentId(),
    text,
    done: true,
    source: 'session',
    sessionId: detail.id,
    modeId: mode.id,
    completedAt: new Date().toISOString()
  })

  const tags = Array.from(
    new Set([...(existing?.frontmatter.tags ?? []), ...(detail.completion.tags ?? [])])
  )

  return upsertDiaryEntry({
    date: input.date,
    title: existing?.frontmatter.title ?? 'Today',
    body: existing?.body ?? '',
    tags,
    accomplishments
  })
}

/** Seed helper — creates catalog dirs + samples if missing. */
export function ensureDiarySessionsSchema(dataRoot: string): void {
  ensureSessionsCatalog(dataRoot)
}
