import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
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
  Sparkles,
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
  MediaFilter,
  MediaOrganizeSuggestion
} from '@/types/media'

const FILTERS: { id: MediaFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'image', label: 'Images' },
  { id: 'audio', label: 'Music' },
  { id: 'video', label: 'Videos' }
]

/** Name A–Z, or file size (largest/smallest first). Folders always lead. */
type MediaSort = 'name' | 'size-desc' | 'size-asc'

interface MillerColumn {
  path: string
  entries: MediaEntry[]
  /** Selected entry path within this column (folder or file). */
  selected: string | null
}

function compareMediaEntries(a: MediaEntry, b: MediaEntry, sort: MediaSort): number {
  if (a.kind === 'folder' && b.kind !== 'folder') return -1
  if (a.kind !== 'folder' && b.kind === 'folder') return 1
  if (sort === 'size-desc' && a.size !== b.size) return b.size - a.size
  if (sort === 'size-asc' && a.size !== b.size) return a.size - b.size
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
}

function sortMediaEntries(entries: MediaEntry[], sort: MediaSort): MediaEntry[] {
  return [...entries].sort((a, b) => compareMediaEntries(a, b, sort))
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
  const seekRef = useRef<HTMLInputElement | null>(null)
  const elapsedRef = useRef<HTMLSpanElement | null>(null)
  const durationLabelRef = useRef<HTMLSpanElement | null>(null)
  const scrubbingRef = useRef(false)
  const durationRef = useRef(0)
  const rafRef = useRef<number | 0>(0)
  const [playing, setPlaying] = useState(false)
  const [loop, setLoop] = useState(false)
  const [ready, setReady] = useState(false)
  const loopToggleId = useId()
  const seekId = useId()

  const paintTimeline = useCallback((seconds: number, total: number) => {
    const seek = seekRef.current
    const elapsed = elapsedRef.current
    const totalLabel = durationLabelRef.current
    if (seek && !scrubbingRef.current) {
      const max = total > 0 ? total : 0
      if (seek.max !== String(max)) seek.max = String(max)
      seek.value = String(Math.min(seconds, max || 0))
      seek.disabled = max <= 0
    }
    if (elapsed) elapsed.textContent = formatAudioTime(seconds)
    if (totalLabel) totalLabel.textContent = formatAudioTime(total)
  }, [])

  const stopRaf = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = 0
    }
  }, [])

  const startRaf = useCallback(() => {
    stopRaf()
    const tick = (): void => {
      const el = audioRef.current
      if (el && !scrubbingRef.current) {
        paintTimeline(el.currentTime, durationRef.current || el.duration || 0)
      }
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
  }, [paintTimeline, stopRaf])

  // Bind src once per url via the element API — avoid JSX src churn remounting/seeking.
  useEffect(() => {
    const el = audioRef.current
    if (!el) return

    stopRaf()
    scrubbingRef.current = false
    durationRef.current = 0
    setPlaying(false)
    setLoop(false)
    setReady(false)
    paintTimeline(0, 0)

    el.pause()
    el.loop = false
    el.removeAttribute('src')
    el.src = url
    el.load()

    const onMeta = (): void => {
      const d = el.duration
      durationRef.current = Number.isFinite(d) ? d : 0
      setReady(durationRef.current > 0)
      paintTimeline(el.currentTime, durationRef.current)
    }
    const onPlay = (): void => {
      setPlaying(true)
      startRaf()
    }
    const onPause = (): void => {
      setPlaying(false)
      stopRaf()
      paintTimeline(el.currentTime, durationRef.current || el.duration || 0)
    }
    const onEnded = (): void => {
      if (el.loop) return
      setPlaying(false)
      stopRaf()
      paintTimeline(0, durationRef.current || el.duration || 0)
    }

    el.addEventListener('loadedmetadata', onMeta)
    el.addEventListener('durationchange', onMeta)
    el.addEventListener('play', onPlay)
    el.addEventListener('pause', onPause)
    el.addEventListener('ended', onEnded)

    return () => {
      stopRaf()
      el.removeEventListener('loadedmetadata', onMeta)
      el.removeEventListener('durationchange', onMeta)
      el.removeEventListener('play', onPlay)
      el.removeEventListener('pause', onPause)
      el.removeEventListener('ended', onEnded)
      el.pause()
      el.removeAttribute('src')
      el.load()
    }
  }, [url, paintTimeline, startRaf, stopRaf])

  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    el.loop = loop
  }, [loop])

  const play = (): void => {
    const el = audioRef.current
    if (!el) return
    void el.play().catch(() => setPlaying(false))
  }

  const pause = (): void => {
    audioRef.current?.pause()
  }

  const stop = (): void => {
    const el = audioRef.current
    if (!el) return
    el.pause()
    el.currentTime = 0
    paintTimeline(0, durationRef.current || el.duration || 0)
  }

  const commitSeek = (value: number): void => {
    const el = audioRef.current
    if (!el) return
    const total = durationRef.current || el.duration || 0
    const next = Math.min(total, Math.max(0, value))
    // Only write currentTime when it actually changes — avoids reload/seek races.
    if (Math.abs(el.currentTime - next) > 0.05) {
      el.currentTime = next
    }
    paintTimeline(next, total)
  }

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

      {/* src set in effect — keep element identity stable while playing */}
      <audio ref={audioRef} preload="metadata" className="hidden" />

      <div className="space-y-1.5">
        <label htmlFor={seekId} className="sr-only">
          Seek
        </label>
        <input
          ref={seekRef}
          id={seekId}
          type="range"
          min={0}
          max={0}
          step={0.25}
          defaultValue={0}
          disabled={!ready}
          className={cn(
            'h-1.5 w-full cursor-pointer appearance-none rounded-full bg-muted accent-[#8ECCFA]',
            'disabled:cursor-default disabled:opacity-50'
          )}
          onPointerDown={() => {
            scrubbingRef.current = true
          }}
          onPointerUp={(e) => {
            scrubbingRef.current = false
            commitSeek(Number(e.currentTarget.value))
          }}
          onPointerCancel={(e) => {
            scrubbingRef.current = false
            commitSeek(Number(e.currentTarget.value))
          }}
          onInput={(e) => {
            const v = Number(e.currentTarget.value)
            const total = durationRef.current
            if (elapsedRef.current) elapsedRef.current.textContent = formatAudioTime(v)
            // Live scrub preview only — seek commits on pointer up to avoid stutter.
            if (!scrubbingRef.current) commitSeek(v)
            else if (seekRef.current) seekRef.current.value = String(v)
            void total
          }}
          onChange={() => {
            /* handled in onInput; keep for a11y form semantics */
          }}
        />
        <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-muted-foreground">
          <span ref={elapsedRef}>0:00</span>
          <span ref={durationLabelRef}>0:00</span>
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
            disabled={!ready}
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

