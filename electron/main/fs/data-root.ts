import { app, dialog, shell } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { homedir } from 'os'
import { join } from 'path'
import type { EtudesMeta, EtudesPrefs } from '../../../src/lib/ipc'

const SCHEMA_VERSION = 1

function prefsPath(): string {
  return join(app.getPath('userData'), 'prefs.json')
}

function defaultSuggestedRoot(): string {
  return join(homedir(), 'Library', 'Mobile Documents', 'com~apple~CloudDocs', 'Etudes')
}

export function readPrefs(): EtudesPrefs {
  try {
    const raw = readFileSync(prefsPath(), 'utf8')
    const parsed = JSON.parse(raw) as EtudesPrefs
    return {
      dataRoot: parsed.dataRoot ?? null,
      icloudRoot: parsed.icloudRoot ?? null
    }
  } catch {
    return { dataRoot: null, icloudRoot: null }
  }
}

export function writePrefs(prefs: EtudesPrefs): EtudesPrefs {
  mkdirSync(app.getPath('userData'), { recursive: true })
  const next: EtudesPrefs = {
    dataRoot: prefs.dataRoot ?? null,
    icloudRoot: prefs.icloudRoot ?? null
  }
  writeFileSync(prefsPath(), JSON.stringify(next, null, 2), 'utf8')
  return next
}

export function setDataRoot(path: string): EtudesPrefs {
  const current = readPrefs()
  return writePrefs({ ...current, dataRoot: path })
}

export function setICloudRoot(path: string | null): EtudesPrefs {
  const current = readPrefs()
  return writePrefs({ ...current, icloudRoot: path })
}

export async function pickDataRoot(): Promise<string | null> {
  const result = await dialog.showOpenDialog({
    title: 'Choose Etudes data folder',
    defaultPath: readPrefs().dataRoot ?? defaultSuggestedRoot(),
    properties: ['openDirectory', 'createDirectory']
  })
  if (result.canceled || result.filePaths.length === 0) return null
  return result.filePaths[0]
}

export async function pickICloudRoot(): Promise<string | null> {
  const defaultCloudDocs = join(
    homedir(),
    'Library',
    'Mobile Documents',
    'com~apple~CloudDocs'
  )
  const result = await dialog.showOpenDialog({
    title: 'Choose iCloud Drive root',
    defaultPath: readPrefs().icloudRoot ?? defaultCloudDocs,
    properties: ['openDirectory']
  })
  if (result.canceled || result.filePaths.length === 0) return null
  return result.filePaths[0]
}

export function getSuggestedDataRoot(): string {
  return defaultSuggestedRoot()
}

function metaPath(dataRoot: string): string {
  return join(dataRoot, '.etudes', 'meta.json')
}

export function readMeta(dataRoot: string): EtudesMeta | null {
  try {
    return JSON.parse(readFileSync(metaPath(dataRoot), 'utf8')) as EtudesMeta
  } catch {
    return null
  }
}

export function ensureSchema(dataRoot: string): EtudesMeta {
  mkdirSync(join(dataRoot, '.etudes'), { recursive: true })
  mkdirSync(join(dataRoot, 'diary', 'entries'), { recursive: true })
  // Diary session templates seed lazily in diary-sessions-io on first list/get.
  mkdirSync(join(dataRoot, 'diary', 'sessions'), { recursive: true })
  mkdirSync(join(dataRoot, 'calories', 'logs'), { recursive: true })
  // foods.json / goals.json / weights.jsonl seed lazily on first calories open.
  // Tagalog is an optional sibling folder — create skeleton dirs here;
  // profile/vocab seed happens lazily in tagalog-io on first module open.
  mkdirSync(join(dataRoot, 'tagalog', 'vocab'), { recursive: true })
  mkdirSync(join(dataRoot, 'tagalog', 'resources'), { recursive: true })
  mkdirSync(join(dataRoot, 'tagalog', 'reading'), { recursive: true })
  mkdirSync(join(dataRoot, 'tagalog', 'sessions'), { recursive: true })
  // Media library — drop files here; organize suggestions propose moves until Accept.
  mkdirSync(join(dataRoot, 'media', 'images'), { recursive: true })
  mkdirSync(join(dataRoot, 'media', 'music'), { recursive: true })
  mkdirSync(join(dataRoot, 'media', 'videos'), { recursive: true })

  const now = new Date().toISOString()
  const existing = readMeta(dataRoot)
  const meta: EtudesMeta = existing
    ? { ...existing, lastOpenedAt: now }
    : {
        schemaVersion: SCHEMA_VERSION,
        app: 'Etudes',
        createdAt: now,
        lastOpenedAt: now
      }

  writeFileSync(metaPath(dataRoot), JSON.stringify(meta, null, 2), 'utf8')
  return meta
}

export function requireDataRoot(): string {
  const root = readPrefs().dataRoot
  if (!root) throw new Error('Data root not set')
  if (!existsSync(root)) throw new Error(`Data root missing: ${root}`)
  return root
}

export async function openDataRootInFinder(): Promise<boolean> {
  const root = readPrefs().dataRoot
  if (!root || !existsSync(root)) return false
  await shell.openPath(root)
  return true
}
