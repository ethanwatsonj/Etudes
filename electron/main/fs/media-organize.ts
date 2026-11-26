import { existsSync, mkdirSync, readdirSync, renameSync, statSync } from 'fs'
import { basename, dirname, extname, join, sep } from 'path'
import {
  heuristicMediaOrganizeEntry,
  parentMediaFolder,
  parseAiMediaOrganize
} from '../../../src/lib/media-organize'
import type { MediaEntry, MediaOrganizeSuggestion } from '../../../src/types/media'
import { completeAi, getAiAvailability } from '../ai/provider'
import {
  getICloudRoot,
  kindForExtension,
  resolveICloudAbsolute
} from './media-io'

function normalizeRel(path: string): string {
  return path.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '')
}

function buildEntry(relativePath: string): MediaEntry | null {
  const rel = normalizeRel(relativePath)
  const abs = resolveICloudAbsolute(rel)
  if (!abs) return null
  let st
  try {
    st = statSync(abs)
  } catch {
    return null
  }
  if (!st.isFile()) return null
  const name = basename(rel)
  const kind = kindForExtension(extname(name))
  if (!kind) return null
  return {
    path: rel,
    name,
    kind,
    size: st.size,
    mtime: st.mtime.toISOString(),
    cloud: 'local'
  }
}

/** Sibling + nearby paths for collision checks (same parent folder). */
function nearbyPaths(relativePath: string): string[] {
  const parent = parentMediaFolder(normalizeRel(relativePath))
  let dir: string | null = null
  try {
    dir = parent ? resolveICloudAbsolute(parent) : getICloudRoot()
  } catch {
    dir = null
  }
  if (!dir || !existsSync(dir)) return []
  try {
    return readdirSync(dir)
      .filter((name) => !name.startsWith('.'))
      .map((name) => (parent ? `${parent}/${name}` : name))
  } catch {
    return []
  }
}

/**
 * Propose a rename and/or folder move for one iCloud Drive media file.
 * Never writes until applyOrganize. Never suggests deletion.
 */
export async function suggestOrganize(
  relativePath: string
): Promise<MediaOrganizeSuggestion | null> {
  const entry = buildEntry(relativePath)
  if (!entry) return null

  const paths = nearbyPaths(entry.path)
  const availability = getAiAvailability()
  if (availability.hasKey && availability.providerReady) {
    const result = await completeAi({
      system:
        'You organize personal media files in iCloud Drive. Reply with ONLY compact JSON — no markdown. Never suggest deleting or trashing files.',
      prompt: `Suggest a tidy filename and optional folder for this media file.
Return ONLY compact JSON: {"name":"short-filename-without-extension","folder":"optional/relative/folder under Drive root (omit to keep current folder)","rationale":"one sentence"}.
Prefer kebab-case names. Do not suggest delete, trash, or overwrite.

path: ${entry.path}
name: ${entry.name}
kind: ${entry.kind}
size: ${entry.size}
mtime: ${entry.mtime}`
    })
    if (result?.text) {
      const parsed = parseAiMediaOrganize(result.text, entry, paths)
      if (parsed) return parsed
    }
  }

  return heuristicMediaOrganizeEntry(entry, paths)
}

/**
 * Apply a confirmed rename/move under the iCloud root.
 * HARD RULE: never deletes — only renameSync into a non-existing destination.
 */
export function applyOrganize(
  suggestion: MediaOrganizeSuggestion
): { ok: true; path: string } | { ok: false; reason: string } {
  if (!suggestion?.path || !suggestion?.suggestedPath) {
    return { ok: false, reason: 'Invalid suggestion' }
  }

  const fromRel = normalizeRel(suggestion.path)
  const toRel = normalizeRel(suggestion.suggestedPath)

  if (fromRel.includes('..') || toRel.includes('..')) {
    return { ok: false, reason: 'Invalid path' }
  }
  if (!fromRel || !toRel) {
    return { ok: false, reason: 'Invalid path' }
  }

  const absFrom = resolveICloudAbsolute(fromRel)
  if (!absFrom) return { ok: false, reason: 'Source file not found' }

  let root: string
  try {
    root = getICloudRoot()
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : 'iCloud root missing' }
  }

  const absTo = join(root, ...toRel.split('/'))
  const resolvedTo = absTo
  if (resolvedTo !== root && !resolvedTo.startsWith(root + sep)) {
    return { ok: false, reason: 'Destination escapes iCloud Drive root' }
  }

  if (fromRel === toRel) {
    return { ok: true, path: fromRel }
  }

  if (existsSync(absTo)) {
    return { ok: false, reason: 'Destination already exists — will not overwrite' }
  }

  try {
    mkdirSync(dirname(absTo), { recursive: true })
    // rename only — never unlink / trash / overwrite.
    renameSync(absFrom, absTo)
    return { ok: true, path: toRel }
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'Rename failed'
    }
  }
}
