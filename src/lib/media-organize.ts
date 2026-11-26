import type {
  MediaEntry,
  MediaItem,
  MediaKind,
  MediaOrganizeSuggestion
} from '../types/media'

const KIND_FOLDER: Record<MediaKind, string> = {
  image: 'Photos',
  audio: 'Music',
  video: 'Videos'
}

const INBOX_HINT = /^(0_?inbox|inbox|downloads?|desktop|unsorted|tmp|temp)$/i
const NOISY_NAME = /^(IMG_|DSC_|DCIM|Screenshot|Screen Shot|VID_|MOV_|DSCN)/i

export function cleanMediaBaseName(name: string): string {
  const withoutExt = name.includes('.') ? name.replace(/\.[^.]+$/, '') : name
  const cleaned = withoutExt
    .replace(/[_\s]+/g, '-')
    .replace(/[^a-zA-Z0-9\-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
  return cleaned || 'untitled'
}

export function mediaExtname(name: string): string {
  const i = name.lastIndexOf('.')
  if (i <= 0) return ''
  return name.slice(i).toLowerCase()
}

export function parentMediaFolder(relativePath: string): string {
  const normalized = relativePath.replace(/\\/g, '/')
  const idx = normalized.lastIndexOf('/')
  return idx < 0 ? '' : normalized.slice(0, idx)
}

function joinMediaPath(folder: string, name: string): string {
  const f = folder.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')
  return f ? `${f}/${name}` : name
}

function uniquePath(
  folder: string,
  base: string,
  ext: string,
  existingPaths: string[],
  keepPath: string
): { name: string; path: string } {
  const taken = new Set(existingPaths.filter((p) => p !== keepPath))
  let suggestedName = `${base}${ext}`
  let suggestedPath = joinMediaPath(folder, suggestedName)
  if (!taken.has(suggestedPath)) return { name: suggestedName, path: suggestedPath }
  for (let i = 2; i < 100; i++) {
    suggestedName = `${base}-${i}${ext}`
    suggestedPath = joinMediaPath(folder, suggestedName)
    if (!taken.has(suggestedPath)) return { name: suggestedName, path: suggestedPath }
  }
  return { name: suggestedName, path: suggestedPath }
}

function entryAsMediaKind(kind: MediaEntry['kind']): MediaKind | null {
  if (kind === 'image' || kind === 'audio' || kind === 'video') return kind
  return null
}

/**
 * Heuristic rename / optional folder move for an iCloud Drive media file.
 * Pure — never touches the filesystem. Never suggests deletion.
 */
export function heuristicMediaOrganizeEntry(
  entry: MediaEntry,
  existingPaths: string[] = []
): MediaOrganizeSuggestion | null {
  const kind = entryAsMediaKind(entry.kind)
  if (!kind) return null

  const ext = mediaExtname(entry.name) || mediaExtname(entry.path)
  const cleaned = cleanMediaBaseName(entry.name)
  const currentFolder = parentMediaFolder(entry.path)
  const top = currentFolder.split('/')[0] || currentFolder
  const noisy = NOISY_NAME.test(entry.name) || /\s{2,}|\s/.test(entry.name.replace(/\.[^.]+$/, ''))
  const inInbox = !currentFolder || INBOX_HINT.test(top)

  let suggestedFolder = currentFolder
  if (inInbox && noisy) {
    suggestedFolder = KIND_FOLDER[kind]
  }

  const { name: suggestedName, path: suggestedPath } = uniquePath(
    suggestedFolder,
    cleaned,
    ext,
    existingPaths,
    entry.path
  )

  const renamed = suggestedName !== entry.name
  const moved = suggestedPath !== entry.path && parentMediaFolder(suggestedPath) !== currentFolder

  let rationale: string
  if (moved && renamed) {
    rationale = `Rename and move into ${suggestedFolder || 'Drive root'} (heuristic).`
  } else if (moved) {
    rationale = `Organize into ${suggestedFolder}/ (heuristic).`
  } else if (renamed) {
    rationale = 'Tidy the filename for consistency (heuristic).'
  } else {
    rationale = 'Already looks organized — confirm to keep as-is, or dismiss (heuristic).'
  }

  return {
    path: entry.path,
    suggestedName,
    suggestedFolder: suggestedFolder || '(Drive root)',
    suggestedPath,
    rationale,
    provider: 'heuristic'
  }
}

/** @deprecated Prefer heuristicMediaOrganizeEntry — legacy data-root media/ helper. */
export function heuristicMediaOrganize(
  item: MediaItem,
  existingPaths: string[] = []
): MediaOrganizeSuggestion {
  const entry: MediaEntry = {
    path: item.path,
    name: item.name,
    kind: item.kind,
    size: item.size,
    mtime: item.mtime,
    cloud: 'local',
    url: item.url
  }
  return (
    heuristicMediaOrganizeEntry(entry, existingPaths) ?? {
      path: item.path,
      suggestedName: item.name,
      suggestedFolder: parentMediaFolder(item.path) || '(Drive root)',
      suggestedPath: item.path,
      rationale: 'No change',
      provider: 'heuristic'
    }
  )
}

/** Parse AI JSON organize reply into a suggestion, or null. Never invents deletes. */
export function parseAiMediaOrganize(
  text: string,
  item: Pick<MediaEntry, 'path' | 'name' | 'kind'>,
  existingPaths: string[] = []
): MediaOrganizeSuggestion | null {
  const kind = entryAsMediaKind(item.kind)
  if (!kind) return null
  const match = text.match(/\{[\s\S]*\}/)
  if (!match) return null
  try {
    const parsed = JSON.parse(match[0]) as {
      name?: string
      folder?: string
      rationale?: string
    }
    if (!parsed.name || typeof parsed.name !== 'string') return null

    const ext = mediaExtname(item.name) || mediaExtname(item.path)
    const base = cleanMediaBaseName(parsed.name.trim().replace(/\.[^.]+$/, ''))
    const currentFolder = parentMediaFolder(item.path)

    let suggestedFolder = currentFolder
    if (typeof parsed.folder === 'string' && parsed.folder.trim()) {
      const normalized = parsed.folder
        .trim()
        .replace(/\\/g, '/')
        .replace(/^\/+|\/+$/g, '')
        .replace(/\.\./g, '')
      const parts = normalized
        .split('/')
        .map((p) => cleanMediaBaseName(p))
        .filter(Boolean)
        .slice(0, 4)
      if (parts.length > 0) suggestedFolder = parts.join('/')
    }

    const { name: suggestedName, path: suggestedPath } = uniquePath(
      suggestedFolder,
      base,
      ext,
      existingPaths,
      item.path
    )

    return {
      path: item.path,
      suggestedName,
      suggestedFolder: suggestedFolder || '(Drive root)',
      suggestedPath,
      rationale:
        typeof parsed.rationale === 'string' && parsed.rationale.trim()
          ? parsed.rationale.trim()
          : 'AI rename / organize suggestion',
      provider: 'ai'
    }
  } catch {
    return null
  }
}
