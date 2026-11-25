import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronRight,
  Cloud,
  CloudOff,
  FileAudio,
  FileVideo,
  Folder,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  Search
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { isElectron } from '@/lib/platform'
import { cn } from '@/lib/utils'
import type {
  CloudPresence,
  MediaBrowseResult,
  MediaEntry,
  MediaEntryKind,
  MediaFilter
} from '@/types/media'

const FILTERS: { id: MediaFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'image', label: 'Images' },
  { id: 'audio', label: 'Music' },
  { id: 'video', label: 'Videos' }
]

function formatBytes(size: number): string {
  if (size <= 0) return '—'
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

function KindGlyph({
  kind,
  className
}: {
  kind: MediaEntryKind
  className?: string
}): React.JSX.Element {
  const cls = cn('size-4 shrink-0 text-muted-foreground', className)
  if (kind === 'folder') return <Folder className={cls} strokeWidth={1.75} aria-hidden />
  if (kind === 'image') return <ImageIcon className={cls} strokeWidth={1.75} aria-hidden />
  if (kind === 'audio') return <FileAudio className={cls} strokeWidth={1.75} aria-hidden />
  return <FileVideo className={cls} strokeWidth={1.75} aria-hidden />
}

function CloudBadge({ cloud }: { cloud: CloudPresence }): React.JSX.Element | null {
  if (cloud === 'local') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground" title="On this Mac">
        <HardDrive className="size-3" strokeWidth={1.75} aria-hidden />
        Local
      </span>
    )
  }
  if (cloud === 'cloud') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground" title="iCloud only">
        <Cloud className="size-3" strokeWidth={1.75} aria-hidden />
        Cloud
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground" title="Status unknown">
      <CloudOff className="size-3" strokeWidth={1.75} aria-hidden />
    </span>
  )
}

function PreviewPane({
  item,
  ensuring,
  ensureError,
  onEnsure
}: {
  item: MediaEntry
  ensuring: boolean
  ensureError: string | null
  onEnsure: () => void
}): React.JSX.Element {
  if (item.kind === 'folder') {
    return (
      <div className="flex flex-col items-center gap-3 rounded-md border border-dashed border-border bg-muted/20 px-6 py-10 text-center">
        <FolderOpen className="size-10 text-muted-foreground" strokeWidth={1.5} aria-hidden />
        <p className="text-sm text-muted-foreground">Open folder to browse</p>
      </div>
    )
  }

  if (item.cloud === 'cloud' && !item.url) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-md border border-dashed border-border bg-muted/20 px-6 py-10 text-center">
        <Cloud className="size-10 text-muted-foreground" strokeWidth={1.5} aria-hidden />
        <p className="text-sm text-muted-foreground">Cloud only — download to preview</p>
        <Button className="min-h-11 md:min-h-10" onClick={onEnsure} disabled={ensuring}>
          {ensuring ? 'Downloading…' : 'Download & preview'}
        </Button>
        {ensureError ? <p className="text-sm text-destructive">{ensureError}</p> : null}
      </div>
    )
  }

  if (item.kind === 'image' && item.url) {
    return (
      <img
        src={item.url}
        alt={item.name}
        className="max-h-[min(52vh,420px)] w-full rounded-md bg-muted/30 object-contain"
      />
    )
  }
  if (item.kind === 'audio' && item.url) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-md border border-border bg-card p-6">
        <KindGlyph kind="audio" className="size-10" />
        <audio controls src={item.url} className="w-full max-w-md" />
      </div>
    )
  }
  if (item.kind === 'video' && item.url) {
    return (
      <video
        controls
        src={item.url}
        className="max-h-[min(52vh,420px)] w-full rounded-md bg-black"
      />
    )
  }

  return (
    <div className="flex flex-col items-center gap-3 rounded-md border border-dashed border-border bg-muted/20 px-6 py-10 text-center">
      <KindGlyph kind={item.kind} className="size-10" />
      <p className="text-sm text-muted-foreground">Preview unavailable</p>
      {ensureError ? <p className="text-sm text-destructive">{ensureError}</p> : null}
    </div>
  )
}

