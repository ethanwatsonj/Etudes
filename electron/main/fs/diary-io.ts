import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import matter from 'gray-matter'
import type {
  AccomplishmentWhen,
  DiaryAccomplishment,
  DiaryEntry,
  DiaryFrontmatter,
  DiaryListItem,
  DiaryUpsertInput
} from '../../../src/types/diary'
import { isAccomplishmentDone } from '../../../src/types/diary'

function normalizeWhen(raw: unknown): AccomplishmentWhen | undefined {
  if (raw === 'today' || raw === 'week' || raw === 'eventually') return raw
  return undefined
}
import { diaryRelativePath } from '../../../src/lib/paths'
import { requireDataRoot } from './data-root'

function absoluteDiaryPath(dataRoot: string, date: string): string {
  return join(dataRoot, diaryRelativePath(date))
}

function normalizeAccomplishments(raw: unknown): DiaryAccomplishment[] {
  if (!Array.isArray(raw)) return []
  const out: DiaryAccomplishment[] = []
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i]
    if (typeof item === 'string') {
      const text = item.trim()
      if (!text) continue
      out.push({ id: `a_${i + 1}`, text })
      continue
    }
    if (item && typeof item === 'object') {
      const record = item as Record<string, unknown>
      const text = typeof record.text === 'string' ? record.text.trim() : ''
      if (!text) continue
      const id =
        typeof record.id === 'string' && record.id.trim()
          ? record.id.trim()
          : `a_${i + 1}`
      const accomplishment: DiaryAccomplishment = { id, text }
      if (typeof record.done === 'boolean') {
        accomplishment.done = record.done
      } else if (typeof record.completedAt === 'string' && record.completedAt.trim()) {
        // Session / checked items historically only stored completedAt.
        accomplishment.done = true
      }
      if (typeof record.source === 'string' && record.source.trim()) {
        accomplishment.source = record.source.trim()
      }
      if (typeof record.sessionId === 'string' && record.sessionId.trim()) {
        accomplishment.sessionId = record.sessionId.trim()
      }
      if (typeof record.modeId === 'string' && record.modeId.trim()) {
        accomplishment.modeId = record.modeId.trim()
      }
      if (typeof record.completedAt === 'string' && record.completedAt.trim()) {
        accomplishment.completedAt = record.completedAt.trim()
      }
      const when = normalizeWhen(record.when)
      if (when) {
        accomplishment.when = when
      } else if (accomplishment.done === false) {
        // Open items without a bucket land in Today.
        accomplishment.when = 'today'
      }
      out.push(accomplishment)
    }
  }
  return out
}

function parseEntry(filePath: string, date: string): DiaryEntry {
  const raw = readFileSync(filePath, 'utf8')
  const parsed = matter(raw)
  const data = parsed.data as Partial<DiaryFrontmatter> & { accomplishments?: unknown }
  const frontmatter: DiaryFrontmatter = {
    id: data.id ?? date,
    date: data.date ?? date,
    title: data.title ?? date,
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    mood: data.mood ?? null,
    accomplishments: normalizeAccomplishments(data.accomplishments),
    createdAt: data.createdAt ?? new Date().toISOString(),
    updatedAt: data.updatedAt ?? new Date().toISOString()
  }
  return { path: filePath, date, frontmatter, body: parsed.content.replace(/^\n/, '') }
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

export function listDiaryEntries(): DiaryListItem[] {
  const dataRoot = requireDataRoot()
  const root = join(dataRoot, 'diary', 'entries')
  const files = walkMarkdown(root)
  const items: DiaryListItem[] = []

  for (const file of files) {
    const base = file.split('/').pop() ?? ''
    const date = base.replace(/\.md$/, '')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
    try {
      const entry = parseEntry(file, date)
      items.push({
        date: entry.date,
        title: entry.frontmatter.title,
        path: entry.path,
        tags: entry.frontmatter.tags,
        accomplishmentCount: entry.frontmatter.accomplishments.filter(isAccomplishmentDone)
          .length
      })
    } catch {
      // skip corrupt files
    }
  }

  return items.sort((a, b) => b.date.localeCompare(a.date))
}

export function getDiaryEntry(date: string): DiaryEntry | null {
  const dataRoot = requireDataRoot()
  const filePath = absoluteDiaryPath(dataRoot, date)
  if (!existsSync(filePath)) return null
  try {
    return parseEntry(filePath, date)
  } catch {
    // Corrupt markdown/frontmatter — treat as missing so the UI can reset cleanly.
    return null
  }
}

export function upsertDiaryEntry(input: DiaryUpsertInput): DiaryEntry {
  const { date, title, body, tags = [], accomplishments } = input
  const dataRoot = requireDataRoot()
  const filePath = absoluteDiaryPath(dataRoot, date)
  mkdirSync(join(filePath, '..'), { recursive: true })

  const existing = existsSync(filePath) ? parseEntry(filePath, date) : null
  const now = new Date().toISOString()
  const nextAccomplishments =
    accomplishments !== undefined
      ? normalizeAccomplishments(accomplishments)
      : (existing?.frontmatter.accomplishments ?? [])

  const frontmatter: DiaryFrontmatter = {
    id: existing?.frontmatter.id ?? date,
    date,
    title: title.trim(),
    tags,
    mood: existing?.frontmatter.mood ?? null,
    accomplishments: nextAccomplishments,
    createdAt: existing?.frontmatter.createdAt ?? now,
    updatedAt: now
  }

  const serialized = matter.stringify(body.replace(/\n$/, '') + '\n', frontmatter)
  writeFileSync(filePath, serialized, 'utf8')
  return parseEntry(filePath, date)
}
