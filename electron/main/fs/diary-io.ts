import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import matter from 'gray-matter'
import type { DiaryEntry, DiaryFrontmatter, DiaryListItem } from '../../../src/types/diary'
import { diaryRelativePath } from '../../../src/lib/paths'
import { requireDataRoot } from './data-root'

function absoluteDiaryPath(dataRoot: string, date: string): string {
  return join(dataRoot, diaryRelativePath(date))
}

function parseEntry(filePath: string, date: string): DiaryEntry {
  const raw = readFileSync(filePath, 'utf8')
  const parsed = matter(raw)
  const data = parsed.data as Partial<DiaryFrontmatter>
  const frontmatter: DiaryFrontmatter = {
    id: data.id ?? date,
    date: data.date ?? date,
    title: data.title ?? date,
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    mood: data.mood ?? null,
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
        tags: entry.frontmatter.tags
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
  return parseEntry(filePath, date)
}

export function upsertDiaryEntry(
  date: string,
  title: string,
  body: string,
  tags: string[] = []
): DiaryEntry {
  const dataRoot = requireDataRoot()
  const filePath = absoluteDiaryPath(dataRoot, date)
  mkdirSync(join(filePath, '..'), { recursive: true })

  const existing = existsSync(filePath) ? parseEntry(filePath, date) : null
  const now = new Date().toISOString()
  const frontmatter: DiaryFrontmatter = {
    id: existing?.frontmatter.id ?? date,
    date,
    title: title.trim() || date,
    tags,
    mood: existing?.frontmatter.mood ?? null,
    createdAt: existing?.frontmatter.createdAt ?? now,
    updatedAt: now
  }

  const serialized = matter.stringify(body.replace(/\n$/, '') + '\n', frontmatter)
  writeFileSync(filePath, serialized, 'utf8')
  return parseEntry(filePath, date)
}
