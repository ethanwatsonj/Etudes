import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type DataChangeKind, type EtudesApi } from '../../src/lib/ipc'
import type { AiCompleteInput } from '../../src/types/ai'
import type { DiaryUpsertInput } from '../../src/types/diary'
import type { DiarySessionCompleteInput } from '../../src/types/diary-sessions'
import type {
  CalorieGoalsInput,
  CalorieQuickAdd,
  CalorieUpdateInput
} from '../../src/types/calories'
import type { ConnectionProviderId } from '../../src/types/connections'
import type { SecretSlotId } from '../../src/types/secrets'
import type { TagalogProfile, TagalogProgressEvent, TagalogResourceInput } from '../../src/types/tagalog'
import type {
  MediaBrowseInput,
  MediaFilter,
  MediaOrganizeSuggestion
} from '../../src/types/media'

const api: EtudesApi = {
  prefsGet: () => ipcRenderer.invoke(IPC.prefsGet),
  prefsSetDataRoot: (path: string) => ipcRenderer.invoke(IPC.prefsSetDataRoot, path),
  prefsSetICloudRoot: (path: string | null) => ipcRenderer.invoke(IPC.prefsSetICloudRoot, path),
  pickDataRoot: () => ipcRenderer.invoke(IPC.pickDataRoot),
  pickICloudRoot: () => ipcRenderer.invoke(IPC.pickICloudRoot),
  getSuggestedDataRoot: () => ipcRenderer.invoke(IPC.getSuggestedDataRoot),
  ensureDataRoot: () => ipcRenderer.invoke(IPC.ensureDataRoot),
  openDataRoot: () => ipcRenderer.invoke(IPC.openDataRoot),
  getMeta: () => ipcRenderer.invoke(IPC.getMeta),
  diaryList: () => ipcRenderer.invoke(IPC.diaryList),
  diaryGet: (date: string) => ipcRenderer.invoke(IPC.diaryGet, date),
  diaryUpsert: (input: DiaryUpsertInput) => ipcRenderer.invoke(IPC.diaryUpsert, input),
  sessionsList: () => ipcRenderer.invoke(IPC.sessionsList),
  sessionsGet: (id: string) => ipcRenderer.invoke(IPC.sessionsGet, id),
  sessionsComplete: (input: DiarySessionCompleteInput) =>
    ipcRenderer.invoke(IPC.sessionsComplete, input),
  openExternal: (url: string) => ipcRenderer.invoke(IPC.openExternal, url),
  caloriesGetDay: (date: string) => ipcRenderer.invoke(IPC.caloriesGetDay, date),
  caloriesAdd: (date: string, entry: CalorieQuickAdd) =>
    ipcRenderer.invoke(IPC.caloriesAdd, date, entry),
  caloriesUpdate: (date: string, id: string, input: CalorieUpdateInput) =>
    ipcRenderer.invoke(IPC.caloriesUpdate, date, id, input),
  caloriesDelete: (date: string, id: string) => ipcRenderer.invoke(IPC.caloriesDelete, date, id),
  caloriesListDayTotals: (start: string, end: string) =>
    ipcRenderer.invoke(IPC.caloriesListDayTotals, start, end),
  caloriesGetGoals: () => ipcRenderer.invoke(IPC.caloriesGetGoals),
  caloriesSaveGoals: (input: CalorieGoalsInput) =>
    ipcRenderer.invoke(IPC.caloriesSaveGoals, input),
  caloriesListFoods: () => ipcRenderer.invoke(IPC.caloriesListFoods),
  caloriesUpsertFood: (input: { name: string; kcal: number; id?: string }) =>
    ipcRenderer.invoke(IPC.caloriesUpsertFood, input),
  caloriesDeleteFood: (id: string) => ipcRenderer.invoke(IPC.caloriesDeleteFood, id),
  caloriesListWeights: () => ipcRenderer.invoke(IPC.caloriesListWeights),
  tagalogGetProfile: () => ipcRenderer.invoke(IPC.tagalogGetProfile),
  tagalogSaveProfile: (input: Partial<TagalogProfile>) =>
    ipcRenderer.invoke(IPC.tagalogSaveProfile, input),
  tagalogListResources: () => ipcRenderer.invoke(IPC.tagalogListResources),
  tagalogUpsertResource: (input: TagalogResourceInput) =>
    ipcRenderer.invoke(IPC.tagalogUpsertResource, input),
  tagalogListCards: () => ipcRenderer.invoke(IPC.tagalogListCards),
  tagalogListReading: () => ipcRenderer.invoke(IPC.tagalogListReading),
  tagalogListProgress: (limit?: number) => ipcRenderer.invoke(IPC.tagalogListProgress, limit),
  tagalogAppendProgress: (event: TagalogProgressEvent) =>
    ipcRenderer.invoke(IPC.tagalogAppendProgress, event),
  mediaBrowse: (input?: MediaBrowseInput) => ipcRenderer.invoke(IPC.mediaBrowse, input),
  mediaRoot: () => ipcRenderer.invoke(IPC.mediaRoot),
  mediaEnsure: (relativePath: string) => ipcRenderer.invoke(IPC.mediaEnsure, relativePath),
  mediaList: (filter?: MediaFilter) => ipcRenderer.invoke(IPC.mediaList, filter),
  mediaReveal: (relativePath: string) => ipcRenderer.invoke(IPC.mediaReveal, relativePath),
  mediaOrganizeSuggest: (relativePath: string) =>
    ipcRenderer.invoke(IPC.mediaOrganizeSuggest, relativePath),
  mediaOrganizeApply: (suggestion: MediaOrganizeSuggestion) =>
    ipcRenderer.invoke(IPC.mediaOrganizeApply, suggestion),
  mediaOrganizeDismiss: () => ipcRenderer.invoke(IPC.mediaOrganizeDismiss),
  secretsEncryption: () => ipcRenderer.invoke(IPC.secretsEncryption),
  secretsList: () => ipcRenderer.invoke(IPC.secretsList),
  secretsSet: (id: SecretSlotId, value: string) => ipcRenderer.invoke(IPC.secretsSet, id, value),
  secretsDelete: (id: SecretSlotId) => ipcRenderer.invoke(IPC.secretsDelete, id),
  connectionsList: () => ipcRenderer.invoke(IPC.connectionsList),
  connectionsConnect: (id: ConnectionProviderId) =>
    ipcRenderer.invoke(IPC.connectionsConnect, id),
  connectionsDisconnect: (id: ConnectionProviderId) =>
    ipcRenderer.invoke(IPC.connectionsDisconnect, id),
  aiStatus: () => ipcRenderer.invoke(IPC.aiStatus),
  aiComplete: (input: AiCompleteInput) => ipcRenderer.invoke(IPC.aiComplete, input),
  onDataChanged: (cb) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: { kind: DataChangeKind }) =>
      cb(payload)
    ipcRenderer.on(IPC.dataChanged, listener)
    return () => ipcRenderer.removeListener(IPC.dataChanged, listener)
  }
}

contextBridge.exposeInMainWorld('etudes', api)
