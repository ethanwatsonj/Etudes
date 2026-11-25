import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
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
  Pause,
  Play,
  Repeat,
  Search,
  Square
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

interface MillerColumn {
  path: string
  entries: MediaEntry[]
  /** Selected entry path within this column (folder or file). */
  selected: string | null
}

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

function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const whole = Math.floor(seconds)
  const m = Math.floor(whole / 60)
  const s = whole % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function AudioPreview({
  url,
  name
}: {
  url: string
  name: string
}): React.JSX.Element {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState(false)
  const [loop, setLoop] = useState(false)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(0)
  const [scrubbing, setScrubbing] = useState(false)
  const scrubbingRef = useRef(false)
  const loopToggleId = useId()
  const seekId = useId()

  useEffect(() => {
    setPlaying(false)
    setLoop(false)
    setCurrent(0)
    setDuration(0)
    setScrubbing(false)
    scrubbingRef.current = false
    const el = audioRef.current
    if (el) {
      el.pause()
      el.currentTime = 0
      el.loop = false
    }
  }, [url])

  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    el.loop = loop
  }, [loop])

  const play = (): void => {
    const el = audioRef.current
    if (!el) return
    void el.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
  }

  const pause = (): void => {
    const el = audioRef.current
    if (!el) return
    el.pause()
    setPlaying(false)
  }

  const stop = (): void => {
    const el = audioRef.current
    if (!el) return
    el.pause()
    el.currentTime = 0
    setCurrent(0)
    setPlaying(false)
  }

  const seekTo = (value: number): void => {
    const el = audioRef.current
    if (!el) return
    const next = Math.min(duration || el.duration || 0, Math.max(0, value))
    el.currentTime = next
    setCurrent(next)
  }

  const max = duration > 0 ? duration : 0

  return (
    <div className="flex flex-col gap-4 rounded-xl bg-muted/25 px-4 py-5">
      <div className="flex items-center gap-3">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-background/80 ring-1 ring-border/60">
          <FileAudio className="size-6 text-muted-foreground" strokeWidth={1.5} aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium" title={name}>
            {name}
          </p>
          <p className="text-[11px] text-muted-foreground">Audio</p>
        </div>
      </div>

      <audio
        ref={audioRef}
        src={url}
        preload="metadata"
        className="hidden"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration
          setDuration(Number.isFinite(d) ? d : 0)
        }}
        onDurationChange={(e) => {
          const d = e.currentTarget.duration
          setDuration(Number.isFinite(d) ? d : 0)
        }}
        onTimeUpdate={(e) => {
          if (scrubbingRef.current) return
          setCurrent(e.currentTarget.currentTime)
        }}
        onEnded={() => {
          if (!loop) {
            setPlaying(false)
            setCurrent(0)
          }
        }}
      />

      <div className="space-y-1.5">
        <label htmlFor={seekId} className="sr-only">
          Seek
        </label>
        <input
          id={seekId}
          type="range"
          min={0}
          max={max || 0}
          step={0.1}
          value={Math.min(current, max || 0)}
          disabled={max <= 0}
          className={cn(
            'h-1.5 w-full cursor-pointer appearance-none rounded-full bg-muted accent-[#8ECCFA]',
            'disabled:cursor-default disabled:opacity-50'
          )}
          aria-valuemin={0}
          aria-valuemax={Math.round(max)}
          aria-valuenow={Math.round(current)}
          aria-valuetext={`${formatAudioTime(current)} of ${formatAudioTime(max)}`}
          onPointerDown={() => {
            scrubbingRef.current = true
            setScrubbing(true)
          }}
          onPointerUp={(e) => {
            scrubbingRef.current = false
            setScrubbing(false)
            seekTo(Number(e.currentTarget.value))
          }}
          onPointerCancel={(e) => {
            scrubbingRef.current = false
            setScrubbing(false)
            seekTo(Number(e.currentTarget.value))
          }}
          onChange={(e) => {
            const v = Number(e.target.value)
            setCurrent(v)
            if (!scrubbing) seekTo(v)
          }}
        />
        <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-muted-foreground">
          <span>{formatAudioTime(current)}</span>
          <span>{formatAudioTime(max)}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {playing ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-9 cursor-pointer gap-1.5 rounded-lg px-3"
            onClick={pause}
            aria-label="Pause"
          >
            <Pause className="size-3.5" strokeWidth={2} aria-hidden />
            Pause
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            className="h-9 cursor-pointer gap-1.5 rounded-lg px-3"
            onClick={play}
            aria-label="Play"
          >
            <Play className="size-3.5" strokeWidth={2} aria-hidden />
            Play
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-9 cursor-pointer gap-1.5 rounded-lg px-3"
          onClick={stop}
          aria-label="Stop"
        >
          <Square className="size-3" strokeWidth={2} aria-hidden />
          Stop
        </Button>
        <button
          type="button"
          id={loopToggleId}
          aria-pressed={loop}
          aria-label="Loop"
          className={cn(
            'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm transition-colors',
            loop
              ? 'bg-[#8ECCFA]/25 font-medium text-foreground'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          )}
          onClick={() => setLoop((v) => !v)}
        >
          <Repeat className="size-3.5" strokeWidth={2} aria-hidden />
          Loop
        </button>
      </div>
    </div>
  )
}