export function MediaView(): React.JSX.Element {
  const electron = isElectron()
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const [filter, setFilter] = useState<MediaFilter>('all')
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [relativePath, setRelativePath] = useState('')
  const [browse, setBrowse] = useState<MediaBrowseResult | null>(null)
  const [selectedPath, setSelectedPath] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [ensuring, setEnsuring] = useState(false)
  const [ensureError, setEnsureError] = useState<string | null>(null)
  const [focusIndex, setFocusIndex] = useState(0)

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(query.trim()), 120)
    return () => window.clearTimeout(t)
  }, [query])

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await window.etudes.mediaBrowse({
        path: relativePath,
        filter,
        query: debouncedQuery
      })
      setBrowse(result)
      setSelectedPath((prev) => {
        if (prev && result.entries.some((e) => e.path === prev)) return prev
        return result.entries[0]?.path ?? null
      })
      setFocusIndex(0)
    } catch (err) {
      setBrowse(null)
      setError(err instanceof Error ? err.message : 'Could not browse')
    } finally {
      setLoading(false)
    }
  }, [relativePath, filter, debouncedQuery])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const entries = browse?.entries ?? []
  const selected = useMemo(
    () => entries.find((item) => item.path === selectedPath) ?? null,
    [entries, selectedPath]
  )

  useEffect(() => {
    setEnsureError(null)
  }, [selectedPath])

  const openFolder = (path: string): void => {
    setRelativePath(path)
    setQuery('')
    setSelectedPath(null)
  }

  const goUp = (): void => {
    if (!relativePath) return
    const parts = relativePath.split('/')
    parts.pop()
    openFolder(parts.join('/'))
  }

  const ensurePath = async (path: string): Promise<void> => {
    const entry = entries.find((e) => e.path === path)
    if (!entry || entry.kind === 'folder') return
    setEnsuring(true)
    setEnsureError(null)
    try {
      const result = await window.etudes.mediaEnsure(path)
      if (!result.ok) {
        setEnsureError(result.reason ?? 'Download failed')
        return
      }
      setBrowse((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          entries: prev.entries.map((row) =>
            row.path === path
              ? { ...row, cloud: result.cloud, url: result.url ?? row.url }
              : row
          )
        }
      })
    } catch (err) {
      setEnsureError(err instanceof Error ? err.message : 'Download failed')
    } finally {
      setEnsuring(false)
    }
  }

  const activateEntry = (entry: MediaEntry): void => {
    if (entry.kind === 'folder') {
      openFolder(entry.path)
      return
    }
    setSelectedPath(entry.path)
    if (entry.cloud === 'cloud' && !entry.url) {
      void ensurePath(entry.path)
    }
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null
      const typing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable

      if (event.key === '/' && !typing) {
        event.preventDefault()
        searchRef.current?.focus()
        searchRef.current?.select()
        return
      }

      if (event.key === 'Escape') {
        if (query) {
          setQuery('')
          return
        }
        if (document.activeElement === searchRef.current) {
          searchRef.current?.blur()
          return
        }
        goUp()
        return
      }

      if (typing && event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Enter') {
        return
      }

      if (event.key === 'Backspace' && !typing && relativePath) {
        event.preventDefault()
        goUp()
        return
      }

      if (entries.length === 0) return

      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setFocusIndex((i) => {
          const next = Math.min(i + 1, entries.length - 1)
          setSelectedPath(entries[next]?.path ?? null)
          return next
        })
        return
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault()
        setFocusIndex((i) => {
          const next = Math.max(i - 1, 0)
          setSelectedPath(entries[next]?.path ?? null)
          return next
        })
        return
      }
      if (event.key === 'Enter') {
        const entry = entries[focusIndex]
        if (!entry) return
        event.preventDefault()
        if (entry.kind === 'folder') openFolder(entry.path)
        else setSelectedPath(entry.path)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // goUp/openFolder are stable enough via relativePath; avoid stale entries
  }, [entries, focusIndex, query, relativePath])

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${focusIndex}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  }, [focusIndex])

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 md:gap-5 md:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-semibold tracking-tight">Media</h2>
        {electron ? (
          <Button
            variant="outline"
            className="min-h-11 w-full shrink-0 sm:w-auto md:min-h-10"
            onClick={() => {
              if (selected) void window.etudes.mediaReveal(selected.path)
              else if (browse) void window.etudes.mediaReveal(browse.relativePath)
            }}
            disabled={!browse}
          >
            <FolderOpen className="size-4" strokeWidth={1.75} aria-hidden />
            Show in Finder
          </Button>
        ) : null}
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          strokeWidth={1.75}
          aria-hidden
        />
        <Input
          ref={searchRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter by name…"
          className="min-h-11 pl-9 md:min-h-10"
          aria-label="Filter files"
        />
      </div>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Media type">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={filter === item.id}
            className={cn(
              'cursor-pointer rounded-md px-3 py-2 text-sm transition-colors',
              'min-h-10 md:min-h-9',
              filter === item.id
                ? 'bg-muted text-foreground'
                : 'bg-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground'
            )}
            onClick={() => setFilter(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {browse ? (
        <nav
          className="flex flex-wrap items-center gap-0.5 text-sm text-muted-foreground"
          aria-label="Path"
        >
          {browse.breadcrumbs.map((crumb, index) => {
            const last = index === browse.breadcrumbs.length - 1
            return (
              <span key={crumb.path || 'root'} className="inline-flex items-center gap-0.5">
                {index > 0 ? (
                  <ChevronRight className="size-3.5 shrink-0 opacity-60" strokeWidth={1.75} aria-hidden />
                ) : null}
                <button
                  type="button"
                  className={cn(
                    'cursor-pointer rounded-sm px-1.5 py-0.5 transition-colors',
                    last
                      ? 'font-medium text-foreground'
                      : 'hover:bg-muted hover:text-foreground'
                  )}
                  onClick={() => openFolder(crumb.path)}
                  disabled={last}
                >
                  {crumb.name}
                </button>
              </span>
            )
          })}
        </nav>
      ) : null}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : error ? (
        <div className="rounded-md border border-dashed border-border px-6 py-10 text-center">
          <p className="text-sm text-destructive">{error}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Set an iCloud Drive folder in Settings if the default path is missing.
          </p>
        </div>
      ) : entries.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-md border border-dashed border-border px-6 py-14 text-center">
          <Folder className="size-10 text-muted-foreground" strokeWidth={1.5} aria-hidden />
          <p className="text-sm font-medium">Nothing here</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            {debouncedQuery
              ? 'No matches in this folder.'
              : filter === 'all'
                ? 'Empty folder.'
                : 'No matching media in this folder.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-6">
          <div
            ref={listRef}
            className="overflow-hidden rounded-md border border-border bg-card"
            role="listbox"
            aria-label="Files and folders"
          >
            {entries.map((entry, index) => {
              const active = entry.path === selectedPath
              const focused = index === focusIndex
              return (
                <button
                  key={entry.path}
                  type="button"
                  role="option"
                  aria-selected={active}
                  data-index={index}
                  className={cn(
                    'flex w-full cursor-pointer items-center gap-3 border-b border-border px-3 py-2.5 text-left last:border-b-0',
                    'transition-colors',
                    active || focused ? 'bg-muted/50' : 'hover:bg-muted/30'
                  )}
                  onClick={() => {
                    setFocusIndex(index)
                    setSelectedPath(entry.path)
                  }}
                  onDoubleClick={() => activateEntry(entry)}
                >
                  <KindGlyph kind={entry.kind} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium leading-snug">{entry.name}</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <CloudBadge cloud={entry.cloud} />
                      {entry.kind !== 'folder' ? (
                        <span className="text-[11px] text-muted-foreground">
                          {formatBytes(entry.size)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  {entry.kind === 'folder' ? (
                    <ChevronRight
                      className="size-4 shrink-0 text-muted-foreground"
                      strokeWidth={1.75}
                      aria-hidden
                    />
                  ) : null}
                </button>
              )
            })}
          </div>

          <aside className="min-w-0 space-y-4 rounded-md border border-border bg-card p-4">
            {selected ? (
              <>
                <PreviewPane
                  item={selected}
                  ensuring={ensuring}
                  ensureError={ensureError}
                  onEnsure={() => void ensurePath(selected.path)}
                />
                <div className="space-y-1">
                  <p className="truncate text-sm font-medium" title={selected.name}>
                    {selected.name}
                  </p>
                  <p className="break-all font-mono text-[11px] text-muted-foreground">
                    {selected.path || 'iCloud Drive'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <CloudBadge cloud={selected.cloud} />
                    {selected.kind !== 'folder' ? (
                      <span>
                        {selected.kind} · {formatBytes(selected.size)}
                      </span>
                    ) : (
                      <span>folder</span>
                    )}
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  {selected.kind === 'folder' ? (
                    <Button
                      className="min-h-11 w-full md:min-h-10"
                      onClick={() => openFolder(selected.path)}
                    >
                      Open folder
                    </Button>
                  ) : selected.cloud === 'cloud' && !selected.url ? (
                    <Button
                      className="min-h-11 w-full md:min-h-10"
                      onClick={() => void ensurePath(selected.path)}
                      disabled={ensuring}
                    >
                      {ensuring ? 'Downloading…' : 'Download & preview'}
                    </Button>
                  ) : null}
                  {electron ? (
                    <Button
                      variant="secondary"
                      className="min-h-11 w-full md:min-h-10"
                      onClick={() => void window.etudes.mediaReveal(selected.path)}
                    >
                      Show in Finder
                    </Button>
                  ) : (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Web preview uses a mock iCloud tree — Electron sees real Drive.
                    </p>
                  )}
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Select a file to preview.</p>
            )}
          </aside>
        </div>
      )}
    </div>
  )
}
