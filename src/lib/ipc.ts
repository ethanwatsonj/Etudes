import type { DiaryEntry, DiaryListItem, DiaryUpsertInput } from '../types/diary'
import type {
  DiarySessionCompleteInput,
  DiarySessionDetail,
  DiarySessionTemplate
} from '../types/diary-sessions'
import type {
  CalorieDayLog,
  CalorieDayTotal,
  CalorieGoals,
  CalorieGoalsInput,
  CalorieQuickAdd,
  CalorieUpdateInput,
  SavedFood,
  WeightEntry
} from '../types/calories'
import type {
  TagalogProfile,
  TagalogProgressEvent,
  TagalogReading,
  TagalogResource,
  TagalogResourceInput,
  TagalogVocabCard
} from '../types/tagalog'
import type {
  MediaBrowseInput,
  MediaBrowseResult,
  MediaEnsureResult,
  MediaFilter,
  MediaListResult,
  MediaOrganizeApplyResult,
  MediaOrganizeSuggestion,
  MediaRootInfo
} from '../types/media'
import type { AiAvailability, AiCompleteInput, AiCompleteResult } from '../types/ai'
import type {
  ConnectionActionResult,
  ConnectionProviderId,
  ConnectionStatus
} from '../types/connections'
import type {
  SecretSlotId,
  SecretStatus,
  SecretsEncryptionInfo
} from '../types/secrets'

export interface EtudesMeta {
  schemaVersion: number
  app: string
  createdAt: string
  lastOpenedAt?: string
}

export interface EtudesPrefs {
  dataRoot: string | null
  /** Optional override for Media browser root; null = default CloudDocs path. */
  icloudRoot?: string | null
}

export type DataChangeKind = 'diary' | 'calories' | 'tagalog' | 'media' | 'meta'

export interface EtudesApi {
  prefsGet: () => Promise<EtudesPrefs>
  prefsSetDataRoot: (path: string) => Promise<EtudesPrefs>
  prefsSetICloudRoot: (path: string | null) => Promise<EtudesPrefs>
  pickDataRoot: () => Promise<string | null>
  pickICloudRoot: () => Promise<string | null>
  getSuggestedDataRoot: () => Promise<string>
  ensureDataRoot: () => Promise<{ ok: true; dataRoot: string; meta: EtudesMeta } | { ok: false; reason: string }>
  openDataRoot: () => Promise<boolean>
  getMeta: () => Promise<EtudesMeta | null>
  diaryList: () => Promise<DiaryListItem[]>
  diaryGet: (date: string) => Promise<DiaryEntry | null>
  diaryUpsert: (input: DiaryUpsertInput) => Promise<DiaryEntry>
  sessionsList: () => Promise<DiarySessionTemplate[]>
  sessionsGet: (id: string) => Promise<DiarySessionDetail | null>
  sessionsComplete: (input: DiarySessionCompleteInput) => Promise<DiaryEntry>
  openExternal: (url: string) => Promise<boolean>
  caloriesGetDay: (date: string) => Promise<CalorieDayLog>
  caloriesAdd: (date: string, entry: CalorieQuickAdd) => Promise<CalorieDayLog>
  caloriesUpdate: (date: string, id: string, input: CalorieUpdateInput) => Promise<CalorieDayLog>
  caloriesDelete: (date: string, id: string) => Promise<CalorieDayLog>
  caloriesListDayTotals: (start: string, end: string) => Promise<CalorieDayTotal[]>
  caloriesGetGoals: () => Promise<CalorieGoals>
  caloriesSaveGoals: (input: CalorieGoalsInput) => Promise<CalorieGoals>
  caloriesListFoods: () => Promise<SavedFood[]>
  caloriesUpsertFood: (input: { name: string; kcal: number; id?: string }) => Promise<SavedFood[]>
  caloriesDeleteFood: (id: string) => Promise<SavedFood[]>
  caloriesListWeights: () => Promise<WeightEntry[]>
  tagalogGetProfile: () => Promise<TagalogProfile>
  tagalogSaveProfile: (input: Partial<TagalogProfile>) => Promise<TagalogProfile>
  tagalogListResources: () => Promise<TagalogResource[]>
  tagalogUpsertResource: (input: TagalogResourceInput) => Promise<TagalogResource>
  tagalogListCards: () => Promise<TagalogVocabCard[]>
  tagalogListReading: () => Promise<TagalogReading[]>
  tagalogListProgress: (limit?: number) => Promise<TagalogProgressEvent[]>
  tagalogAppendProgress: (event: TagalogProgressEvent) => Promise<TagalogProgressEvent>
  /** Folder browse under iCloud Drive (cloud-only aware). */
  mediaBrowse: (input?: MediaBrowseInput) => Promise<MediaBrowseResult>
  mediaRoot: () => Promise<MediaRootInfo>
  /** Download-on-demand for preview/open of a cloud-only file. */
  mediaEnsure: (relativePath: string) => Promise<MediaEnsureResult>
  /** Legacy flat list under `{dataRoot}/media/` (organize). */
  mediaList: (filter?: MediaFilter) => Promise<MediaListResult>
  mediaReveal: (relativePath: string) => Promise<boolean>
  /** Propose rename/move under iCloud Drive — never writes until mediaOrganizeApply; never deletes */
  mediaOrganizeSuggest: (relativePath: string) => Promise<MediaOrganizeSuggestion | null>
  mediaOrganizeApply: (suggestion: MediaOrganizeSuggestion) => Promise<MediaOrganizeApplyResult>
  mediaOrganizeDismiss: () => Promise<boolean>
  /** Secrets — status/set/delete only; never returns raw key values to renderer */
  secretsEncryption: () => Promise<SecretsEncryptionInfo>
  secretsList: () => Promise<SecretStatus[]>
  secretsSet: (
    id: SecretSlotId,
    value: string
  ) => Promise<{ ok: true } | { ok: false; reason: string }>
  secretsDelete: (id: SecretSlotId) => Promise<{ ok: true } | { ok: false; reason: string }>
  /** Connections — status/connect/disconnect; never returns OAuth tokens to renderer */
  connectionsList: () => Promise<ConnectionStatus[]>
  connectionsConnect: (id: ConnectionProviderId) => Promise<ConnectionActionResult>
  connectionsDisconnect: (id: ConnectionProviderId) => Promise<ConnectionActionResult>
  /** AI provider hooks — stub until a real adapter is wired */
  aiStatus: () => Promise<AiAvailability>
  aiComplete: (input: AiCompleteInput) => Promise<AiCompleteResult | null>
  onDataChanged: (cb: (payload: { kind: DataChangeKind }) => void) => () => void
}