function PreviewPane({
  item,
  ensuring,
  ensureError,
  onEnsure,
  onOpenFolder
}: {
  item: MediaEntry | null
  ensuring: boolean
  ensureError: string | null
  onEnsure: () => void
  onOpenFolder: (path: string) => void
}): React.JSX.Element {
  if (!item) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
        <p className="text-sm text-muted-foreground">Select a file to preview</p>
      </div>
    )
  }

  if (item.kind === 'folder') {
    return (
      <div className="flex h-full flex-col justify-between gap-4 p-4">
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border/80 px-6 py-10 text-center">
          <FolderOpen className="size-10 text-muted-foreground" strokeWidth={1.5} aria-hidden />
          <p className="text-sm font-medium">{item.name}</p>
          <p className="text-[13px] text-muted-foreground">Folder</p>
        </div>
        <Button
          type="button"
          className="h-9 w-full cursor-pointer rounded-lg"
          onClick={() => onOpenFolder(item.path)}
        >
          Open
        </Button>
      </div>
    )
  }

  if (item.cloud === 'cloud' && !item.url) {
    return (
      <div className="flex h-full flex-col justify-between gap-4 p-4">
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border/80 px-6 py-10 text-center">
          <Cloud className="size-10 text-muted-foreground" strokeWidth={1.5} aria-hidden />
          <p className="text-sm text-muted-foreground">Cloud only — download to preview</p>
          {ensureError ? <p className="text-sm text-destructive">{ensureError}</p> : null}
        </div>
        <Button
          type="button"
          className="h-9 w-full cursor-pointer rounded-lg"
          onClick={onEnsure}
          disabled={ensuring}
        >
          {ensuring ? 'Downloading…' : 'Download & preview'}
        </Button>
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-auto p-4">
      {item.kind === 'image' && item.url ? (
        <img
          src={item.url}
          alt={item.name}
          className="max-h-[min(48vh,380px)] w-full rounded-xl bg-muted/30 object-contain"
        />
      ) : null}
      {item.kind === 'audio' && item.url ? <AudioPreview url={item.url} name={item.name} /> : null}
      {item.kind === 'video' && item.url ? (
        <video
          controls
          src={item.url}
          className="max-h-[min(48vh,380px)] w-full rounded-xl bg-black"
        />
      ) : null}
      {!item.url ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border/80 px-6 py-10 text-center">
          <KindGlyph kind={item.kind} className="size-10" />
          <p className="text-sm text-muted-foreground">Preview unavailable</p>
          {ensureError ? <p className="text-sm text-destructive">{ensureError}</p> : null}
        </div>
      ) : null}

      <div className="mt-auto space-y-1.5 border-t border-border/60 pt-3">
        <p className="truncate text-sm font-medium" title={item.name}>
          {item.name}
        </p>
        <p className="break-all font-mono text-[11px] text-muted-foreground">{item.path}</p>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <CloudBadge cloud={item.cloud} />
          <span>
            {item.kind} · {formatBytes(item.size)}
          </span>
        </div>
      </div>
    </div>
  )
}

