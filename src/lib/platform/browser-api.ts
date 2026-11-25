import { caloriesRelativePath, diaryRelativePath } from '@/lib/paths'
import { BROWSER_MOCK_FLAG } from '@/lib/platform'
import { todayISODate } from '@/lib/utils'
import type { EtudesApi, EtudesMeta, EtudesPrefs } from '@/lib/ipc'
import type { DiaryEntry, DiaryListItem, DiaryUpsertInput } from '@/types/diary'
import type { CalorieDayLog, CalorieEntry, CalorieQuickAdd } from '@/types/calories'

const STORAGE_KEY = 'etudes.web.v1'
export const BROWSER_DATA_ROOT = 'browser://etudes-data'

type DataKind = 'diary' | 'calories' | 'meta'

interface BrowserStore {
  prefs: EtudesPrefs
  meta: EtudesMeta | null
  diary: Record<string, DiaryEntry>
  calories: Record<string, CalorieDayLog>
}

function nowIso(): string {
  return new Date().toISOString()
}

function emptyMeta(): EtudesMeta {
  return {
    schemaVersion: 1,
    app: 'etudes',
    createdAt: nowIso(),
    lastOpenedAt: nowIso()
  }
}

function seedStore(): BrowserStore {
  const today = todayISODate()
  const createdAt = nowIso()
  const sample: DiaryEntry = {
    path: diaryRelativePath(today),
    date: today,
    body: 'Browser annotate shell — edits stay in memory / localStorage until you clear site data.',
    frontmatter: {
      id: `d_${today}`,
      date: today,
      title: 'Today (web preview)',
      tags: ['annotate'],
      mood: null,
      accomplishments: [
        { id: 'a_sample', text: 'Sketch UI in the browser annotate shell' }
      ],
      createdAt,
      updatedAt: createdAt
    }
  }

  return {
    prefs: { dataRoot: BROWSER_DATA_ROOT },
    meta: emptyMeta(),
    diary: { [today]: sample },
    calories: {}
  }
}

function loadStore(): BrowserStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return seedStore()
    const parsed = JSON.parse(raw) as BrowserStore
    if (!parsed?.prefs || !parsed.diary || !parsed.calories) return seedStore()
    return parsed
  } catch {
    return seedStore()
  }
}

function saveStore(store: BrowserStore): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
}

function emptyCalorieDay(date: string): CalorieDayLog {
  return {
    date,
    path: caloriesRelativePath(date),
    entries: [],
    totalKcal: 0
  }
}

function toListItem(entry: DiaryEntry): DiaryListItem {
  return {
    date: entry.date,
    title: entry.frontmatter.title,
    path: entry.path,
    tags: entry.frontmatter.tags,
    accomplishmentCount: entry.frontmatter.accomplishments.length
  }
}

/**
 * In-memory / localStorage EtudesApi for `npm run dev:web`.
 * Enough for diary + shell annotate; not a real filesystem.
 */
export function createBrowserEtudesApi(): EtudesApi {
  let store = loadStore()
  const listeners = new Set<(payload: { kind: DataKind }) => void>()

  function persist(): void {
    saveStore(store)
  }

  function emit(kind: DataKind): void {
    listeners.forEach((cb) => cb({ kind }))
  }

  function touchMeta(): EtudesMeta {
    const base = store.meta ?? emptyMeta()
    store.meta = { ...base, lastOpenedAt: nowIso() }
    return store.meta
  }

  const api: EtudesApi & { [BROWSER_MOCK_FLAG]: true } = {
    [BROWSER_MOCK_FLAG]: true,

    prefsGet: async () => ({ ...store.prefs }),

    prefsSetDataRoot: async (path: string) => {
      store.prefs = { dataRoot: path }
      touchMeta()
      persist()
      emit('meta')
      return { ...store.prefs }
    },

    pickDataRoot: async () => BROWSER_DATA_ROOT,

    getSuggestedDataRoot: async () => BROWSER_DATA_ROOT,

    ensureDataRoot: async () => {
      if (!store.prefs.dataRoot) {
        store.prefs = { dataRoot: BROWSER_DATA_ROOT }
      }
      const meta = touchMeta()
      persist()
      return { ok: true as const, dataRoot: store.prefs.dataRoot!, meta }
    },

    openDataRoot: async () => {
      console.info('[etudes:web] openDataRoot is a no-op in the browser annotate shell')
      return false
    },

    getMeta: async () => store.meta,

    diaryList: async () =>
      Object.values(store.diary)
        .map(toListItem)
        .sort((a, b) => b.date.localeCompare(a.date)),

    diaryGet: async (date: string) => store.diary[date] ?? null,

    diaryUpsert: async (input: DiaryUpsertInput) => {
      const existing = store.diary[input.date]
      const createdAt = existing?.frontmatter.createdAt ?? nowIso()
      const updatedAt = nowIso()
      const entry: DiaryEntry = {
        path: diaryRelativePath(input.date),
        date: input.date,
        body: input.body,
        frontmatter: {
          id: existing?.frontmatter.id ?? `d_${input.date}`,
          date: input.date,
          title: input.title,
          tags: input.tags ?? existing?.frontmatter.tags ?? [],
          mood: existing?.frontmatter.mood ?? null,
          accomplishments: input.accomplishments ?? [],
          createdAt,
          updatedAt
        }
      }
      store.diary[input.date] = entry
      persist()
      emit('diary')
      return entry
    },

    caloriesGetDay: async (date: string) => store.calories[date] ?? emptyCalorieDay(date),

    caloriesAdd: async (date: string, entry: CalorieQuickAdd) => {
      const day = store.calories[date] ?? emptyCalorieDay(date)
      const next: CalorieEntry = {
        id: `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        at: nowIso(),
        name: entry.name,
        kcal: entry.kcal,
        meal: entry.meal ?? null,
        note: entry.note ?? null
      }
      const entries = [...day.entries, next]
      const updated: CalorieDayLog = {
        ...day,
        entries,
        totalKcal: entries.reduce((sum: number, item: CalorieEntry) => sum + item.kcal, 0)
      }
      store.calories[date] = updated
      persist()
      emit('calories')
      return updated
    },

    caloriesDelete: async (date: string, id: string) => {
      const day = store.calories[date] ?? emptyCalorieDay(date)
      const entries = day.entries.filter((item: CalorieEntry) => item.id !== id)
      const updated: CalorieDayLog = {
        ...day,
        entries,
        totalKcal: entries.reduce((sum: number, item: CalorieEntry) => sum + item.kcal, 0)
      }
      store.calories[date] = updated
      persist()
      emit('calories')
      return updated
    },

    onDataChanged: (cb: (payload: { kind: DataKind }) => void) => {
      listeners.add(cb)
      return () => {
        listeners.delete(cb)
      }
    }
  }

  return api
}
