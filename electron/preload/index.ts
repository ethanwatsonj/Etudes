import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type EtudesApi } from '../../src/lib/ipc'
import type { DiaryUpsertInput } from '../../src/types/diary'
import type { CalorieQuickAdd } from '../../src/types/calories'

const api: EtudesApi = {
  prefsGet: () => ipcRenderer.invoke(IPC.prefsGet),
  prefsSetDataRoot: (path: string) => ipcRenderer.invoke(IPC.prefsSetDataRoot, path),
  pickDataRoot: () => ipcRenderer.invoke(IPC.pickDataRoot),
  getSuggestedDataRoot: () => ipcRenderer.invoke(IPC.getSuggestedDataRoot),
  ensureDataRoot: () => ipcRenderer.invoke(IPC.ensureDataRoot),
  openDataRoot: () => ipcRenderer.invoke(IPC.openDataRoot),
  getMeta: () => ipcRenderer.invoke(IPC.getMeta),
  diaryList: () => ipcRenderer.invoke(IPC.diaryList),
  diaryGet: (date: string) => ipcRenderer.invoke(IPC.diaryGet, date),
  diaryUpsert: (input: DiaryUpsertInput) => ipcRenderer.invoke(IPC.diaryUpsert, input),
  caloriesGetDay: (date: string) => ipcRenderer.invoke(IPC.caloriesGetDay, date),
  caloriesAdd: (date: string, entry: CalorieQuickAdd) =>
    ipcRenderer.invoke(IPC.caloriesAdd, date, entry),
  caloriesDelete: (date: string, id: string) => ipcRenderer.invoke(IPC.caloriesDelete, date, id),
  onDataChanged: (cb) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: { kind: 'diary' | 'calories' | 'meta' }) =>
      cb(payload)
    ipcRenderer.on(IPC.dataChanged, listener)
    return () => ipcRenderer.removeListener(IPC.dataChanged, listener)
  }
}

contextBridge.exposeInMainWorld('etudes', api)
