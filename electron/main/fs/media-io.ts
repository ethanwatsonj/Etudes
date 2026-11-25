import { existsSync, readdirSync, statSync } from 'fs'
import { basename, extname, join, relative, sep } from 'path'
import type { MediaFilter, MediaItem, MediaKind, MediaListResult } from '../../../src/types/media'
import { mediaDir } from '../../../src/lib/paths'
import { requireDataRoot } from './data-root'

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
const AUDIO_EXT = new Set(['.mp3', '.m4a', '.aac', '.wav', '.flac', '.ogg', '.aiff', '.aif'])
const VIDEO_EXT = new Set(['.mp4', '.mov', '.m4v', '.webm', '.mkv', '.avi'])

const MEDIA_SCHEME = 'etudes-media'

export function kindForExtension(ext: string): MediaKind | null {
  const lower = ext.toLowerCase()
  if (IMAGE_EXT.has(lower)) return 'image'
  if (AUDIO_EXT.has(lower)) return 'audio'
  if (VIDEO_EXT.has(lower)) return 'video'
  return null
}

function toPosixRelative(absRoot: string, absPath: string): string {
  return relative(absRoot, absPath).split(sep).join('/')
}

function mediaUrlForRelative(relPosix: string): string {
  // Encode each segment so spaces / unicode stay valid in the custom scheme.
  const encoded = relPosix
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')
  return `${MEDIA_SCHEME}://${encoded}`
}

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
  const filtered =
    filter === 'all' ? items : items.filter((item) => item.kind === filter)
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