function OrganizeSuggestPanel({
  suggestion,
  busy,
  error,
  onAccept,
  onDismiss
}: {
  suggestion: MediaOrganizeSuggestion
  busy: boolean
  error: string | null
  onAccept: () => void
  onDismiss: () => void
}): React.JSX.Element {
  const renameOnly = suggestion.path === suggestion.suggestedPath
  return (
    <div className="space-y-3 rounded-xl border border-border/80 bg-background/80 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          Suggestion
        </p>
        <span className="text-[10px] text-muted-foreground">
          {suggestion.provider === 'ai' ? 'AI' : 'Heuristic'}
        </span>
      </div>
      <div className="space-y-2 text-[13px]">
        <div>
          <p className="text-[11px] text-muted-foreground">Rename</p>
          <p className="truncate font-medium" title={suggestion.suggestedName}>
            {suggestion.suggestedName}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Organize</p>
          <p className="break-all font-mono text-[11px] leading-snug text-foreground">
            {suggestion.suggestedPath}
          </p>
        </div>
        {suggestion.rationale ? (
          <p className="text-[12px] leading-snug text-muted-foreground">{suggestion.rationale}</p>
        ) : null}
        {renameOnly ? (
          <p className="text-[11px] text-muted-foreground">Path unchanged — name already tidy.</p>
        ) : null}
      </div>
      {error ? <p className="text-[12px] text-destructive">{error}</p> : null}
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          className="h-8 flex-1 cursor-pointer rounded-lg"
          disabled={busy}
          onClick={onAccept}
        >
          {busy ? 'Applying…' : 'Accept'}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-8 flex-1 cursor-pointer rounded-lg"
          disabled={busy}
          onClick={onDismiss}
        >
          Dismiss
        </Button>
      </div>
      <p className="text-[10px] leading-snug text-muted-foreground">
        Applies rename/move only after Accept. Never deletes.
      </p>
    </div>
  )
}

