import { BrowserWindow } from 'electron'
import { existsSync, watch, type FSWatcher } from 'fs'
import { join } from 'path'
import { IPC, type DataChangeKind } from '../../../src/lib/ipc'

let diaryWatcher: FSWatcher | null = null
let caloriesWatcher: FSWatcher | null = null
let tagalogWatcher: FSWatcher | null = null
let mediaWatcher: FSWatcher | null = null
let debounceTimer: ReturnType<typeof setTimeout> | null = null

function broadcast(kind: DataChangeKind): void {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    for (const win of BrowserWindow.getAllWindows()) {
      win.webContents.send(IPC.dataChanged, { kind })
    }
  }, 150)
}

export function stopWatching(): void {
  diaryWatcher?.close()
  caloriesWatcher?.close()
  tagalogWatcher?.close()
  mediaWatcher?.close()
  diaryWatcher = null
  caloriesWatcher = null
  tagalogWatcher = null
  mediaWatcher = null
}

export function startWatching(dataRoot: string): void {
  stopWatching()
  const diaryDir = join(dataRoot, 'diary')
  const caloriesDir = join(dataRoot, 'calories')
  const tagalogDir = join(dataRoot, 'tagalog')
  const mediaDir = join(dataRoot, 'media')

  if (existsSync(diaryDir)) {
    diaryWatcher = watch(diaryDir, { recursive: true }, () => broadcast('diary'))
  }
  if (existsSync(caloriesDir)) {
    caloriesWatcher = watch(caloriesDir, { recursive: true }, () => broadcast('calories'))
  }
  if (existsSync(tagalogDir)) {
    tagalogWatcher = watch(tagalogDir, { recursive: true }, () => broadcast('tagalog'))
  }
  if (existsSync(mediaDir)) {
    mediaWatcher = watch(mediaDir, { recursive: true }, () => broadcast('media'))
  }
}