export const IPC = {
  prefsGet: 'prefs:get',
  prefsSetDataRoot: 'prefs:set-data-root',
  prefsSetICloudRoot: 'prefs:set-icloud-root',
  pickDataRoot: 'prefs:pick-data-root',
  pickICloudRoot: 'prefs:pick-icloud-root',
  getSuggestedDataRoot: 'prefs:get-suggested-data-root',
  ensureDataRoot: 'prefs:ensure-data-root',
  openDataRoot: 'prefs:open-data-root',
  getMeta: 'prefs:get-meta',
  diaryList: 'diary:list',
  diaryGet: 'diary:get',
  diaryUpsert: 'diary:upsert',
  sessionsList: 'sessions:list',
  sessionsGet: 'sessions:get',
  sessionsComplete: 'sessions:complete',
  openExternal: 'shell:open-external',
  caloriesGetDay: 'calories:get-day',
  caloriesAdd: 'calories:add',
  caloriesUpdate: 'calories:update',
  caloriesDelete: 'calories:delete',
  caloriesListDayTotals: 'calories:list-day-totals',
  caloriesGetGoals: 'calories:get-goals',
  caloriesSaveGoals: 'calories:save-goals',
  caloriesListFoods: 'calories:list-foods',
  caloriesUpsertFood: 'calories:upsert-food',
  caloriesDeleteFood: 'calories:delete-food',
  caloriesListWeights: 'calories:list-weights',
  tagalogGetProfile: 'tagalog:get-profile',
  tagalogSaveProfile: 'tagalog:save-profile',
  tagalogListResources: 'tagalog:list-resources',
  tagalogUpsertResource: 'tagalog:upsert-resource',
  tagalogListCards: 'tagalog:list-cards',
  tagalogListReading: 'tagalog:list-reading',
  tagalogListProgress: 'tagalog:list-progress',
  tagalogAppendProgress: 'tagalog:append-progress',
  mediaBrowse: 'media:browse',
  mediaRoot: 'media:root',
  mediaEnsure: 'media:ensure',
  mediaList: 'media:list',
  mediaReveal: 'media:reveal',
  mediaOrganizeSuggest: 'media:organize-suggest',
  mediaOrganizeApply: 'media:organize-apply',
  mediaOrganizeDismiss: 'media:organize-dismiss',
  secretsEncryption: 'secrets:encryption',
  secretsList: 'secrets:list',
  secretsSet: 'secrets:set',
  secretsDelete: 'secrets:delete',
  connectionsList: 'connections:list',
  connectionsConnect: 'connections:connect',
  connectionsDisconnect: 'connections:disconnect',
  aiStatus: 'ai:status',
  aiComplete: 'ai:complete',
  dataChanged: 'data:changed'
} as const
