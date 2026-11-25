import type { DiaryEntry, DiaryListItem } from '../types/diary'
import type { CalorieDayLog, CalorieQuickAdd } from '../types/calories'

export interface EtudesMeta {
  schemaVersion: number
  app: string
  createdAt: string
  lastOpenedAt?: string
}

export interface EtudesPrefs {
  dataRoot: string | null
}

export interface EtudesApi {
  prefsGet: () => Promise<EtudesPrefs>
  prefsSetDataRoot: (path: string) => Promise<EtudesPrefs>
  pickDataRoot: () => Promise<string | null>
  getSuggestedDataRoot: () => Promise<string>
  ensureDataRoot: () => Promise<{ ok: true; dataRoot: string; meta: EtudesMeta } | { ok: false; reason: string }>
  openDataRoot: () => Promise<boolean>
  getMeta: () => Promise<EtudesMeta | null>
  diaryList: () => Promise<DiaryListItem[]>
  diaryGet: (date: string) => Promise<DiaryEntry | null>
  diaryUpsert: (date: string, title: string, body: string, tags?: string[]) => Promise<DiaryEntry>
  caloriesGetDay: (date: string) => Promise<CalorieDayLog>
  caloriesAdd: (date: string, entry: CalorieQuickAdd) => Promise<CalorieDayLog>
  caloriesDelete: (date: string, id: string) => Promise<CalorieDayLog>
  onDataChanged: (cb: (payload: { kind: 'diary' | 'calories' | 'meta' }) => void) => () => void
}

export const IPC = {
  prefsGet: 'prefs:get',
  prefsSetDataRoot: 'prefs:set-data-root',
  pickDataRoot: 'prefs:pick-data-root',
  getSuggestedDataRoot: 'prefs:get-suggested-data-root',
  ensureDataRoot: 'prefs:ensure-data-root',
  openDataRoot: 'prefs:open-data-root',
  getMeta: 'prefs:get-meta',
  diaryList: 'diary:list',
  diaryGet: 'diary:get',
  diaryUpsert: 'diary:upsert',
  caloriesGetDay: 'calories:get-day',
  caloriesAdd: 'calories:add',
  caloriesDelete: 'calories:delete',
  dataChanged: 'data:changed'
} as const