async function loadColumn(
  path: string,
  filter: MediaFilter,
  query: string
): Promise<{ path: string; entries: MediaEntry[]; root: string; breadcrumbs: MediaBrowseResult['breadcrumbs'] }> {
  const result = await window.etudes.mediaBrowse({ path, filter, query })
  return {
    path: result.relativePath,
    entries: result.entries,
    root: result.root,
    breadcrumbs: result.breadcrumbs
  }
}

export function MediaView(): React.JSX.Element {
  const electron = isElectron()
  const searchRef = useRef<HTMLInputElement>(null)
  const millerRef = useRef<HTMLDivElement>(null)

  const [filter, setFilter] = useState<MediaFilter>('all')
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [columns, setColumns] = useState<MillerColumn[]>([{ path: '', entries: [], selected: null }])
  const [rootLabel, setRootLabel] = useState('iCloud Drive')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [ensuring, setEnsuring] = useState(false)
  const [ensureError, setEnsureError] = useState<string | null>(null)

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(query.trim()), 120)
    return () => window.clearTimeout(t)
  }, [query])

  const refreshRoot = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const first = await loadColumn('', filter, debouncedQuery)
      setRootLabel(first.root)
      // Filter / query resets the Miller stack to root (Finder-like).
      setColumns([{ path: '', entries: first.entries, selected: null }])
    } catch (err) {
      setColumns([{ path: '', entries: [], selected: null }])
      setError(err instanceof Error ? err.message : 'Could not browse')
    } finally {
      setLoading(false)
    }
  }, [filter, debouncedQuery])

  useEffect(() => {
    void refreshRoot()
  }, [refreshRoot])

  const selectedEntry = useMemo((): MediaEntry | null => {
    for (let i = columns.length - 1; i >= 0; i--) {
      const col = columns[i]
      if (!col?.selected) continue
      const found = col.entries.find((e) => e.path === col.selected)
      if (found) return found
    }
    return null
  }, [columns])

  useEffect(() => {
    setEnsureError(null)
  }, [selectedEntry?.path])

  useEffect(() => {
    const el = millerRef.current
    if (!el) return
    el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' })
  }, [columns.length])

  const openFolderInColumn = async (columnIndex: number, folder: MediaEntry): Promise<void> => {
    if (folder.kind !== 'folder') return
    setLoading(true)
    setError(null)
    try {
      const next = await loadColumn(folder.path, filter, debouncedQuery)
      setColumns((prev) => {
        const head = prev.slice(0, columnIndex + 1).map((col, i) =>
          i === columnIndex ? { ...col, selected: folder.path } : col
        )
        return [...head, { path: next.path, entries: next.entries, selected: null }]
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open folder')
    } finally {
      setLoading(false)
    }
  }

  const selectInColumn = (columnIndex: number, entry: MediaEntry): void => {
    if (entry.kind === 'folder') {
      void openFolderInColumn(columnIndex, entry)
      return
    }
    setColumns((prev) =>
      prev.slice(0, columnIndex + 1).map((col, i) =>
        i === columnIndex ? { ...col, selected: entry.path } : col
      )
    )
    if (entry.cloud === 'cloud' && !entry.url) {
      void ensurePath(entry.path)
    }
  }

  const ensurePath = async (path: string): Promise<void> => {
    setEnsuring(true)
    setEnsureError(null)
    try {
      const result = await window.etudes.mediaEnsure(path)
      if (!result.ok) {
        setEnsureError(result.reason ?? 'Download failed')
        return
      }
      setColumns((prev) =>
        prev.map((col) => ({
          ...col,
          entries: col.entries.map((row) =>
            row.path === path
              ? { ...row, cloud: result.cloud, url: result.url ?? row.url }
              : row
          )
        }))
      )
    } catch (err) {
      setEnsureError(err instanceof Error ? err.message : 'Download failed')
    } finally {
      setEnsuring(false)
    }
  }

  const revealTarget = selectedEntry?.path || columns[columns.length - 1]?.path || ''

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      {/* Finder-like toolbar */}
      <header className="flex shrink-0 flex-col gap-3 border-b border-border px-4 py-3 md:flex-row md:items-center md:gap-4 md:px-5">
        <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <p className="shrink-0 truncate text-sm font-semibold tracking-tight" title={rootLabel}>
            Media
          </p>
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
              strokeWidth={1.75}
              aria-hidden
            />
            <Input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by name…"
              className="h-9 border-border/70 bg-muted/30 pl-8 text-[13px] shadow-none"
              aria-label="Filter files"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Media type">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={filter === item.id}
              className={cn(
                'h-8 cursor-pointer rounded-md px-2.5 text-[13px] transition-colors',
                filter === item.id
                  ? 'bg-muted font-medium text-foreground'
                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
              )}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {electron ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 cursor-pointer gap-1.5 rounded-md px-2.5 text-[13px]"
            onClick={() => void window.etudes.mediaReveal(revealTarget)}
          >
            <FolderOpen className="size-3.5" strokeWidth={1.75} aria-hidden />
            Show in Finder
          </Button>
        ) : null}
      </header>

      {error ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
          <p className="text-sm text-destructive">{error}</p>
          <p className="max-w-sm text-[13px] text-muted-foreground">
            Set an iCloud Drive folder in Settings if the default path is missing.
          </p>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* Miller columns */}
          <div
            ref={millerRef}
            className="flex min-h-0 min-w-0 flex-1 overflow-x-auto overflow-y-hidden border-b border-border md:border-b-0 md:border-r"
            role="navigation"
            aria-label="Folders"
          >
            {columns.map((col, columnIndex) => (
              <div
                key={`${col.path || 'root'}-${columnIndex}`}
                className={cn(
                  'flex h-full w-[min(100%,16.5rem)] shrink-0 flex-col border-r border-border/70 bg-background',
                  'last:border-r-0'
                )}
              >
                <div className="shrink-0 truncate border-b border-border/50 px-3 py-2 text-[11px] font-medium text-muted-foreground">
                  {columnIndex === 0 ? 'iCloud Drive' : col.path.split('/').pop()}
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto" role="listbox" aria-label="Column">
                  {loading && columnIndex === columns.length - 1 && col.entries.length === 0 ? (
                    <p className="px-3 py-4 text-[13px] text-muted-foreground">Loading…</p>
                  ) : col.entries.length === 0 ? (
                    <p className="px-3 py-4 text-[13px] text-muted-foreground">Empty</p>
                  ) : (
                    col.entries.map((entry) => {
                      const active = col.selected === entry.path
                      return (
                        <button
                          key={entry.path}
                          type="button"
                          role="option"
                          aria-selected={active}
                          className={cn(
                            'flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left transition-colors',
                            active
                              ? 'bg-[#8ECCFA]/22 text-foreground'
                              : 'hover:bg-muted/50'
                          )}
                          onClick={() => selectInColumn(columnIndex, entry)}
                          onDoubleClick={() => {
                            if (entry.kind === 'folder') void openFolderInColumn(columnIndex, entry)
                            else if (electron) void window.etudes.mediaReveal(entry.path)
                          }}
                        >
                          <KindGlyph kind={entry.kind} className="size-3.5" />
                          <span className="min-w-0 flex-1 truncate text-[13px] leading-snug">
                            {entry.name}
                          </span>
                          {entry.kind === 'folder' ? (
                            <ChevronRight
                              className="size-3.5 shrink-0 text-muted-foreground/70"
                              strokeWidth={1.75}
                              aria-hidden
                            />
                          ) : null}
                        </button>
                      )
                    })
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Preview / inspector */}
          <aside className="flex h-[42vh] shrink-0 flex-col bg-secondary/20 md:h-auto md:w-[22rem]">
            <div className="shrink-0 border-b border-border/60 px-4 py-2 text-[11px] font-medium text-muted-foreground">
              Preview
            </div>
            <div className="min-h-0 flex-1">
              <PreviewPane
                item={selectedEntry}
                ensuring={ensuring}
                ensureError={ensureError}
                onEnsure={() => {
                  if (selectedEntry) void ensurePath(selectedEntry.path)
                }}
                onOpenFolder={(path) => {
                  const last = columns.length - 1
                  const folder = columns[last]?.entries.find((e) => e.path === path)
                  if (folder) void openFolderInColumn(last, folder)
                }}
              />
            </div>
            {!electron ? (
              <p className="shrink-0 border-t border-border/60 px-4 py-2 text-[11px] leading-relaxed text-muted-foreground">
                Web uses a mock tree — Electron sees real iCloud Drive.
              </p>
            ) : null}
          </aside>
        </div>
      )}
    </div>
  )
}
