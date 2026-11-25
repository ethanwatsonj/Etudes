import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'fs'
import { basename, join } from 'path'
import matter from 'gray-matter'
import yaml from 'js-yaml'
import type {
  TagalogProfile,
  TagalogProgressEvent,
  TagalogReading,
  TagalogReadingFrontmatter,
  TagalogResource,
  TagalogResourceFrontmatter,
  TagalogResourceInput,
  TagalogVocabCard
} from '../../../src/types/tagalog'
import {
  tagalogProfileRelativePath,
  tagalogProgressRelativePath,
  tagalogReadingDir,
  tagalogResourcesDir,
  tagalogVocabRelativePath
} from '../../../src/lib/paths'
import { requireDataRoot } from './data-root'

function defaultProfile(): TagalogProfile {
  return {
    schemaVersion: 1,
    language: 'tl',
    displayName: 'Tagalog',
    level: {
      cefr: 'A1',
      selfLabel: 'beginner'
    },
    goals: ['Hold a short grocery conversation', 'Read kids’ stories with light gloss'],
    focus: ['everyday phrases', 'listening comprehension'],
    prefs: {
      dailyMinutesTarget: 15,
      romanization: true,
      voiceWhenAvailable: true
    },
    updatedAt: new Date().toISOString()
  }
}

function ensureTagalogDirs(dataRoot: string): void {
  mkdirSync(join(dataRoot, 'tagalog', 'vocab'), { recursive: true })
  mkdirSync(join(dataRoot, 'tagalog', 'resources'), { recursive: true })
  mkdirSync(join(dataRoot, 'tagalog', 'reading'), { recursive: true })
  mkdirSync(join(dataRoot, 'tagalog', 'sessions'), { recursive: true })

  const profilePath = join(dataRoot, tagalogProfileRelativePath())
  if (!existsSync(profilePath)) {
    writeFileSync(profilePath, yaml.dump(defaultProfile()), 'utf8')
  }

  const progressPath = join(dataRoot, tagalogProgressRelativePath())
  if (!existsSync(progressPath)) {
    writeFileSync(progressPath, '', 'utf8')
  }

  const vocabPath = join(dataRoot, tagalogVocabRelativePath())
  if (!existsSync(vocabPath)) {
    writeFileSync(vocabPath, '', 'utf8')
  }
}

function normalizeProfile(raw: unknown): TagalogProfile {
  const base = defaultProfile()
  if (!raw || typeof raw !== 'object') return base
  const data = raw as Record<string, unknown>
  const level =
    data.level && typeof data.level === 'object'
      ? (data.level as Record<string, unknown>)
      : {}
  const prefs =
    data.prefs && typeof data.prefs === 'object'
      ? (data.prefs as Record<string, unknown>)
      : {}

  return {
    schemaVersion: 1,
    language: 'tl',
    displayName: typeof data.displayName === 'string' ? data.displayName : base.displayName,
    level: {
      cefr:
        typeof level.cefr === 'string' || level.cefr === null
          ? (level.cefr as TagalogProfile['level']['cefr'])
          : base.level.cefr,
      selfLabel:
        typeof level.selfLabel === 'string' ? level.selfLabel : base.level.selfLabel
    },
    goals: Array.isArray(data.goals) ? data.goals.map(String) : base.goals,
    focus: Array.isArray(data.focus) ? data.focus.map(String) : base.focus,
    prefs: {
      dailyMinutesTarget:
        typeof prefs.dailyMinutesTarget === 'number'
          ? prefs.dailyMinutesTarget
          : base.prefs.dailyMinutesTarget,
      romanization:
        typeof prefs.romanization === 'boolean'
          ? prefs.romanization
          : base.prefs.romanization,
      voiceWhenAvailable:
        typeof prefs.voiceWhenAvailable === 'boolean'
          ? prefs.voiceWhenAvailable
          : base.prefs.voiceWhenAvailable
    },
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : base.updatedAt
  }
}

