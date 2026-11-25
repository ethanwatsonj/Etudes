/** Browse-only media library under `{dataRoot}/media/`. AI organize is later (ETU-7). */

export type MediaKind = 'image' | 'audio' | 'video'

export type MediaFilter = 'all' | MediaKind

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
