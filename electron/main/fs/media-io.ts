import { execFileSync } from 'child_process'
import {
  closeSync,
  existsSync,
  openSync,
  readSync,
  readdirSync,
  statSync
} from 'fs'
import { homedir } from 'os'
import { basename, extname, join, relative, resolve, sep } from 'path'
import type {
  CloudPresence,
  MediaBrowseInput,
  MediaBrowseResult,
  MediaEnsureResult,
  MediaEntry,
  MediaFilter,
  MediaItem,
  MediaKind,
  MediaListResult,
  MediaRootInfo
} from '../../../src/types/media'
import { mediaDir } from '../../../src/lib/paths'
import { readPrefs, requireDataRoot } from './data-root'

const IMAGE_EXT = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.webp',
  '.heic',
  '.heif',
  '.avif',
  '.bmp',
  '.svg'
])
const AUDIO_EXT = new Set(['.mp3', '.m4a', '.aac', '.wav', '.flac', '.ogg', '.aiff', '.aif', '.caf'])
const VIDEO_EXT = new Set(['.mp4', '.mov', '.m4v', '.webm', '.mkv', '.avi'])

/** Darwin UF_DATALESS — iCloud File Provider placeholder (not fully local). */
const UF_DATALESS = 0x40000000

const MEDIA_SCHEME = 'etudes-media'

export function kindForExtension(ext: string): MediaKind | null {
  const lower = ext.toLowerCase()
  if (IMAGE_EXT.has(lower)) return 'image'
  if (AUDIO_EXT.has(lower)) return 'audio'
  if (VIDEO_EXT.has(lower)) return 'video'
  return null
}

export function defaultICloudRoot(): string {
  return join(homedir(), 'Library', 'Mobile Documents', 'com~apple~CloudDocs')
}

export function getICloudRoot(): string {
  const prefs = readPrefs()
  const override = prefs.icloudRoot?.trim()
  if (override) {
    if (!existsSync(override)) throw new Error(`iCloud root missing: ${override}`)
    return resolve(override)
  }
  const fallback = defaultICloudRoot()
  if (!existsSync(fallback)) {
    throw new Error('iCloud Drive not found at ~/Library/Mobile Documents/com~apple~CloudDocs')
  }
  return fallback
}

export function getMediaRootInfo(): MediaRootInfo {
  const defaultRoot = defaultICloudRoot()
  const prefs = readPrefs()
  const configured = Boolean(prefs.icloudRoot?.trim())
  let root = defaultRoot
  try {
    root = getICloudRoot()
  } catch {
    root = prefs.icloudRoot?.trim() || defaultRoot
  }
  return { root, defaultRoot, configured }
}

function toPosixRelative(absRoot: string, absPath: string): string {
  return relative(absRoot, absPath).split(sep).join('/')
}

function mediaUrlForRelative(relPosix: string): string {
  const encoded = relPosix
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')
  return `${MEDIA_SCHEME}://${encoded}`
}

function normalizeRel(relativePosix: string | undefined): string {
  if (!relativePosix) return ''
  return relativePosix.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '')
}

/** Resolve a path only if it stays under the configured iCloud root. */
export function resolveICloudAbsolute(relativePosix: string): string | null {
  let normalized = normalizeRel(relativePosix)
  if (normalized === '.' || normalized === './') normalized = ''
  if (normalized.includes('..')) return null
  let root: string
  try {
    root = getICloudRoot()
  } catch {
    return null
  }
  const abs = normalized ? join(root, ...normalized.split('/')) : root
  const resolved = resolve(abs)
  if (resolved !== root && !resolved.startsWith(root + sep)) return null
  if (!existsSync(resolved)) return null
  return resolved
}

function readDarwinFlags(absPath: string): number | null {
  try {
    const raw = execFileSync('stat', ['-f', '%f', absPath], {
      encoding: 'utf8',
      timeout: 2000
    }).trim()
    return parseInt(raw, 16)
  } catch {
    return null
  }
}

function readDarwinBlocks(absPath: string): number | null {
  try {
    const raw = execFileSync('stat', ['-f', '%b', absPath], {
      encoding: 'utf8',
      timeout: 2000
    }).trim()
    return parseInt(raw, 10)
  } catch {
    return null
  }
}

export function cloudPresence(absPath: string): CloudPresence {
  if (process.platform !== 'darwin') return 'unknown'
  if (absPath.endsWith('.icloud')) return 'cloud'
  const flags = readDarwinFlags(absPath)
  if (flags !== null && (flags & UF_DATALESS) !== 0) return 'cloud'
  try {
    const st = statSync(absPath)
    if (st.isFile() && st.size > 0) {
      const blocks = readDarwinBlocks(absPath)
      if (blocks === 0) return 'cloud'
    }
    return 'local'
  } catch {
    return 'unknown'
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms))
}

