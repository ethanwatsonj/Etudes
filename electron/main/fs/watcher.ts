import { BrowserWindow } from 'electron'
import { existsSync, watch, type FSWatcher } from 'fs'
import { join } from 'path'
import { IPC } from '../../../src/lib/ipc'

let diaryWatcher: FSWatcher | null = null
let caloriesWatcher: FSWatcher | null = null
let debounceTimer: ReturnType<typeof setTimeout> | null = null

function broadcast(kind: 'diary' | 'calories' | 'meta'): void {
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
  diaryWatcher = null
  caloriesWatcher = null
}

export function startWatching(dataRoot: string): void {
  stopWatching()
  const diaryDir = join(dataRoot, 'diary')
  const caloriesDir = join(dataRoot, 'calories')

  if (existsSync(diaryDir)) {
    diaryWatcher = watch(diaryDir, { recursive: true }, () => broadcast('diary'))
  }
  if (existsSync(caloriesDir)) {
    caloriesWatcher = watch(caloriesDir, { recursive: true }, () => broadcast('calories'))
  }
}
