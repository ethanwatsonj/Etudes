import { existsSync, mkdirSync, renameSync } from 'fs'
import { basename, dirname, extname, join, sep } from 'path'
import {
  heuristicMediaOrganize,
  parseAiMediaOrganize
} from '../../../src/lib/media-organize'
import type { MediaItem, MediaOrganizeSuggestion } from '../../../src/types/media'
import { completeAi, getAiAvailability } from '../ai/provider'
import { kindForExtension, listMedia, resolveMediaAbsolute } from './media-io'
import { requireDataRoot } from './data-root'

function findItem(relativePath: string): MediaItem | null {
  const { items } = listMedia('all')
  return items.find((item) => item.path === relativePath) ?? null
}

function existingPaths(): string[] {
  return listMedia('all').items.map((item) => item.path)
}

/**
 * Propose a rename/move for one media file. Never writes until applyOrganize.
 * Tries AiPort complete when a key exists; falls back to heuristic.
 */
export async function suggestOrganize(
  relativePath: string
): Promise<MediaOrganizeSuggestion | null> {
  const paths = existingPaths()
  let item = findItem(relativePath)

  if (!item) {
    const abs = resolveMediaAbsolute(relativePath)
    if (!abs) return null
    const name = basename(relativePath)
    const kind = kindForExtension(extname(name))
    if (!kind) return null
    item = {
      path: relativePath.replace(/\\/g, '/'),
      name,
      kind,
      size: 0,
      mtime: new Date().toISOString(),
      url: ''
    }
  }

  const availability = getAiAvailability()
  if (availability.hasKey) {
    const result = completeAi({
      system:
        'You organize personal media files. Reply with ONLY compact JSON — no markdown.',
      prompt: `Suggest a tidy filename and folder for this media file under the Etudes data root.
Return ONLY compact JSON: {"name":"short-filename-without-extension","folder":"images|music|videos or images/project","rationale":"one sentence"}.
Prefer kebab-case names. Folder must start with images, music, or videos matching the file kind (${item.kind}).

path: ${item.path}
name: ${item.name}
kind: ${item.kind}
size: ${item.size}
mtime: ${item.mtime}`
    })
    if (result?.text) {
      const parsed = parseAiMediaOrganize(result.text, item, paths)
      if (parsed) return parsed
    }
  }

  return heuristicMediaOrganize(item, paths)
}

export function applyOrganize(
  suggestion: MediaOrganizeSuggestion
): { ok: true; path: string } | { ok: false; reason: string } {
  if (!suggestion?.path || !suggestion?.suggestedPath) {
    return { ok: false, reason: 'Invalid suggestion' }
  }

  const fromRel = suggestion.path.replace(/\\/g, '/').replace(/^\/+/, '')
  const toRel = suggestion.suggestedPath.replace(/\\/g, '/').replace(/^\/+/, '')

  if (!fromRel.startsWith('media/') || !toRel.startsWith('media/')) {
    return { ok: false, reason: 'Paths must stay under media/' }
  }
  if (fromRel.includes('..') || toRel.includes('..')) {
    return { ok: false, reason: 'Invalid path' }
  }

  const absFrom = resolveMediaAbsolute(fromRel)
  if (!absFrom) return { ok: false, reason: 'Source file not found' }

  if (fromRel === toRel) {
    return { ok: true, path: fromRel }
  }

  const dataRoot = requireDataRoot()
  const absTo = join(dataRoot, ...toRel.split('/'))
  const absMedia = join(dataRoot, 'media')
  if (!absTo.startsWith(absMedia + sep) && absTo !== absMedia) {
    return { ok: false, reason: 'Destination escapes media/' }
  }

  if (existsSync(absTo)) {
    return { ok: false, reason: 'Destination already exists' }
  }

  try {
    mkdirSync(dirname(absTo), { recursive: true })
    renameSync(absFrom, absTo)
    return { ok: true, path: toRel }
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'Move failed'
    }
  }
}
