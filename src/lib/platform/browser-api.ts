import {
  caloriesRelativePath,
  diaryRelativePath,
  tagalogResourcesDir
} from '@/lib/paths'
import { BROWSER_MOCK_FLAG } from '@/lib/platform'
import { todayISODate } from '@/lib/utils'
import type { DataChangeKind, EtudesApi, EtudesMeta, EtudesPrefs } from '@/lib/ipc'
import type { DiaryEntry, DiaryListItem, DiaryUpsertInput } from '@/types/diary'
import type { CalorieDayLog, CalorieEntry, CalorieQuickAdd } from '@/types/calories'
import type {
  TagalogProfile,
  TagalogProgressEvent,
  TagalogReading,
  TagalogResource,
  TagalogResourceInput,
  TagalogVocabCard
} from '@/types/tagalog'

const STORAGE_KEY = 'etudes.web.v1'
export const BROWSER_DATA_ROOT = 'browser://etudes-data'

interface BrowserStore {
  prefs: EtudesPrefs
  meta: EtudesMeta | null
  diary: Record<string, DiaryEntry>
  calories: Record<string, CalorieDayLog>
  tagalog: {
    profile: TagalogProfile
    resources: Record<string, TagalogResource>
    cards: TagalogVocabCard[]
    reading: Record<string, TagalogReading>
    progress: TagalogProgressEvent[]
  }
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
    updatedAt: nowIso()
  }
}

function emptyTagalog(): BrowserStore['tagalog'] {
  return {
    profile: defaultProfile(),
    resources: {},
    cards: [],
    reading: {},
    progress: []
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

  const sampleResource: TagalogResource = {
    path: `${tagalogResourcesDir()}/res_sample_open_lessons.md`,
    filename: 'res_sample_open_lessons.md',
    frontmatter: {
      id: 'res_sample_open_lessons',
      title: 'Sample open lesson index',
      url: 'https://example.org/tagalog/',
      license: 'unknown',
      kind: 'course',
      level: 'A1',
      tags: ['beginner', 'annotate'],
      addedAt: today,
      lastCheckedAt: null
    },
    body: 'Browser mock resource — replace with real free materials under the data root.\n'
  }

  return {
    prefs: { dataRoot: BROWSER_DATA_ROOT },
    meta: emptyMeta(),
    diary: { [today]: sample },
    calories: {},
    tagalog: {
      ...emptyTagalog(),
      resources: { [sampleResource.frontmatter.id]: sampleResource }
    }
  }
}

function loadStore(): BrowserStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return seedStore()
    const parsed = JSON.parse(raw) as BrowserStore
    if (!parsed?.prefs || !parsed.diary || !parsed.calories) return seedStore()
    if (!parsed.tagalog) {
      parsed.tagalog = emptyTagalog()
    }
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

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 48) || 'resource'
  )
}

/**
 * In-memory / localStorage EtudesApi for `npm run dev:web`.
 * Enough for diary + shell + tagalog annotate; not a real filesystem.
 */
export function createBrowserEtudesApi(): EtudesApi {
  let store = loadStore()
  const listeners = new Set<(payload: { kind: DataChangeKind }) => void>()

  function persist(): void {
    saveStore(store)
  }

  function emit(kind: DataChangeKind): void {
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
      if (!store.tagalog) store.tagalog = emptyTagalog()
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

    tagalogGetProfile: async () => {
      if (!store.tagalog) store.tagalog = emptyTagalog()
      return { ...store.tagalog.profile }
    },

    tagalogSaveProfile: async (input) => {
      if (!store.tagalog) store.tagalog = emptyTagalog()
      const current = store.tagalog.profile
      store.tagalog.profile = {
        ...current,
        ...input,
        schemaVersion: 1,
        language: 'tl',
        level: { ...current.level, ...(input.level ?? {}) },
        prefs: { ...current.prefs, ...(input.prefs ?? {}) },
        goals: input.goals ?? current.goals,
        focus: input.focus ?? current.focus,
        updatedAt: nowIso()
      }
      persist()
      emit('tagalog')
      return store.tagalog.profile
    },

    tagalogListResources: async () => {
      if (!store.tagalog) store.tagalog = emptyTagalog()
      return Object.values(store.tagalog.resources).sort((a, b) =>
        b.frontmatter.addedAt.localeCompare(a.frontmatter.addedAt)
      )
    },

    tagalogUpsertResource: async (input: TagalogResourceInput) => {
      if (!store.tagalog) store.tagalog = emptyTagalog()
      const id = input.id?.trim() || `res_${slugify(input.title)}`
      const existing = store.tagalog.resources[id]
      const resource: TagalogResource = {
        path: `${tagalogResourcesDir()}/${id}.md`,
        filename: `${id}.md`,
        frontmatter: {
          id,
          title: input.title.trim() || id,
          url: input.url.trim(),
          license: input.license ?? existing?.frontmatter.license ?? 'unknown',
          kind: input.kind ?? existing?.frontmatter.kind ?? 'other',
          level: input.level !== undefined ? input.level : (existing?.frontmatter.level ?? null),
          tags: input.tags ?? existing?.frontmatter.tags ?? [],
          addedAt: existing?.frontmatter.addedAt ?? todayISODate(),
          lastCheckedAt: existing?.frontmatter.lastCheckedAt ?? null
        },
        body: (input.notes ?? existing?.body ?? '') + (input.notes || existing?.body ? '\n' : '')
      }
      store.tagalog.resources[id] = resource
      persist()
      emit('tagalog')
      return resource
    },

    tagalogListCards: async () => {
      if (!store.tagalog) store.tagalog = emptyTagalog()
      return [...store.tagalog.cards]
    },

    tagalogListReading: async () => {
      if (!store.tagalog) store.tagalog = emptyTagalog()
      return Object.values(store.tagalog.reading).sort((a, b) =>
        a.frontmatter.title.localeCompare(b.frontmatter.title)
      )
    },

    tagalogListProgress: async (limit = 50) => {
      if (!store.tagalog) store.tagalog = emptyTagalog()
      return store.tagalog.progress.slice(-limit).reverse()
    },

    tagalogAppendProgress: async (event: TagalogProgressEvent) => {
      if (!store.tagalog) store.tagalog = emptyTagalog()
      store.tagalog.progress.push(event)
      persist()
      emit('tagalog')
      return event
    },

    onDataChanged: (cb) => {
      listeners.add(cb)
      return () => {
        listeners.delete(cb)
      }
    }
  }

  return api
}