export function getTagalogProfile(): TagalogProfile {
  const dataRoot = requireDataRoot()
  ensureTagalogDirs(dataRoot)
  const filePath = join(dataRoot, tagalogProfileRelativePath())
  try {
    const raw = yaml.load(readFileSync(filePath, 'utf8'))
    return normalizeProfile(raw)
  } catch {
    return defaultProfile()
  }
}

export function saveTagalogProfile(input: Partial<TagalogProfile>): TagalogProfile {
  const dataRoot = requireDataRoot()
  ensureTagalogDirs(dataRoot)
  const current = getTagalogProfile()
  const next: TagalogProfile = normalizeProfile({
    ...current,
    ...input,
    level: { ...current.level, ...(input.level ?? {}) },
    prefs: { ...current.prefs, ...(input.prefs ?? {}) },
    updatedAt: new Date().toISOString()
  })
  writeFileSync(join(dataRoot, tagalogProfileRelativePath()), yaml.dump(next), 'utf8')
  return next
}

function parseJsonlLines<T>(raw: string, map: (obj: Record<string, unknown>) => T | null): T[] {
  const out: T[] = []
  for (const line of raw.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    try {
      const obj = JSON.parse(trimmed) as Record<string, unknown>
      const mapped = map(obj)
      if (mapped) out.push(mapped)
    } catch {
      // skip corrupt lines
    }
  }
  return out
}

export function listTagalogProgress(limit = 50): TagalogProgressEvent[] {
  const dataRoot = requireDataRoot()
  ensureTagalogDirs(dataRoot)
  const filePath = join(dataRoot, tagalogProgressRelativePath())
  if (!existsSync(filePath)) return []
  const events = parseJsonlLines(readFileSync(filePath, 'utf8'), (obj) => {
    if (typeof obj.at !== 'string' || typeof obj.kind !== 'string') return null
    return {
      at: obj.at,
      kind: obj.kind as TagalogProgressEvent['kind'],
      ref: typeof obj.ref === 'string' ? obj.ref : undefined,
      result: typeof obj.result === 'string' ? obj.result : undefined
    }
  })
  return events.slice(-limit).reverse()
}

export function appendTagalogProgress(event: TagalogProgressEvent): TagalogProgressEvent {
  const dataRoot = requireDataRoot()
  ensureTagalogDirs(dataRoot)
  const filePath = join(dataRoot, tagalogProgressRelativePath())
  const line = JSON.stringify(event) + '\n'
  writeFileSync(filePath, existsSync(filePath) ? readFileSync(filePath, 'utf8') + line : line, 'utf8')
  return event
}

function normalizeCard(obj: Record<string, unknown>): TagalogVocabCard | null {
  if (typeof obj.id !== 'string' || typeof obj.tl !== 'string' || typeof obj.en !== 'string') {
    return null
  }
  return {
    id: obj.id,
    tl: obj.tl,
    en: obj.en,
    tags: Array.isArray(obj.tags) ? obj.tags.map(String) : [],
    due: typeof obj.due === 'string' ? obj.due : null,
    intervalDays: typeof obj.intervalDays === 'number' ? obj.intervalDays : 0,
    ease: typeof obj.ease === 'number' ? obj.ease : 2.5,
    lastResult: typeof obj.lastResult === 'string' ? obj.lastResult : null
  }
}

export function listTagalogCards(): TagalogVocabCard[] {
  const dataRoot = requireDataRoot()
  ensureTagalogDirs(dataRoot)
  const filePath = join(dataRoot, tagalogVocabRelativePath())
  if (!existsSync(filePath)) return []
  return parseJsonlLines(readFileSync(filePath, 'utf8'), normalizeCard)
}

function walkMarkdown(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, name.name)
    if (name.isDirectory()) walkMarkdown(full, out)
    else if (name.isFile() && name.name.endsWith('.md')) out.push(full)
  }
  return out
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 48) || 'resource'
}

