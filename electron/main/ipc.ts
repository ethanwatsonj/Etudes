import { ipcMain, shell } from 'electron'
import { IPC } from '../../src/lib/ipc'
import type { AiCompleteInput } from '../../src/types/ai'
import type {
  CalorieGoalsInput,
  CalorieQuickAdd,
  CalorieUpdateInput
} from '../../src/types/calories'
import type { DiarySessionCompleteInput } from '../../src/types/diary-sessions'
import type {
  MediaBrowseInput,
  MediaFilter,
  MediaOrganizeSuggestion
} from '../../src/types/media'
import type { ConnectionProviderId } from '../../src/types/connections'
import type { SecretSlotId } from '../../src/types/secrets'
import type { TagalogProfile, TagalogProgressEvent, TagalogResourceInput } from '../../src/types/tagalog'
import { completeAi, getAiAvailability } from './ai/provider'
import {
  ensureSchema,
  getSuggestedDataRoot,
  openDataRootInFinder,
  pickDataRoot,
  pickICloudRoot,
  readMeta,
  readPrefs,
  requireDataRoot,
  setDataRoot,
  setICloudRoot
} from './fs/data-root'
import { getDiaryEntry, listDiaryEntries, upsertDiaryEntry } from './fs/diary-io'
import {
  completeDiarySession,
  getDiarySession,
  listDiarySessions
} from './fs/diary-sessions-io'
import {
  addCalorieEntry,
  deleteCalorieEntry,
  deleteSavedFood,
  getCalorieDay,
  getCalorieGoals,
  listCalorieDayTotals,
  listSavedFoods,
  listWeightEntries,
  saveCalorieGoals,
  updateCalorieEntry,
  upsertSavedFood
} from './fs/calories-io'
import {
  browseMedia,
  ensureMediaLocal,
  getMediaRootInfo,
  listMedia,
  resolveICloudAbsolute,
  resolveMediaAbsolute
} from './fs/media-io'
import { applyOrganize, suggestOrganize } from './fs/media-organize'
import {
  connectProvider,
  disconnectProvider,
  listConnectionStatuses
} from './connections/store'
import {
  deleteSecret,
  getEncryptionInfo,
  listSecretStatuses,
  setSecret
} from './secrets/store'
import {
  appendTagalogProgress,
  getTagalogProfile,
  listTagalogCards,
  listTagalogProgress,
  listTagalogReading,
  listTagalogResources,
  saveTagalogProfile,
  upsertTagalogResource
} from './fs/tagalog-io'
import { startWatching, stopWatching } from './fs/watcher'

