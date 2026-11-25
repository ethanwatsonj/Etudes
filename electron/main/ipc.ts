import { ipcMain, shell } from 'electron'
import { IPC } from '../../src/lib/ipc'
import type { AiCompleteInput } from '../../src/types/ai'
import type { CalorieQuickAdd } from '../../src/types/calories'
import type { DiarySessionCompleteInput } from '../../src/types/diary-sessions'
import type { MediaFilter } from '../../src/types/media'
import type { SecretSlotId } from '../../src/types/secrets'
import type { TagalogProfile, TagalogProgressEvent, TagalogResourceInput } from '../../src/types/tagalog'
import { completeAi, getAiAvailability } from './ai/provider'
import {
  ensureSchema,
  getSuggestedDataRoot,
  openDataRootInFinder,
  pickDataRoot,
  readMeta,
  readPrefs,
  requireDataRoot,
  setDataRoot
} from './fs/data-root'
import { getDiaryEntry, listDiaryEntries, upsertDiaryEntry } from './fs/diary-io'
import {
  completeDiarySession,
  getDiarySession,
  listDiarySessions
} from './fs/diary-sessions-io'
import { addCalorieEntry, deleteCalorieEntry, getCalorieDay } from './fs/calories-io'
import { listMedia, resolveMediaAbsolute } from './fs/media-io'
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

  ipcMain.handle(IPC.pickDataRoot, async () => pickDataRoot())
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
    await shell.openExternal(url.trim())
    return true
  })

  ipcMain.handle(IPC.caloriesGetDay, (_e, date: string) => getCalorieDay(date))
  ipcMain.handle(IPC.caloriesAdd, (_e, date: string, entry: CalorieQuickAdd) =>
    addCalorieEntry(date, entry)
  )
  ipcMain.handle(IPC.caloriesDelete, (_e, date: string, id: string) => deleteCalorieEntry(date, id))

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

  ipcMain.handle(IPC.mediaList, (_e, filter?: MediaFilter) => listMedia(filter ?? 'all'))
  ipcMain.handle(IPC.mediaReveal, async (_e, relativePath: string) => {
    const abs = resolveMediaAbsolute(relativePath)
    if (!abs) return false
    shell.showItemInFolder(abs)
    return true
  })

  ipcMain.handle(IPC.secretsEncryption, () => getEncryptionInfo())
  ipcMain.handle(IPC.secretsList, () => listSecretStatuses())
  ipcMain.handle(IPC.secretsSet, (_e, id: SecretSlotId, value: string) => setSecret(id, value))
  ipcMain.handle(IPC.secretsDelete, (_e, id: SecretSlotId) => deleteSecret(id))

  ipcMain.handle(IPC.aiStatus, () => getAiAvailability())
  ipcMain.handle(IPC.aiComplete, (_e, input: AiCompleteInput) => completeAi(input))
}