function PreviewPane({
  item,
  ensuring,
  ensureError,
  suggestion,
  suggestBusy,
  suggestError,
  applyBusy,
  applyError,
  onEnsure,
  onOpenFolder,
  onSuggest,
  onAcceptSuggest,
  onDismissSuggest
}: {
  item: MediaEntry | null
  ensuring: boolean
  ensureError: string | null
  suggestion: MediaOrganizeSuggestion | null
  suggestBusy: boolean
  suggestError: string | null
  applyBusy: boolean
  applyError: string | null
  onEnsure: () => void
  onOpenFolder: (path: string) => void
  onSuggest: () => void
  onAcceptSuggest: () => void
  onDismissSuggest: () => void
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
          className="max-h-[min(36vh,280px)] w-full rounded-xl bg-muted/30 object-contain"
        />
      ) : null}
      {item.kind === 'audio' && item.url ? (
        <AudioPreview key={item.url} url={item.url} name={item.name} />
      ) : null}
      {item.kind === 'video' && item.url ? (
        <video
          controls
          src={item.url}
          className="max-h-[min(36vh,280px)] w-full rounded-xl bg-black"
        />
      ) : null}
      {!item.url ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border/80 px-6 py-10 text-center">
          <KindGlyph kind={item.kind} className="size-10" />
          <p className="text-sm text-muted-foreground">Preview unavailable</p>
          {ensureError ? <p className="text-sm text-destructive">{ensureError}</p> : null}
        </div>
      ) : null}

      <div className="space-y-1.5 border-t border-border/60 pt-3">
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

      {suggestion ? (
        <OrganizeSuggestPanel
          suggestion={suggestion}
          busy={applyBusy}
          error={applyError}
          onAccept={onAcceptSuggest}
          onDismiss={onDismissSuggest}
        />
      ) : (
        <div className="mt-auto space-y-2">
          {suggestError ? <p className="text-[12px] text-destructive">{suggestError}</p> : null}
          <Button
            type="button"
            variant="secondary"
            className="h-9 w-full cursor-pointer gap-1.5 rounded-lg"
            disabled={suggestBusy}
            onClick={onSuggest}
          >
            <Sparkles className="size-3.5" strokeWidth={1.75} aria-hidden />
            {suggestBusy ? 'Thinking…' : 'Suggest rename / organize'}
          </Button>
        </div>
      )}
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

function parentFolderLabel(path: string): string {
  const idx = path.lastIndexOf('/')
  if (idx <= 0) return ''
  return path.slice(0, idx)
}

