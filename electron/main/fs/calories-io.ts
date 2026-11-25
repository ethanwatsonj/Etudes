import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { randomUUID } from 'crypto'
import type {
  CalorieDayLog,
  CalorieDayTotal,
  CalorieEntry,
  CalorieGoals,
  CalorieGoalsInput,
  CalorieQuickAdd,
  CalorieUpdateInput,
  SavedFood,
  WeightEntry
} from '../../../src/types/calories'
import {
  caloriesFoodsRelativePath,
  caloriesGoalsRelativePath,
  caloriesRelativePath,
  caloriesWeightsRelativePath
} from '../../../src/lib/paths'
import { requireDataRoot } from './data-root'

const DEFAULT_MAINTENANCE = 2400
const DEFAULT_LOSS_RATE = 1.0

function absoluteCaloriesPath(dataRoot: string, date: string): string {
  return join(dataRoot, caloriesRelativePath(date))
}

function foodsPath(dataRoot: string): string {
  return join(dataRoot, caloriesFoodsRelativePath())
}

function goalsPath(dataRoot: string): string {
  return join(dataRoot, caloriesGoalsRelativePath())
}

function weightsPath(dataRoot: string): string {
  return join(dataRoot, caloriesWeightsRelativePath())
}

function ensureCaloriesDirs(dataRoot: string): void {
  mkdirSync(join(dataRoot, 'calories', 'logs'), { recursive: true })
}

function parseJsonlEntries(raw: string): CalorieEntry[] {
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

function computeDailyGoal(maintenance: number, weeklyLossRate: number): number {
  return Math.max(maintenance - Math.round(weeklyLossRate * 500), 1000)
}

function defaultGoals(now = new Date().toISOString()): CalorieGoals {
  return {
    schemaVersion: 1,
    maintenanceCalories: DEFAULT_MAINTENANCE,
    weeklyLossRate: DEFAULT_LOSS_RATE,
    dailyGoal: computeDailyGoal(DEFAULT_MAINTENANCE, DEFAULT_LOSS_RATE),
    currentWeight: 0,
    goalWeight: 0,
    updatedAt: now
  }
}

function stampOnDate(date: string, at?: string): string {
  if (at) return at
  const now = new Date()
  const [y, m, d] = date.split('-').map(Number)
  if (!y || !m || !d) return now.toISOString()
  const stamped = new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds())
  return stamped.toISOString()
}

export function getCalorieDay(date: string): CalorieDayLog {
  const dataRoot = requireDataRoot()
  const filePath = absoluteCaloriesPath(dataRoot, date)
  if (!existsSync(filePath)) {
    return dayLog(date, filePath, [])
  }
  const entries = parseJsonlEntries(readFileSync(filePath, 'utf8'))
  return dayLog(date, filePath, entries)
}

export function addCalorieEntry(date: string, input: CalorieQuickAdd): CalorieDayLog {
  const dataRoot = requireDataRoot()
  ensureCaloriesDirs(dataRoot)
  const filePath = absoluteCaloriesPath(dataRoot, date)
  mkdirSync(join(filePath, '..'), { recursive: true })

  const current = getCalorieDay(date)
  const entry: CalorieEntry = {
    id: `c_${randomUUID().slice(0, 8)}`,
    at: stampOnDate(date, input.at),
    name: input.name.trim(),
    kcal: Math.max(0, Math.round(input.kcal)),
    meal: input.meal ?? null,
    note: input.note ?? null
  }
  const entries = [...current.entries, entry]
  writeFileSync(filePath, serializeJsonl(entries), 'utf8')
  return dayLog(date, filePath, entries)
}

export function updateCalorieEntry(
  date: string,
  id: string,
  input: CalorieUpdateInput
): CalorieDayLog {
  const dataRoot = requireDataRoot()
  const filePath = absoluteCaloriesPath(dataRoot, date)
  const current = getCalorieDay(date)
  const entries = current.entries.map((entry) => {
    if (entry.id !== id) return entry
    return {
      ...entry,
      name: input.name !== undefined ? input.name.trim() : entry.name,
      kcal: input.kcal !== undefined ? Math.max(0, Math.round(input.kcal)) : entry.kcal,
      meal: input.meal !== undefined ? input.meal : entry.meal,
      note: input.note !== undefined ? input.note : entry.note,
      at: input.at !== undefined ? input.at : entry.at
    }
  })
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

/** Totals for ISO dates from start..end inclusive (YYYY-MM-DD). */
export function listCalorieDayTotals(start: string, end: string): CalorieDayTotal[] {
  requireDataRoot()
  const startMs = Date.parse(`${start}T00:00:00`)
  const endMs = Date.parse(`${end}T00:00:00`)
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs > endMs) return []

  const out: CalorieDayTotal[] = []
  const cursor = new Date(startMs)
  const last = new Date(endMs)
  while (cursor <= last) {
    const y = cursor.getFullYear()
    const m = String(cursor.getMonth() + 1).padStart(2, '0')
    const d = String(cursor.getDate()).padStart(2, '0')
    const date = `${y}-${m}-${d}`
    const day = getCalorieDay(date)
    out.push({ date, totalKcal: day.totalKcal, entryCount: day.entries.length })
    cursor.setDate(cursor.getDate() + 1)
  }

  return out
}

export function listSavedFoods(): SavedFood[] {
  const dataRoot = requireDataRoot()
  const path = foodsPath(dataRoot)
  if (!existsSync(path)) return []
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8')) as SavedFood[]
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((f) => f && typeof f.name === 'string' && typeof f.kcal === 'number')
      .map((f) => ({
        id: f.id || `sf_${randomUUID().slice(0, 8)}`,
        name: f.name,
        kcal: Math.max(0, Math.round(f.kcal))
      }))
      .sort((a, b) => a.name.localeCompare(b.name))
  } catch {
    return []
  }
}

