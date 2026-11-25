import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  FileAudio,
  FileVideo,
  FolderOpen,
  Image as ImageIcon,
  Images
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { isElectron } from '@/lib/platform'
import { cn } from '@/lib/utils'
import type { MediaFilter, MediaItem, MediaKind } from '@/types/media'

const FILTERS: { id: MediaFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'image', label: 'Images' },
  { id: 'audio', label: 'Music' },
  { id: 'video', label: 'Videos' }
]

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

function formatMtime(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    })
  } catch {
    return iso
  }
}

function KindGlyph({ kind, className }: { kind: MediaKind; className?: string }): React.JSX.Element {
  const cls = cn('size-5 text-muted-foreground', className)
  if (kind === 'image') return <ImageIcon className={cls} strokeWidth={1.75} aria-hidden />
  if (kind === 'audio') return <FileAudio className={cls} strokeWidth={1.75} aria-hidden />
  return <FileVideo className={cls} strokeWidth={1.75} aria-hidden />
}

function TilePreview({ item }: { item: MediaItem }): React.JSX.Element {
  if (item.kind === 'image' && item.url) {
    return (
      <img
        src={item.url}
        alt=""
        className="h-full w-full object-cover"
        loading="lazy"
        draggable={false}
      />
    )
  }
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-muted/40">
      <KindGlyph kind={item.kind} className="size-8" />
      <span className="px-2 text-center text-[11px] text-muted-foreground">
        {item.kind === 'audio' ? 'Music' : item.kind === 'video' ? 'Video' : 'Image'}
      </span>
    </div>
  )
}

function PreviewPane({ item }: { item: MediaItem }): React.JSX.Element {
  if (item.kind === 'image' && item.url) {
    return (
      <img
        src={item.url}
        alt={item.name}
        className="max-h-[min(52vh,420px)] w-full rounded-md object-contain bg-muted/30"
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
      <p className="text-sm text-muted-foreground">
        Preview unavailable here — open the file in Finder.
      </p>
    </div>
  )
}

export function MediaView(): React.JSX.Element {
  const electron = isElectron()
  const [filter, setFilter] = useState<MediaFilter>('all')
  const [items, setItems] = useState<MediaItem[]>([])
  const [rootRelative, setRootRelative] = useState('media')
  const [selectedPath, setSelectedPath] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async (nextFilter: MediaFilter) => {
    setLoading(true)
    try {
      const result = await window.etudes.mediaList(nextFilter)
      setItems(result.items)
      setRootRelative(result.rootRelative)
      setSelectedPath((prev) => {
        if (prev && result.items.some((item) => item.path === prev)) return prev
        return result.items[0]?.path ?? null
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh(filter)
  }, [filter, refresh])

  useEffect(() => {
    return window.etudes.onDataChanged((payload) => {
      if (payload.kind === 'media') void refresh(filter)
    })
  }, [filter, refresh])

  const selected = useMemo(
    () => items.find((item) => item.path === selectedPath) ?? null,
    [items, selectedPath]
  )

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 p-4 md:gap-6 md:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Media</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Browse images, music, and videos under{' '}
            <span className="font-mono text-[12px]">{rootRelative}/</span>. Browse-only —
            AI organize later.
          </p>
        </div>
        {electron ? (
          <Button
            variant="outline"
            className="min-h-11 w-full shrink-0 sm:w-auto md:min-h-10"
            onClick={() => void window.etudes.openDataRoot()}
          >
            <FolderOpen className="size-4" strokeWidth={1.75} aria-hidden />
            Open data root
          </Button>
        ) : null}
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

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-md border border-dashed border-border px-6 py-14 text-center">
          <Images className="size-10 text-muted-foreground" strokeWidth={1.5} aria-hidden />
          <div className="max-w-sm space-y-1">
            <p className="text-sm font-medium">No media yet</p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Drop files into{' '}
              <span className="font-mono text-[12px]">
                {rootRelative}/images
              </span>
              ,{' '}
              <span className="font-mono text-[12px]">music</span>, or{' '}
              <span className="font-mono text-[12px]">videos</span>. Nested folders are fine.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)] lg:gap-6">
          <div
            className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3"
            role="list"
            aria-label="Media files"
          >
            {items.map((item) => {
              const active = item.path === selectedPath
              return (
                <button
                  key={item.path}
                  type="button"
                  role="listitem"
                  className={cn(
                    'group flex cursor-pointer flex-col overflow-hidden rounded-md border text-left transition-colors',
                    active
                      ? 'border-foreground/25 bg-muted/40'
                      : 'border-border bg-card hover:border-foreground/15 hover:bg-muted/20'
                  )}
                  onClick={() => setSelectedPath(item.path)}
                >
                  <div className="aspect-square w-full overflow-hidden bg-muted/30">
                    <TilePreview item={item} />
                  </div>
                  <div className="space-y-0.5 px-2.5 py-2">
                    <p className="truncate text-sm font-medium leading-snug">{item.name}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {formatBytes(item.size)}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>

          <aside className="min-w-0 space-y-4 rounded-md border border-border bg-card p-4">
            {selected ? (
              <>
                <PreviewPane item={selected} />
                <div className="space-y-1">
                  <p className="truncate text-sm font-medium" title={selected.name}>
                    {selected.name}
                  </p>
                  <p className="break-all font-mono text-[11px] text-muted-foreground">
                    {selected.path}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {selected.kind} · {formatBytes(selected.size)} · {formatMtime(selected.mtime)}
                  </p>
                </div>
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
                    Browser annotate uses mock placeholders — real files need Electron.
                  </p>
                )}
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
