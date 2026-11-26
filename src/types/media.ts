/** iCloud Drive media browser — folder browse + type filters + cloud-only awareness. */

export type MediaKind = 'image' | 'audio' | 'video'

export type MediaFilter = 'all' | MediaKind

/** Local materialization state for an iCloud File Provider item. */
export type CloudPresence = 'local' | 'cloud' | 'unknown'

export type MediaOrganizeProvider = 'ai' | 'heuristic'

export type MediaEntryKind = 'folder' | MediaKind

export interface MediaEntry {
  /** Relative path from the configured iCloud root, posix-style. */
  path: string
  name: string
  kind: MediaEntryKind
  size: number
  mtime: string
  cloud: CloudPresence
  /**
   * Preview URL for media files (`etudes-media://…` in Electron, data URL in browser).
   * Omitted for folders and for cloud-only files until `mediaEnsure`.
   */
  url?: string
}

/** @deprecated Prefer MediaEntry — kept for organize helpers that still use data-root media/. */
export interface MediaItem {
  path: string
  name: string
  kind: MediaKind
  size: number
  mtime: string
  url: string
}

export interface MediaBrowseResult {
  /** Absolute iCloud root path (or mock label on web). */
  root: string
  /** Current folder relative to root ('' = root). */
  relativePath: string
  breadcrumbs: { name: string; path: string }[]
  entries: MediaEntry[]
}

/** Flat list under legacy `{dataRoot}/media/` — still used by organize suggest. */
export interface MediaListResult {
  rootRelative: string
  items: MediaItem[]
}

export interface MediaEnsureResult {
  ok: boolean
  path: string
  cloud: CloudPresence
  url?: string
  reason?: string
}

export interface MediaRootInfo {
  root: string
  defaultRoot: string
  /** True when prefs override the default CloudDocs path. */
  configured: boolean
}

/**
 * Grabbit-like rename / organize proposal for a file under the iCloud Drive root.
 * Never applied until Accept. Suggestions never include delete/trash.
 */
export interface MediaOrganizeSuggestion {
  path: string
  suggestedName: string
  suggestedFolder: string
  suggestedPath: string
  rationale?: string
  provider: MediaOrganizeProvider
}

export type MediaOrganizeApplyResult =
  | { ok: true; path: string }
  | { ok: false; reason: string }

export interface MediaBrowseInput {
  path?: string
  filter?: MediaFilter
  /** Case-insensitive name filter (Raycast-style). */
  query?: string
}