/** Touch a byte of the file so File Provider starts materializing; poll until local or timeout. */
export async function ensureMediaLocal(
  relativePosix: string,
  timeoutMs = 90_000
): Promise<MediaEnsureResult> {
  const abs = resolveICloudAbsolute(relativePosix)
  if (!abs) {
    return { ok: false, path: relativePosix, cloud: 'unknown', reason: 'Path not found' }
  }
  let st
  try {
    st = statSync(abs)
  } catch {
    return { ok: false, path: relativePosix, cloud: 'unknown', reason: 'Stat failed' }
  }
  if (st.isDirectory()) {
    return { ok: false, path: relativePosix, cloud: cloudPresence(abs), reason: 'Not a file' }
  }

  const kind = kindForExtension(extname(abs))
  if (!kind) {
    return { ok: false, path: relativePosix, cloud: cloudPresence(abs), reason: 'Not a media file' }
  }

  let presence = cloudPresence(abs)
  if (presence === 'local') {
    return { ok: true, path: relativePosix, cloud: 'local', url: mediaUrlForRelative(normalizeRel(relativePosix)) }
  }

  // Trigger download without reading the whole file into memory.
  try {
    const fd = openSync(abs, 'r')
    try {
      const buf = Buffer.alloc(1)
      readSync(fd, buf, 0, 1, 0)
    } finally {
      closeSync(fd)
    }
  } catch (err) {
    return {
      ok: false,
      path: relativePosix,
      cloud: presence,
      reason: err instanceof Error ? err.message : 'Download failed'
    }
  }

  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    presence = cloudPresence(abs)
    if (presence === 'local') {
      return {
        ok: true,
        path: relativePosix,
        cloud: 'local',
        url: mediaUrlForRelative(normalizeRel(relativePosix))
      }
    }
    await sleep(300)
  }

  presence = cloudPresence(abs)
  if (presence === 'local') {
    return {
      ok: true,
      path: relativePosix,
      cloud: 'local',
      url: mediaUrlForRelative(normalizeRel(relativePosix))
    }
  }
  return {
    ok: false,
    path: relativePosix,
    cloud: presence,
    reason: 'Still downloading — try again in a moment'
  }
}

function matchesQuery(name: string, query: string): boolean {
  if (!query) return true
  return name.toLowerCase().includes(query.toLowerCase())
}

function matchesFilter(kind: MediaKind, filter: MediaFilter): boolean {
  return filter === 'all' || kind === filter
}

function pushFileEntry(
  entries: MediaEntry[],
  root: string,
  abs: string,
  entryName: string,
  filter: MediaFilter,
  query: string
): void {
  // Legacy iCloud placeholder name: "file.ext.icloud"
  let displayName = entryName
  let probeExt = extname(entryName)
  if (entryName.endsWith('.icloud')) {
    displayName = entryName.replace(/^\./, '').replace(/\.icloud$/i, '')
    probeExt = extname(displayName)
  }

  const kind = kindForExtension(probeExt)
  if (!kind) return
  if (!matchesFilter(kind, filter)) return
  if (!matchesQuery(displayName, query)) return

  let size = 0
  let mtime = new Date(0).toISOString()
  try {
    const st = statSync(abs)
    size = st.size
    mtime = st.mtime.toISOString()
  } catch {
    return
  }

  const path = toPosixRelative(root, abs)
  const presence = cloudPresence(abs)
  const item: MediaEntry = {
    path,
    name: displayName,
    kind,
    size,
    mtime,
    cloud: presence
  }
  // Only attach a preview URL when local — avoids forcing a full-tree download.
  if (presence === 'local') {
    item.url = mediaUrlForRelative(path)
  }
  entries.push(item)
}