function parseResource(filePath: string): TagalogResource | null {
  try {
    const raw = readFileSync(filePath, 'utf8')
    const parsed = matter(raw)
    const data = parsed.data as Partial<TagalogResourceFrontmatter>
    const filename = basename(filePath)
    const frontmatter: TagalogResourceFrontmatter = {
      id: data.id ?? filename.replace(/\.md$/, ''),
      title: data.title ?? filename.replace(/\.md$/, ''),
      url: data.url ?? '',
      license: data.license ?? 'unknown',
      kind: data.kind ?? 'other',
      level: data.level ?? null,
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
      addedAt: data.addedAt ?? new Date().toISOString().slice(0, 10),
      lastCheckedAt: data.lastCheckedAt ?? null
    }
    return {
      path: filePath,
      filename,
      frontmatter,
      body: parsed.content.replace(/^\n/, '')
    }
  } catch {
    return null
  }
}

export function listTagalogResources(): TagalogResource[] {
  const dataRoot = requireDataRoot()
  ensureTagalogDirs(dataRoot)
  const root = join(dataRoot, tagalogResourcesDir())
  const files = walkMarkdown(root)
  const items: TagalogResource[] = []
  for (const file of files) {
    const resource = parseResource(file)
    if (resource) items.push(resource)
  }
  return items.sort((a, b) => b.frontmatter.addedAt.localeCompare(a.frontmatter.addedAt))
}

export function upsertTagalogResource(input: TagalogResourceInput): TagalogResource {
  const dataRoot = requireDataRoot()
  ensureTagalogDirs(dataRoot)
  const id = input.id?.trim() || `res_${slugify(input.title)}`
  const filename = `${id}.md`
  const filePath = join(dataRoot, tagalogResourcesDir(), filename)
  const existing = existsSync(filePath) ? parseResource(filePath) : null
  const frontmatter: TagalogResourceFrontmatter = {
    id,
    title: input.title.trim() || id,
    url: input.url.trim(),
    license: input.license ?? existing?.frontmatter.license ?? 'unknown',
    kind: input.kind ?? existing?.frontmatter.kind ?? 'other',
    level: input.level !== undefined ? input.level : (existing?.frontmatter.level ?? null),
    tags: input.tags ?? existing?.frontmatter.tags ?? [],
    addedAt: existing?.frontmatter.addedAt ?? new Date().toISOString().slice(0, 10),
    lastCheckedAt: existing?.frontmatter.lastCheckedAt ?? null
  }
  const body = (input.notes ?? existing?.body ?? '').replace(/\n$/, '') + '\n'
  writeFileSync(filePath, matter.stringify(body, frontmatter), 'utf8')
  const saved = parseResource(filePath)
  if (!saved) throw new Error('Failed to write resource')
  return saved
}

function parseReading(filePath: string): TagalogReading | null {
  try {
    const raw = readFileSync(filePath, 'utf8')
    const parsed = matter(raw)
    const data = parsed.data as Partial<TagalogReadingFrontmatter>
    const filename = basename(filePath)
    return {
      path: filePath,
      filename,
      frontmatter: {
        id: data.id ?? filename.replace(/\.md$/, ''),
        title: data.title ?? filename.replace(/\.md$/, ''),
        level: data.level ?? null,
        tags: Array.isArray(data.tags) ? data.tags.map(String) : []
      },
      body: parsed.content.replace(/^\n/, '')
    }
  } catch {
    return null
  }
}

export function listTagalogReading(): TagalogReading[] {
  const dataRoot = requireDataRoot()
  ensureTagalogDirs(dataRoot)
  const root = join(dataRoot, tagalogReadingDir())
  const files = walkMarkdown(root)
  const items: TagalogReading[] = []
  for (const file of files) {
    const reading = parseReading(file)
    if (reading) items.push(reading)
  }
  return items.sort((a, b) => a.frontmatter.title.localeCompare(b.frontmatter.title))
}
