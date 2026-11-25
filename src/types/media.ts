/** Media library under `{dataRoot}/media/` — browse + propose-only AI organize. */

export type MediaKind = 'image' | 'audio' | 'video'

export type MediaFilter = 'all' | MediaKind

export type MediaOrganizeProvider = 'ai' | 'heuristic'

export interface MediaItem {
  /** Relative path from data root, posix-style (e.g. `media/images/shot.jpg`). */
  path: string
  name: string
  kind: MediaKind
  size: number
  mtime: string
  /** Privileged custom-protocol URL for preview (`etudes-media://…`), or mock data URL in browser. */
  url: string
}

export interface MediaListResult {
  rootRelative: string
  items: MediaItem[]
}

/**
 * Grabbit-like organize proposal. Never applied until the user Accepts.
 * `suggestedPath` is the full relative destination under `media/`.
 */
export interface MediaOrganizeSuggestion {
  /** Current relative path from data root. */
  path: string
  suggestedName: string
  /** Destination folder relative to data root, e.g. `media/images` or `media/images/trip`. */
  suggestedFolder: string
  /** Full proposed relative path including filename. */
  suggestedPath: string
  rationale?: string
  provider: MediaOrganizeProvider
}

export type MediaOrganizeApplyResult =
  | { ok: true; path: string }
  | { ok: false; reason: string }