/** Recursive flat collect for Images/Music/Videos — files only, no folders. */
function collectFlatMedia(
  root: string,
  absDir: string,
  filter: MediaFilter,
  query: string,
  entries: MediaEntry[],
  depth = 0
): void {
  if (depth > 32) return
  let dirents
  try {
    dirents = readdirSync(absDir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of dirents) {
    if (entry.name.startsWith('.')) continue
    const abs = join(absDir, entry.name)
    if (entry.isDirectory()) {
      collectFlatMedia(root, abs, filter, query, entries, depth + 1)
      continue
    }
    if (!entry.isFile() && !entry.isSymbolicLink()) continue
    pushFileEntry(entries, root, abs, entry.name, filter, query)
  }
}

export function browseMedia(input: MediaBrowseInput = {}): MediaBrowseResult {
  const filter = input.filter ?? 'all'
  const query = (input.query ?? '').trim()
  // Typed filters still honor path — scope to the selected folder, not whole Drive.
  const relativePath = normalizeRel(input.path)
  const root = getICloudRoot()
  const absDir = relativePath ? join(root, ...relativePath.split('/')) : root

  if (!existsSync(absDir)) {
    throw new Error(`Folder missing: ${relativePath || root}`)
  }
  const dirStat = statSync(absDir)
  if (!dirStat.isDirectory()) {
    throw new Error('Not a folder')
  }

  const breadcrumbs: { name: string; path: string }[] = [{ name: 'iCloud Drive', path: '' }]
  if (relativePath) {
    const parts = relativePath.split('/')
    let acc = ''
    for (const part of parts) {
      acc = acc ? `${acc}/${part}` : part
      breadcrumbs.push({ name: part, path: acc })
    }
  }

  const entries: MediaEntry[] = []

  // Typed filters: flat recursive asset list under the scoped folder (no folder rows).
  if (filter !== 'all') {
    collectFlatMedia(root, absDir, filter, query, entries)
    entries.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
    return { root, relativePath, breadcrumbs, entries }
  }

  let dirents
  try {
    dirents = readdirSync(absDir, { withFileTypes: true })
  } catch (err) {
    throw new Error(err instanceof Error ? err.message : 'Cannot read folder')
  }

  for (const entry of dirents) {
    if (entry.name.startsWith('.')) continue
    const abs = join(absDir, entry.name)

    if (entry.isDirectory()) {
      if (!matchesQuery(entry.name, query)) continue
      let mtime = new Date(0).toISOString()
      try {
        mtime = statSync(abs).mtime.toISOString()
      } catch {
        /* keep epoch */
      }
      entries.push({
        path: toPosixRelative(root, abs),
        name: entry.name,
        kind: 'folder',
        size: 0,
        mtime,
        cloud: cloudPresence(abs)
      })
      continue
    }

    if (!entry.isFile() && !entry.isSymbolicLink()) continue
    pushFileEntry(entries, root, abs, entry.name, filter, query)
  }

  entries.sort((a, b) => {
    if (a.kind === 'folder' && b.kind !== 'folder') return -1
    if (a.kind !== 'folder' && b.kind === 'folder') return 1
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  })

  return { root, relativePath, breadcrumbs, entries }
}

/** Legacy recursive scan under `{dataRoot}/media/` for organize suggestions. */
function walkMedia(absRoot: string, absDir: string, out: MediaItem[]): void {
  if (!existsSync(absDir)) return
  let entries
  try {
    entries = readdirSync(absDir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    const abs = join(absDir, entry.name)
    if (entry.isDirectory()) {
      walkMedia(absRoot, abs, out)
      continue
    }
    if (!entry.isFile()) continue
    const kind = kindForExtension(extname(entry.name))
    if (!kind) continue
    let size = 0
    let mtime = new Date(0).toISOString()
    try {
      const st = statSync(abs)
      size = st.size
      mtime = st.mtime.toISOString()
    } catch {
      continue
    }
    const path = toPosixRelative(absRoot, abs)
    out.push({
      path,
      name: basename(entry.name),
      kind,
      size,
      mtime,
      url: mediaUrlForRelative(path)
    })
  }
}

export function listMedia(filter: MediaFilter = 'all'): MediaListResult {
  const dataRoot = requireDataRoot()
  const rootRelative = mediaDir()
  const absMedia = join(dataRoot, rootRelative)
  const items: MediaItem[] = []
  walkMedia(dataRoot, absMedia, items)
  items.sort((a, b) => b.mtime.localeCompare(a.mtime) || a.path.localeCompare(b.path))
  const filtered = filter === 'all' ? items : items.filter((item) => item.kind === filter)
  return { rootRelative, items: filtered }
}

/** Resolve a media-relative path only if it stays under `{dataRoot}/media/`. */
export function resolveMediaAbsolute(relativePosix: string): string | null {
  if (typeof relativePosix !== 'string' || !relativePosix) return null
  const normalized = relativePosix.replace(/\\/g, '/').replace(/^\/+/, '')
  if (!normalized.startsWith('media/')) return null
  if (normalized.includes('..')) return null
  const dataRoot = requireDataRoot()
  const abs = join(dataRoot, ...normalized.split('/'))
  const absMedia = join(dataRoot, 'media')
  if (!abs.startsWith(absMedia + sep) && abs !== absMedia) return null
  if (!existsSync(abs)) return null
  return abs
}

export { MEDIA_SCHEME }
