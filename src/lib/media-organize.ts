import type { MediaItem, MediaKind, MediaOrganizeSuggestion } from '../types/media'

const KIND_FOLDER: Record<MediaKind, string> = {
  image: 'images',
  audio: 'music',
  video: 'videos'
}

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

export function kindFolderForMedia(kind: MediaKind): string {
  return `media/${KIND_FOLDER[kind]}`
}

export function mediaExtname(name: string): string {
  const i = name.lastIndexOf('.')
  if (i <= 0) return ''
  return name.slice(i).toLowerCase()
}

export function mediaBasename(pathOrName: string, ext?: string): string {
  const base = pathOrName.includes('/')
    ? pathOrName.slice(pathOrName.lastIndexOf('/') + 1)
    : pathOrName
  if (ext && base.toLowerCase().endsWith(ext.toLowerCase())) {
    return base.slice(0, base.length - ext.length)
  }
  return base
}

/** Current kind-bucket under media/, if the file sits in images|music|videos. */
export function currentMediaKindBucket(relativePath: string): string | null {
  const parts = relativePath.replace(/\\/g, '/').split('/')
  if (parts[0] !== 'media' || parts.length < 3) return null
  const bucket = parts[1]
  if (bucket === 'images' || bucket === 'music' || bucket === 'videos') {
    return `media/${bucket}`
  }
  return null
}

/**
 * Heuristic rename/move proposal (Grabbit-style fallback when AI is stubbed).
 * Pure — does not touch the filesystem.
 */
export function heuristicMediaOrganize(
  item: MediaItem,
  existingPaths: string[] = []
): MediaOrganizeSuggestion {
  const ext = mediaExtname(item.name) || mediaExtname(item.path)
  const cleaned = cleanMediaBaseName(item.name)
  const targetFolder = kindFolderForMedia(item.kind)
  const currentBucket = currentMediaKindBucket(item.path)
  let suggestedName = `${cleaned}${ext}`
  let suggestedPath = `${targetFolder}/${suggestedName}`

  const taken = new Set(existingPaths.filter((p) => p !== item.path))
  if (taken.has(suggestedPath)) {
    const stem = cleaned
    for (let i = 2; i < 100; i++) {
      const candidateName = `${stem}-${i}${ext}`
      const candidatePath = `${targetFolder}/${candidateName}`
      if (!taken.has(candidatePath)) {
        suggestedName = candidateName
        suggestedPath = candidatePath
        break
      }
    }
  }

  const misplaced = currentBucket !== null && currentBucket !== targetFolder
  const renamed = suggestedName !== item.name
  let rationale: string
  if (misplaced && renamed) {
    rationale = `Move into ${KIND_FOLDER[item.kind]} and tidy the filename (heuristic).`
  } else if (misplaced) {
    rationale = `This ${item.kind} belongs under ${targetFolder}/ (heuristic).`
  } else if (renamed) {
    rationale = 'Tidy the filename for consistency (heuristic).'
  } else {
    rationale = 'Already looks organized — confirm to keep as-is, or dismiss (heuristic).'
  }

  return {
    path: item.path,
    suggestedName,
    suggestedFolder: targetFolder,
    suggestedPath,
    rationale,
    provider: 'heuristic'
  }
}

/** Parse AI JSON organize reply into a suggestion, or null. */
export function parseAiMediaOrganize(
  text: string,
  item: MediaItem,
  existingPaths: string[] = []
): MediaOrganizeSuggestion | null {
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
    let folder = kindFolderForMedia(item.kind)
    if (typeof parsed.folder === 'string' && parsed.folder.trim()) {
      const normalized = parsed.folder
        .trim()
        .replace(/\\/g, '/')
        .replace(/^\/+|\/+$/g, '')
        .replace(/^media\//, '')
      const first = normalized.split('/')[0]
      if (first === 'images' || first === 'music' || first === 'videos') {
        const project = normalized.split('/').slice(1, 2)[0]
        const safeProject = project ? cleanMediaBaseName(project).toLowerCase() : ''
        folder = safeProject ? `media/${first}/${safeProject}` : `media/${first}`
      }
    }

    let suggestedName = `${base}${ext}`
    let suggestedPath = `${folder}/${suggestedName}`
    const taken = new Set(existingPaths.filter((p) => p !== item.path))
    if (taken.has(suggestedPath)) {
      for (let i = 2; i < 100; i++) {
        const candidateName = `${base}-${i}${ext}`
        const candidatePath = `${folder}/${candidateName}`
        if (!taken.has(candidatePath)) {
          suggestedName = candidateName
          suggestedPath = candidatePath
          break
        }
      }
    }

    return {
      path: item.path,
      suggestedName,
      suggestedFolder: folder,
      suggestedPath,
      rationale:
        typeof parsed.rationale === 'string' && parsed.rationale.trim()
          ? parsed.rationale.trim()
          : 'AI organize suggestion',
      provider: 'ai'
    }
  } catch {
    return null
  }
}