export function MediaView(): React.JSX.Element {
  const electron = isElectron()
  const searchRef = useRef<HTMLInputElement>(null)
  const millerRef = useRef<HTMLDivElement>(null)

  const [filter, setFilter] = useState<MediaFilter>('all')
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [sort, setSort] = useState<MediaSort>('size-desc')
  /** Current folder scope — type filters list under this path, not whole Drive. */
  const [folderPath, setFolderPath] = useState('')
  const folderPathRef = useRef('')
  const [columns, setColumns] = useState<MillerColumn[]>([{ path: '', entries: [], selected: null }])
  const [flatEntries, setFlatEntries] = useState<MediaEntry[]>([])
  const [flatSelected, setFlatSelected] = useState<string | null>(null)
  const [rootLabel, setRootLabel] = useState('iCloud Drive')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [ensuring, setEnsuring] = useState(false)
  const [ensureError, setEnsureError] = useState<string | null>(null)
  const [suggestion, setSuggestion] = useState<MediaOrganizeSuggestion | null>(null)
  const [suggestBusy, setSuggestBusy] = useState(false)
  const [suggestError, setSuggestError] = useState<string | null>(null)
  const [applyBusy, setApplyBusy] = useState(false)
  const [applyError, setApplyError] = useState<string | null>(null)

  const flatMode = filter !== 'all'
  const filterLabel = FILTERS.find((f) => f.id === filter)?.label ?? 'Media'
  const scopeLabel = folderPath ? folderPath.split('/').pop() || folderPath : 'iCloud Drive'

  const setScope = useCallback((path: string) => {
    folderPathRef.current = path
    setFolderPath(path)
  }, [])

  const sortedFlatEntries = useMemo(
    () => sortMediaEntries(flatEntries, sort),
    [flatEntries, sort]
  )

  const sortedColumns = useMemo(
    () => columns.map((col) => ({ ...col, entries: sortMediaEntries(col.entries, sort) })),
    [columns, sort]
  )

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(query.trim()), 120)
    return () => window.clearTimeout(t)
  }, [query])

  const refreshScoped = useCallback(async () => {
    setLoading(true)
    setError(null)
    const path = folderPathRef.current
    try {
      const first = await loadColumn(path, filter, debouncedQuery)
      setRootLabel(first.root)
      if (filter === 'all') {
        setFlatEntries([])
        setFlatSelected(null)
        // Re-enter All at the scoped folder (single column).
        setColumns([{ path: first.path, entries: first.entries, selected: null }])
      } else {
        setFlatEntries(first.entries)
        setFlatSelected(null)
      }
    } catch (err) {
      if (filter === 'all') {
        setColumns([{ path: '', entries: [], selected: null }])
      }
      setFlatEntries([])
      setFlatSelected(null)
      setError(err instanceof Error ? err.message : 'Could not browse')
    } finally {
      setLoading(false)
    }
  }, [filter, debouncedQuery])

  useEffect(() => {
    void refreshScoped()
  }, [refreshScoped])

  const selectedEntry = useMemo((): MediaEntry | null => {
    if (flatMode) {
      if (!flatSelected) return null
      return flatEntries.find((e) => e.path === flatSelected) ?? null
    }
    for (let i = columns.length - 1; i >= 0; i--) {
      const col = columns[i]
      if (!col?.selected) continue
      const found = col.entries.find((e) => e.path === col.selected)
      if (found) return found
    }
    return null
  }, [flatMode, flatSelected, flatEntries, columns])

  useEffect(() => {
    setEnsureError(null)
    setSuggestion(null)
    setSuggestError(null)
    setApplyError(null)
  }, [selectedEntry?.path])

  const runSuggest = async (): Promise<void> => {
    if (!selectedEntry || selectedEntry.kind === 'folder') return
    setSuggestBusy(true)
    setSuggestError(null)
    setApplyError(null)
    try {
      // Prefer local file for AI/heuristic — download cloud placeholders first.
      if (selectedEntry.cloud === 'cloud' && !selectedEntry.url) {
        await ensurePath(selectedEntry.path)
      }
      const next = await window.etudes.mediaOrganizeSuggest(selectedEntry.path)
      if (!next) {
        setSuggestError('No suggestion for this file')
        setSuggestion(null)
        return
      }
      setSuggestion(next)
    } catch (err) {
      setSuggestError(err instanceof Error ? err.message : 'Suggest failed')
      setSuggestion(null)
    } finally {
      setSuggestBusy(false)
    }
  }

  const acceptSuggest = async (): Promise<void> => {
    if (!suggestion) return
    setApplyBusy(true)
    setApplyError(null)
    try {
      const result = await window.etudes.mediaOrganizeApply(suggestion)
      if (!result.ok) {
        setApplyError(result.reason)
        return
      }
      setSuggestion(null)
      await refreshScoped()
      // Reselect the new path in the refreshed list when possible.
      if (flatMode) {
        setFlatSelected(result.path)
      } else {
        const parent = parentFolderLabel(result.path)
        setScope(parent)
        const col = await loadColumn(parent, 'all', debouncedQuery)
        setColumns([
          {
            path: col.path,
            entries: col.entries,
            selected: result.path
          }
        ])
      }
    } catch (err) {
      setApplyError(err instanceof Error ? err.message : 'Apply failed')
    } finally {
      setApplyBusy(false)
    }
  }

  const dismissSuggest = (): void => {
    setSuggestion(null)
    setApplyError(null)
    void window.etudes.mediaOrganizeDismiss()
  }

  useEffect(() => {
    if (flatMode) return
    const el = millerRef.current
    if (!el) return
    el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' })
  }, [columns.length, flatMode])

  const openFolderInColumn = async (columnIndex: number, folder: MediaEntry): Promise<void> => {
    if (folder.kind !== 'folder' || flatMode) return
    setLoading(true)
    setError(null)
    try {
      const next = await loadColumn(folder.path, 'all', debouncedQuery)
      setScope(folder.path)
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

  const selectFlat = (entry: MediaEntry): void => {
    setFlatSelected(entry.path)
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
      const patch = (row: MediaEntry): MediaEntry =>
        row.path === path ? { ...row, cloud: result.cloud, url: result.url ?? row.url } : row
      setColumns((prev) =>
        prev.map((col) => ({
          ...col,
          entries: col.entries.map(patch)
        }))
      )
      setFlatEntries((prev) => prev.map(patch))
    } catch (err) {
      setEnsureError(err instanceof Error ? err.message : 'Download failed')
    } finally {
      setEnsuring(false)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      {/* Finder-like toolbar — no Show in Finder upfront */}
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

        <div className="flex items-center gap-1" role="group" aria-label="Sort">
          <button
            type="button"
            aria-pressed={sort === 'name'}
            className={cn(
              'h-8 cursor-pointer rounded-md px-2.5 text-[13px] transition-colors',
              sort === 'name'
                ? 'bg-muted font-medium text-foreground'
                : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
            )}
            onClick={() => setSort('name')}
          >
            Name
          </button>
          <button
            type="button"
            aria-pressed={sort === 'size-desc' || sort === 'size-asc'}
            title={
              sort === 'size-asc'
                ? 'Size: smallest first (click for largest)'
                : 'Size: largest first (click for smallest)'
            }
            className={cn(
              'inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-2.5 text-[13px] transition-colors',
              sort === 'size-desc' || sort === 'size-asc'
                ? 'bg-muted font-medium text-foreground'
                : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
            )}
            onClick={() =>
              setSort((prev) => {
                if (prev === 'size-desc') return 'size-asc'
                if (prev === 'size-asc') return 'size-desc'
                return 'size-desc'
              })
            }
          >
            {sort === 'size-asc' ? (
              <ArrowUpNarrowWide className="size-3.5" strokeWidth={1.75} aria-hidden />
            ) : (
              <ArrowDownWideNarrow className="size-3.5" strokeWidth={1.75} aria-hidden />
            )}
            Size
          </button>
        </div>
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
          {flatMode ? (
            <div
              className="flex min-h-0 min-w-0 flex-1 flex-col border-b border-border md:border-b-0 md:border-r"
              role="navigation"
              aria-label={filterLabel}
            >
              <div
                className="shrink-0 truncate border-b border-border/50 px-3 py-2 text-[11px] font-medium text-muted-foreground"
                title={folderPath || 'iCloud Drive'}
              >
                {filterLabel} · {scopeLabel}
                {!loading && sortedFlatEntries.length > 0 ? ` · ${sortedFlatEntries.length}` : ''}
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto" role="listbox" aria-label={filterLabel}>
                {loading && sortedFlatEntries.length === 0 ? (
                  <p className="px-3 py-4 text-[13px] text-muted-foreground">Loading…</p>
                ) : sortedFlatEntries.length === 0 ? (
                  <p className="px-3 py-4 text-[13px] text-muted-foreground">No matches</p>
                ) : (
                  sortedFlatEntries.map((entry) => {
                    const active = flatSelected === entry.path
                    const folder = parentFolderLabel(entry.path)
                    return (
                      <button
                        key={entry.path}
                        type="button"
                        role="option"
                        aria-selected={active}
                        className={cn(
                          'flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left transition-colors',
                          active ? 'bg-[#8ECCFA]/22 text-foreground' : 'hover:bg-muted/50'
                        )}
                        onClick={() => selectFlat(entry)}
                        onDoubleClick={() => {
                          if (electron) void window.etudes.mediaReveal(entry.path)
                        }}
                      >
                        <KindGlyph kind={entry.kind} className="size-3.5" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] leading-snug">{entry.name}</span>
                          {folder ? (
                            <span className="block truncate text-[11px] text-muted-foreground">
                              {folder}
                            </span>
                          ) : null}
                        </span>
                        <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                          {formatBytes(entry.size)}
                        </span>
                      </button>
                    )
                  })
                )}
              </div>
            </div>
          ) : (
            <div
              ref={millerRef}
              className="flex min-h-0 min-w-0 flex-1 overflow-x-auto overflow-y-hidden border-b border-border md:border-b-0 md:border-r"
              role="navigation"
              aria-label="Folders"
            >
              {sortedColumns.map((col, columnIndex) => (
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
                    {loading && columnIndex === sortedColumns.length - 1 && col.entries.length === 0 ? (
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
                            ) : sort !== 'name' ? (
                              <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
                                {formatBytes(entry.size)}
                              </span>
                            ) : null}
                          </button>
                        )
                      })
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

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
                suggestion={suggestion}
                suggestBusy={suggestBusy}
                suggestError={suggestError}
                applyBusy={applyBusy}
                applyError={applyError}
                onEnsure={() => {
                  if (selectedEntry) void ensurePath(selectedEntry.path)
                }}
                onOpenFolder={(path) => {
                  if (flatMode) return
                  const last = columns.length - 1
                  const folder = columns[last]?.entries.find((e) => e.path === path)
                  if (folder) void openFolderInColumn(last, folder)
                }}
                onSuggest={() => void runSuggest()}
                onAcceptSuggest={() => void acceptSuggest()}
                onDismissSuggest={dismissSuggest}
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