export function registerIpc(): void {
  ipcMain.handle(IPC.prefsGet, () => readPrefs())

  ipcMain.handle(IPC.prefsSetDataRoot, (_e, path: string) => {
    const prefs = setDataRoot(path)
    const meta = ensureSchema(path)
    startWatching(path)
    return { ...prefs, meta }
  })

  ipcMain.handle(IPC.prefsSetICloudRoot, (_e, path: string | null) => setICloudRoot(path))

  ipcMain.handle(IPC.pickDataRoot, async () => pickDataRoot())
  ipcMain.handle(IPC.pickICloudRoot, async () => pickICloudRoot())
  ipcMain.handle(IPC.getSuggestedDataRoot, () => getSuggestedDataRoot())

  ipcMain.handle(IPC.ensureDataRoot, () => {
    try {
      const dataRoot = requireDataRoot()
      const meta = ensureSchema(dataRoot)
      startWatching(dataRoot)
      return { ok: true as const, dataRoot, meta }
    } catch (err) {
      stopWatching()
      return {
        ok: false as const,
        reason: err instanceof Error ? err.message : 'Data root not ready'
      }
    }
  })

  ipcMain.handle(IPC.openDataRoot, () => openDataRootInFinder())

  ipcMain.handle(IPC.getMeta, () => {
    try {
      return readMeta(requireDataRoot())
    } catch {
      return null
    }
  })

  ipcMain.handle(IPC.diaryList, () => listDiaryEntries())
  ipcMain.handle(IPC.diaryGet, (_e, date: string) => getDiaryEntry(date))
  ipcMain.handle(IPC.diaryUpsert, (_e, input: Parameters<typeof upsertDiaryEntry>[0]) =>
    upsertDiaryEntry(input)
  )

  ipcMain.handle(IPC.sessionsList, () => listDiarySessions())
  ipcMain.handle(IPC.sessionsGet, (_e, id: string) => getDiarySession(id))
  ipcMain.handle(IPC.sessionsComplete, (_e, input: DiarySessionCompleteInput) =>
    completeDiarySession(input)
  )
  ipcMain.handle(IPC.openExternal, async (_e, url: string) => {
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url.trim())) return false
    try {
      await shell.openExternal(url.trim())
      return true
    } catch {
      return false
    }
  })

  ipcMain.handle(IPC.caloriesGetDay, (_e, date: string) => getCalorieDay(date))
  ipcMain.handle(IPC.caloriesAdd, (_e, date: string, entry: CalorieQuickAdd) =>
    addCalorieEntry(date, entry)
  )
  ipcMain.handle(IPC.caloriesUpdate, (_e, date: string, id: string, input: CalorieUpdateInput) =>
    updateCalorieEntry(date, id, input)
  )
  ipcMain.handle(IPC.caloriesDelete, (_e, date: string, id: string) => deleteCalorieEntry(date, id))
  ipcMain.handle(IPC.caloriesListDayTotals, (_e, start: string, end: string) =>
    listCalorieDayTotals(start, end)
  )
  ipcMain.handle(IPC.caloriesGetGoals, () => getCalorieGoals())
  ipcMain.handle(IPC.caloriesSaveGoals, (_e, input: CalorieGoalsInput) => saveCalorieGoals(input))
  ipcMain.handle(IPC.caloriesListFoods, () => listSavedFoods())
  ipcMain.handle(
    IPC.caloriesUpsertFood,
    (_e, input: { name: string; kcal: number; id?: string }) => upsertSavedFood(input)
  )
  ipcMain.handle(IPC.caloriesDeleteFood, (_e, id: string) => deleteSavedFood(id))
  ipcMain.handle(IPC.caloriesListWeights, () => listWeightEntries())

  ipcMain.handle(IPC.tagalogGetProfile, () => getTagalogProfile())
  ipcMain.handle(IPC.tagalogSaveProfile, (_e, input: Partial<TagalogProfile>) =>
    saveTagalogProfile(input)
  )
  ipcMain.handle(IPC.tagalogListResources, () => listTagalogResources())
  ipcMain.handle(IPC.tagalogUpsertResource, (_e, input: TagalogResourceInput) =>
    upsertTagalogResource(input)
  )
  ipcMain.handle(IPC.tagalogListCards, () => listTagalogCards())
  ipcMain.handle(IPC.tagalogListReading, () => listTagalogReading())
  ipcMain.handle(IPC.tagalogListProgress, (_e, limit?: number) => listTagalogProgress(limit))
  ipcMain.handle(IPC.tagalogAppendProgress, (_e, event: TagalogProgressEvent) =>
    appendTagalogProgress(event)
  )

  ipcMain.handle(IPC.mediaBrowse, (_e, input?: MediaBrowseInput) => browseMedia(input ?? {}))
  ipcMain.handle(IPC.mediaRoot, () => getMediaRootInfo())
  ipcMain.handle(IPC.mediaEnsure, (_e, relativePath: string) => ensureMediaLocal(relativePath))
  ipcMain.handle(IPC.mediaList, (_e, filter?: MediaFilter) => listMedia(filter ?? 'all'))
  ipcMain.handle(IPC.mediaReveal, async (_e, relativePath: string) => {
    const abs = resolveICloudAbsolute(relativePath) ?? resolveMediaAbsolute(relativePath)
    if (!abs) return false
    shell.showItemInFolder(abs)
    return true
  })
  ipcMain.handle(IPC.mediaOrganizeSuggest, async (_e, relativePath: string) =>
    suggestOrganize(relativePath)
  )
  ipcMain.handle(IPC.mediaOrganizeApply, (_e, suggestion: MediaOrganizeSuggestion) =>
    applyOrganize(suggestion)
  )
  ipcMain.handle(IPC.mediaOrganizeDismiss, () => true)

  ipcMain.handle(IPC.secretsEncryption, () => getEncryptionInfo())
  ipcMain.handle(IPC.secretsList, () => listSecretStatuses())
  ipcMain.handle(IPC.secretsSet, (_e, id: SecretSlotId, value: string) => setSecret(id, value))
  ipcMain.handle(IPC.secretsDelete, (_e, id: SecretSlotId) => deleteSecret(id))

  ipcMain.handle(IPC.connectionsList, () => listConnectionStatuses())
  ipcMain.handle(IPC.connectionsConnect, (_e, id: ConnectionProviderId) => connectProvider(id))
  ipcMain.handle(IPC.connectionsDisconnect, (_e, id: ConnectionProviderId) =>
    disconnectProvider(id)
  )

  ipcMain.handle(IPC.aiStatus, () => getAiAvailability())
  ipcMain.handle(IPC.aiComplete, (_e, input: AiCompleteInput) => completeAi(input))
}
