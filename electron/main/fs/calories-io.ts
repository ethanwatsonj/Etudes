import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { randomUUID } from 'crypto'
import type { CalorieDayLog, CalorieEntry, CalorieQuickAdd } from '../../../src/types/calories'
import { caloriesRelativePath } from '../../../src/lib/paths'
import { requireDataRoot } from './data-root'

function absoluteCaloriesPath(dataRoot: string, date: string): string {
  return join(dataRoot, caloriesRelativePath(date))
}

function parseJsonl(raw: string): CalorieEntry[] {
  const entries: CalorieEntry[] = []
  for (const line of raw.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    try {
      const obj = JSON.parse(trimmed) as CalorieEntry
      if (!obj.id || !obj.name || typeof obj.kcal !== 'number') continue
      entries.push({
        id: obj.id,
        at: obj.at ?? new Date().toISOString(),
        name: obj.name,
        kcal: obj.kcal,
        meal: obj.meal ?? null,
        note: obj.note ?? null
      })
    } catch {
      // skip corrupt lines
    }
  }
  return entries
}

function serializeJsonl(entries: CalorieEntry[]): string {
  if (entries.length === 0) return ''
  return entries.map((e) => JSON.stringify(e)).join('\n') + '\n'
}

function dayLog(date: string, path: string, entries: CalorieEntry[]): CalorieDayLog {
  return {
    date,
    path,
    entries,
    totalKcal: entries.reduce((sum, e) => sum + e.kcal, 0)
  }
}

export function getCalorieDay(date: string): CalorieDayLog {
  const dataRoot = requireDataRoot()
  const filePath = absoluteCaloriesPath(dataRoot, date)
  if (!existsSync(filePath)) {
    return dayLog(date, filePath, [])
  }
  const entries = parseJsonl(readFileSync(filePath, 'utf8'))
  return dayLog(date, filePath, entries)
}

export function addCalorieEntry(date: string, input: CalorieQuickAdd): CalorieDayLog {
  const dataRoot = requireDataRoot()
  const filePath = absoluteCaloriesPath(dataRoot, date)
  mkdirSync(join(filePath, '..'), { recursive: true })

  const current = getCalorieDay(date)
  const entry: CalorieEntry = {
    id: `c_${randomUUID().slice(0, 8)}`,
    at: new Date().toISOString(),
    name: input.name.trim(),
    kcal: Math.max(0, Math.round(input.kcal)),
    meal: input.meal ?? null,
    note: input.note ?? null
  }
  const entries = [...current.entries, entry]
  writeFileSync(filePath, serializeJsonl(entries), 'utf8')
  return dayLog(date, filePath, entries)
}

export function deleteCalorieEntry(date: string, id: string): CalorieDayLog {
  const dataRoot = requireDataRoot()
  const filePath = absoluteCaloriesPath(dataRoot, date)
  const current = getCalorieDay(date)
  const entries = current.entries.filter((e) => e.id !== id)
  if (entries.length === 0) {
    writeFileSync(filePath, '', 'utf8')
  } else {
    writeFileSync(filePath, serializeJsonl(entries), 'utf8')
  }
  return dayLog(date, filePath, entries)
}