function writeSavedFoods(dataRoot: string, foods: SavedFood[]): SavedFood[] {
  ensureCaloriesDirs(dataRoot)
  const sorted = [...foods].sort((a, b) => a.name.localeCompare(b.name))
  writeFileSync(foodsPath(dataRoot), JSON.stringify(sorted, null, 2) + '\n', 'utf8')
  return sorted
}

export function upsertSavedFood(input: { name: string; kcal: number; id?: string }): SavedFood[] {
  const dataRoot = requireDataRoot()
  const foods = listSavedFoods()
  const name = input.name.trim()
  const kcal = Math.max(0, Math.round(input.kcal))
  if (!name || kcal <= 0) return foods

  const existingIdx = foods.findIndex(
    (f) =>
      (input.id && f.id === input.id) || f.name.toLowerCase() === name.toLowerCase()
  )
  if (existingIdx >= 0) {
    foods[existingIdx] = { ...foods[existingIdx], name, kcal }
  } else {
    foods.push({ id: input.id ?? `sf_${randomUUID().slice(0, 8)}`, name, kcal })
  }
  return writeSavedFoods(dataRoot, foods)
}

export function deleteSavedFood(id: string): SavedFood[] {
  const dataRoot = requireDataRoot()
  const foods = listSavedFoods().filter((f) => f.id !== id)
  return writeSavedFoods(dataRoot, foods)
}

export function getCalorieGoals(): CalorieGoals {
  const dataRoot = requireDataRoot()
  const path = goalsPath(dataRoot)
  if (!existsSync(path)) return defaultGoals()
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8')) as Partial<CalorieGoals>
    const maintenance =
      typeof parsed.maintenanceCalories === 'number' && parsed.maintenanceCalories > 0
        ? Math.round(parsed.maintenanceCalories)
        : DEFAULT_MAINTENANCE
    const weeklyLossRate =
      typeof parsed.weeklyLossRate === 'number' ? parsed.weeklyLossRate : DEFAULT_LOSS_RATE
    const dailyGoal =
      typeof parsed.dailyGoal === 'number' && parsed.dailyGoal > 0
        ? Math.round(parsed.dailyGoal)
        : computeDailyGoal(maintenance, weeklyLossRate)
    return {
      schemaVersion: 1,
      maintenanceCalories: maintenance,
      weeklyLossRate,
      dailyGoal,
      currentWeight: typeof parsed.currentWeight === 'number' ? parsed.currentWeight : 0,
      goalWeight: typeof parsed.goalWeight === 'number' ? parsed.goalWeight : 0,
      updatedAt: parsed.updatedAt ?? new Date().toISOString()
    }
  } catch {
    return defaultGoals()
  }
}

export function saveCalorieGoals(input: CalorieGoalsInput): CalorieGoals {
  const dataRoot = requireDataRoot()
  ensureCaloriesDirs(dataRoot)
  const current = getCalorieGoals()
  const maintenance =
    input.maintenanceCalories !== undefined && input.maintenanceCalories > 0
      ? Math.round(input.maintenanceCalories)
      : current.maintenanceCalories
  const weeklyLossRate =
    input.weeklyLossRate !== undefined ? input.weeklyLossRate : current.weeklyLossRate
  const dailyGoal =
    input.dailyGoal !== undefined && input.dailyGoal > 0
      ? Math.round(input.dailyGoal)
      : computeDailyGoal(maintenance, weeklyLossRate)
  const next: CalorieGoals = {
    schemaVersion: 1,
    maintenanceCalories: maintenance,
    weeklyLossRate,
    dailyGoal,
    currentWeight:
      input.currentWeight !== undefined && input.currentWeight > 0
        ? input.currentWeight
        : current.currentWeight,
    goalWeight:
      input.goalWeight !== undefined && input.goalWeight > 0
        ? input.goalWeight
        : current.goalWeight,
    updatedAt: new Date().toISOString()
  }
  writeFileSync(goalsPath(dataRoot), JSON.stringify(next, null, 2) + '\n', 'utf8')

  if (input.currentWeight !== undefined && input.currentWeight > 0) {
    upsertWeightForToday(input.currentWeight)
  }

  return next
}

function parseWeights(raw: string): WeightEntry[] {
  const out: WeightEntry[] = []
  for (const line of raw.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    try {
      const obj = JSON.parse(trimmed) as WeightEntry
      if (!obj.id || typeof obj.weight !== 'number' || !obj.date) continue
      out.push({
        id: obj.id,
        date: obj.date,
        weight: obj.weight,
        at: obj.at ?? new Date().toISOString()
      })
    } catch {
      // skip
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.at.localeCompare(b.at))
}

export function listWeightEntries(): WeightEntry[] {
  const dataRoot = requireDataRoot()
  const path = weightsPath(dataRoot)
  if (!existsSync(path)) return []
  return parseWeights(readFileSync(path, 'utf8'))
}

function upsertWeightForToday(weight: number): WeightEntry[] {
  const dataRoot = requireDataRoot()
  ensureCaloriesDirs(dataRoot)
  const path = weightsPath(dataRoot)
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date())
  const existing = listWeightEntries()
  const idx = existing.findIndex((w) => w.date === today)
  if (idx >= 0) {
    existing[idx] = { ...existing[idx], weight, at: new Date().toISOString() }
  } else {
    existing.push({
      id: `w_${randomUUID().slice(0, 8)}`,
      date: today,
      weight,
      at: new Date().toISOString()
    })
  }
  writeFileSync(
    path,
    existing.map((w) => JSON.stringify(w)).join('\n') + '\n',
    'utf8'
  )
  return existing
}
