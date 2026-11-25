import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { LucideIcon } from 'lucide-react'
import {
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  ListOrdered,
  Plus,
  Timer,
  Trash2
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn, todayISODate } from '@/lib/utils'
import {
  isAccomplishmentDone,
  type DiaryAccomplishment,
  type DiaryEntry
} from '@/types/diary'
import type {
  DiarySessionDetail,
  DiarySessionKind,
  DiarySessionMode,
  DiarySessionTemplate
} from '@/types/diary-sessions'
import { registerDiaryFlush } from './diary-flush'
import { SessionRunner } from './SessionRunner'

function sessionKindIcon(kind: DiarySessionKind): LucideIcon {
  if (kind === 'timer') return Timer
  if (kind === 'guided') return ListOrdered
  return ExternalLink
}

function modeKindLabel(kind: DiarySessionKind): string {
  if (kind === 'timer') return 'Timer'
  if (kind === 'guided') return 'Guided'
  return 'Video / link'
}

/** Swap two same-list items (planned or done) by id; no-op at edges. */
function moveWithinDoneState(
  items: DiaryAccomplishment[],
  id: string,
  direction: 'up' | 'down',
  wantDone: boolean
): DiaryAccomplishment[] {
  const matches = (item: DiaryAccomplishment): boolean => isAccomplishmentDone(item) === wantDone
  const ids = items.filter(matches).map((item) => item.id)
  const index = ids.indexOf(id)
  if (index < 0) return items
  const swapIndex = direction === 'up' ? index - 1 : index + 1
  if (swapIndex < 0 || swapIndex >= ids.length) return items

  const fromId = ids[index]
  const toId = ids[swapIndex]
  const fromPos = items.findIndex((item) => item.id === fromId)
  const toPos = items.findIndex((item) => item.id === toId)
  if (fromPos < 0 || toPos < 0) return items

  const next = [...items]
  const tmp = next[fromPos]
  next[fromPos] = next[toPos]
  next[toPos] = tmp
  return next
}

function newAccomplishmentId(): string {
  return `a_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

function nowIso(): string {
  return new Date().toISOString()
}

function draftFingerprint(draft: { accomplishments: DiaryAccomplishment[] }): string {
  return JSON.stringify({ accomplishments: draft.accomplishments })
}

export function DiaryView(): React.JSX.Element {
  // Not day-based in the UI — always today’s file under the hood.
  const workingDate = todayISODate()
  const [entry, setEntry] = useState<DiaryEntry | null>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [accomplishments, setAccomplishments] = useState<DiaryAccomplishment[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [plannedDraft, setPlannedDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [sessions, setSessions] = useState<DiarySessionTemplate[]>([])
  const [detailSession, setDetailSession] = useState<DiarySessionDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [activeSession, setActiveSession] = useState<DiarySessionDetail | null>(null)
  const [runnerModeId, setRunnerModeId] = useState<string | undefined>(undefined)
  /** Planned item being fulfilled by the open session runner. */
  const [fulfillingId, setFulfillingId] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const plannedInputId = useId()
  const skipWatcherReload = useRef(false)
  const dirtyRef = useRef(false)
  const saveInFlight = useRef<Promise<void> | null>(null)
  const loadGeneration = useRef(0)
  const latestDraft = useRef({
    selected: workingDate,
    title: '',
    body: '',
    tags: [] as string[],
    accomplishments,
    exists: false
  })

  latestDraft.current = {
    selected: workingDate,
    title,
    body,
    tags: entry?.frontmatter.tags ?? [],
    accomplishments,
    exists: entry !== null
  }

  const refreshSessions = useCallback(async () => {
    try {
      const list = await window.etudes.sessionsList()
      setSessions(list)
    } catch {
      setSessions([])
    }
  }, [])

  const applyEntry = useCallback((found: DiaryEntry | null) => {
    setEntry(found)
    setTitle(found?.frontmatter.title?.trim() ?? '')
    setBody(found?.body ?? '')
    const next = found?.frontmatter.accomplishments ?? []
    setAccomplishments(next)
    setPlannedDraft('')
    dirtyRef.current = false
    setDirty(false)
    setStatus(null)
    setSelectedId((prev) => (prev && next.some((item) => item.id === prev) ? prev : null))
  }, [])

  const loadEntry = useCallback(async () => {
    const date = todayISODate()
    const generation = ++loadGeneration.current
    setLoading(true)
    try {
      const found = await window.etudes.diaryGet(date)
      if (generation !== loadGeneration.current) return
      applyEntry(found)
    } catch (err) {
      if (generation !== loadGeneration.current) return
      applyEntry(null)
      setStatus(err instanceof Error ? err.message : 'Could not load')
    } finally {
      if (generation === loadGeneration.current) setLoading(false)
    }
  }, [applyEntry])

  const persistDraft = useCallback(async (): Promise<void> => {
    if (saveInFlight.current) {
      await saveInFlight.current
      if (!dirtyRef.current) return
    }

    const draft = latestDraft.current
    const cleaned = draft.accomplishments
      .map((item) => ({ ...item, text: item.text.trim() }))
      .filter((item) => item.text.length > 0)
    const empty = cleaned.length === 0 && !draft.title.trim() && !draft.body.trim()

    if (empty && !draft.exists) {
      dirtyRef.current = false
      setDirty(false)
      setStatus(null)
      return
    }

    const fingerprint = draftFingerprint(draft)
    dirtyRef.current = false
    setDirty(false)

    setSaving(true)
    const run = (async () => {
      try {
        skipWatcherReload.current = true
        const saved = await window.etudes.diaryUpsert({
          date: draft.selected,
          title: draft.title,
          body: draft.body,
          tags: draft.tags,
          accomplishments: cleaned
        })
        if (draftFingerprint(latestDraft.current) !== fingerprint || dirtyRef.current) {
          dirtyRef.current = true
          setDirty(true)
          setStatus(null)
          return
        }
        applyEntry(saved)
        setStatus('Saved')
      } finally {
        setSaving(false)
        saveInFlight.current = null
      }
    })()

    saveInFlight.current = run
    await run
  }, [applyEntry])

  const flushIfDirty = useCallback(async (): Promise<void> => {
    if (!dirtyRef.current) return
    await persistDraft()
  }, [persistDraft])

  useEffect(() => {
    void refreshSessions()
    void loadEntry()
  }, [refreshSessions, loadEntry])

  useEffect(() => {
    return window.etudes.onDataChanged((payload) => {
      if (payload.kind !== 'diary') return
      void refreshSessions()
      if (skipWatcherReload.current) {
        skipWatcherReload.current = false
        return
      }
      if (!dirtyRef.current) void loadEntry()
    })
  }, [refreshSessions, loadEntry])

  useEffect(() => {
    if (!dirty || loading) return
    const timer = window.setTimeout(() => {
      void persistDraft()
    }, 400)
    return () => window.clearTimeout(timer)
  }, [dirty, loading, accomplishments, persistDraft])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        void persistDraft()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [persistDraft])

  useEffect(() => {
    registerDiaryFlush(flushIfDirty)
    return () => {
      registerDiaryFlush(null)
      if (dirtyRef.current) void persistDraft()
    }
  }, [flushIfDirty, persistDraft])

  const selected = useMemo(
    () => accomplishments.find((item) => item.id === selectedId) ?? null,
    [accomplishments, selectedId]
  )

  useEffect(() => {
    let cancelled = false
    const sessionId = selected?.sessionId
    if (!sessionId) {
      setDetailSession(null)
      setDetailLoading(false)
      return
    }
    setDetailLoading(true)
    void window.etudes.sessionsGet(sessionId).then((detail) => {
      if (cancelled) return
      setDetailSession(detail)
      setDetailLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [selected?.sessionId, selected?.id])

  function markDirty(): void {
    dirtyRef.current = true
    setDirty(true)
    setStatus(null)
  }

  function addPlannedText(): void {
    const text = plannedDraft.trim()
    if (!text) return
    const next: DiaryAccomplishment = {
      id: newAccomplishmentId(),
      text,
      done: false
    }
    setAccomplishments((prev) => [...prev, next])
    setPlannedDraft('')
    setSelectedId(next.id)
    markDirty()
  }

  /** Attach Yoga/Cleanup/etc. to the selected left item (lives in the detail pane). */
  function attachSessionToSelected(session: DiarySessionTemplate): void {
    if (!selectedId) return
    setAccomplishments((prev) =>
      prev.map((item) => {
        if (item.id !== selectedId) return item
        const text = item.text.trim() || session.title
        return {
          ...item,
          text,
          source: 'session',
          sessionId: session.id
        }
      })
    )
    markDirty()
  }

  function clearSessionFromSelected(): void {
    if (!selectedId) return
    setAccomplishments((prev) =>
      prev.map((item) => {
        if (item.id !== selectedId) return item
        const { sessionId: _s, source: _src, modeId: _m, ...rest } = item
        return rest
      })
    )
    setDetailSession(null)
    markDirty()
  }

  function updateAccomplishment(id: string, text: string): void {
    setAccomplishments((prev) => prev.map((item) => (item.id === id ? { ...item, text } : item)))
    markDirty()
  }

  function toggleAccomplishment(id: string): void {
    setAccomplishments((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item
        if (isAccomplishmentDone(item)) {
          const { completedAt: _completedAt, ...rest } = item
          return { ...rest, done: false }
        }
        return { ...item, done: true, completedAt: nowIso() }
      })
    )
    markDirty()
  }

  function removeAccomplishment(id: string): void {
    setAccomplishments((prev) => prev.filter((item) => item.id !== id))
    if (selectedId === id) setSelectedId(null)
    markDirty()
  }

  function moveAccomplishment(id: string, direction: 'up' | 'down', wantDone: boolean): void {
    setAccomplishments((prev) => moveWithinDoneState(prev, id, direction, wantDone))
    markDirty()
  }

  async function startMode(mode: DiarySessionMode): Promise<void> {
    if (!selected?.sessionId) return
    await flushIfDirty()
    setStarting(true)
    setStatus(null)
    try {
      const detail = detailSession ?? (await window.etudes.sessionsGet(selected.sessionId))
      if (!detail) {
        setStatus('Session not found')
        return
      }
      setFulfillingId(selected.id)
      setRunnerModeId(mode.id)
      setActiveSession(detail)
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not start')
    } finally {
      setStarting(false)
    }
  }

  function handleSessionCompleted(saved: DiaryEntry): void {
    skipWatcherReload.current = true
    const removeId = fulfillingId
    setFulfillingId(null)
    setActiveSession(null)
    setRunnerModeId(undefined)

    if (saved.date === todayISODate()) {
      const nextItems = saved.frontmatter.accomplishments.filter((item) => item.id !== removeId)
      // Drop the planned stub we fulfilled — session complete already logged Done.
      if (removeId && nextItems.length !== saved.frontmatter.accomplishments.length) {
        void (async () => {
          skipWatcherReload.current = true
          const patched = await window.etudes.diaryUpsert({
            date: saved.date,
            title: saved.frontmatter.title,
            body: saved.body,
            tags: saved.frontmatter.tags,
            accomplishments: nextItems
          })
          applyEntry(patched)
          const logged = nextItems.find((item) => isAccomplishmentDone(item) && item.sessionId)
          setSelectedId(logged?.id ?? null)
          setStatus('Logged to Done')
        })()
        return
      }
      applyEntry(saved)
    }
    setStatus('Logged to Done')
  }

  const planned = accomplishments.filter((item) => !isAccomplishmentDone(item))
  const done = accomplishments.filter((item) => isAccomplishmentDone(item))
  const saveHint = saving ? 'Saving…' : status

  return (
    <div
      className={cn(
        'grid h-full w-full min-h-0 min-w-0 grid-cols-1',
        // minmax(0,1fr) prevents the classic flex/grid shrink that stacked words vertically
        'md:grid-cols-[24rem_minmax(0,1fr)]'
      )}
    >
      {/* Left: planned / done items */}
      <aside
        className={cn(
          'flex min-h-0 min-w-0 flex-col border-border bg-secondary/30',
          'border-b md:border-b-0 md:border-r'
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border/60 px-4 py-3">
          <h2 className="text-[15px] font-semibold tracking-tight">Accomplishments</h2>
          {saveHint ? (
            <span className="text-[11px] text-muted-foreground">{saveHint}</span>
          ) : null}
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-auto px-3.5 py-4">
          <div className="rounded-2xl bg-card px-3 py-2.5 ring-1 ring-border/50">
            <div className="flex items-center gap-1.5">
              <Input
                id={plannedInputId}
                value={plannedDraft}
                onChange={(e) => setPlannedDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addPlannedText()
                  }
                }}
                placeholder="Something to do…"
                aria-label="Add planned"
                className="h-9 min-w-0 flex-1 border-0 bg-transparent px-0 text-[13.5px] shadow-none focus-visible:ring-0"
                disabled={loading}
              />
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-8 w-8 shrink-0 cursor-pointer rounded-full p-0"
                onClick={addPlannedText}
                disabled={loading || !plannedDraft.trim()}
                aria-label="Add planned"
              >
                <Plus className="size-4" aria-hidden />
              </Button>
            </div>
          </div>

          <AccomplishmentSection
            title="Planned"
            emptyHint="Nothing planned"
            items={planned}
            loading={loading}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onToggle={toggleAccomplishment}
            onMove={(id, direction) => moveAccomplishment(id, direction, false)}
            onRemove={removeAccomplishment}
          />

          <AccomplishmentSection
            title="Done"
            emptyHint="Nothing logged yet"
            items={done}
            loading={loading}
            doneList
            selectedId={selectedId}
            onSelect={setSelectedId}
            onToggle={toggleAccomplishment}
            onMove={(id, direction) => moveAccomplishment(id, direction, true)}
            onRemove={removeAccomplishment}
          />
        </div>
      </aside>

      {/* Right: detail of selected left item */}
      <section className="flex min-h-0 min-w-0 flex-col overflow-auto">
        <div className="box-border w-full min-w-0 flex-1 px-5 py-6 md:px-8 md:py-8">
          {!selected ? (
            <div className="flex w-full flex-col gap-2 pt-8">
              <p className="text-sm text-muted-foreground">Select an item</p>
              <p className="text-[13px] text-muted-foreground/80">
                Pick Yoga, Cleanup, or another how-to here after you select something on the left.
              </p>
            </div>
          ) : (
            <SelectedDetail
              item={selected}
              session={detailSession}
              sessionLoading={detailLoading}
              sessions={sessions}
              starting={starting}
              onRename={(text) => updateAccomplishment(selected.id, text)}
              onAttachSession={attachSessionToSelected}
              onClearSession={clearSessionFromSelected}
              onStartMode={(mode) => void startMode(mode)}
              onToggle={() => toggleAccomplishment(selected.id)}
            />
          )}
        </div>
      </section>

      {activeSession
        ? createPortal(
            <SessionRunner
              date={workingDate}
              session={activeSession}
              initialModeId={runnerModeId}
              onClose={() => {
                setActiveSession(null)
                setRunnerModeId(undefined)
                setFulfillingId(null)
              }}
              onCompleted={handleSessionCompleted}
            />,
            document.body
          )
        : null}
    </div>
  )
}

function SelectedDetail({
  item,
  session,
  sessionLoading,
  sessions,
  starting,
  onRename,
  onAttachSession,
  onClearSession,
  onStartMode,
  onToggle
}: {
  item: DiaryAccomplishment
  session: DiarySessionDetail | null
  sessionLoading: boolean
  sessions: DiarySessionTemplate[]
  starting: boolean
  onRename: (text: string) => void
  onAttachSession: (session: DiarySessionTemplate) => void
  onClearSession: () => void
  onStartMode: (mode: DiarySessionMode) => void
  onToggle: () => void
}): React.JSX.Element {
  const done = isAccomplishmentDone(item)
  const titleId = useId()

  return (
    <div className="flex w-full min-w-0 flex-col gap-6" style={{ width: '100%', maxWidth: '100%' }}>
      <div className="w-full min-w-0">
        <label htmlFor={titleId} className="sr-only">
          Title
        </label>
        <Input
          id={titleId}
          value={item.text}
          onChange={(e) => onRename(e.target.value)}
          placeholder="Name this…"
          className={cn(
            'h-auto min-h-10 w-full min-w-0 border-0 bg-transparent px-0 py-1',
            'text-2xl font-semibold tracking-tight shadow-none',
            'placeholder:text-muted-foreground/45 focus-visible:ring-0'
          )}
        />
      </div>

      {item.sessionId ? (
        sessionLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : session ? (
          <section className="w-full space-y-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[12px] font-medium text-muted-foreground">How</p>
              <button
                type="button"
                className="cursor-pointer text-[12px] text-muted-foreground hover:text-foreground"
                onClick={onClearSession}
              >
                Change type
              </button>
            </div>
            <ul className="flex w-full flex-col gap-2">
              {session.modes.map((mode) => {
                const KindGlyph = sessionKindIcon(mode.kind)
                return (
                  <li key={mode.id} className="w-full">
                    <button
                      type="button"
                      disabled={starting}
                      className={cn(
                        'flex w-full cursor-pointer items-center gap-3 rounded-xl border border-border',
                        'bg-card px-4 py-3.5 text-left transition-colors hover:bg-muted/40',
                        'disabled:cursor-not-allowed disabled:opacity-60'
                      )}
                      onClick={() => onStartMode(mode)}
                    >
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#8ECCFA]/20">
                        <KindGlyph className="size-4" strokeWidth={1.75} aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-medium">{mode.label}</span>
                        <span className="block text-[12px] text-muted-foreground">
                          {modeKindLabel(mode.kind)}
                          {mode.url ? ` · ${mode.url.replace(/^https?:\/\//, '')}` : ''}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ) : (
          <p className="text-sm text-muted-foreground">Session template missing for this item.</p>
        )
      ) : (
        <section className="w-full space-y-3">
          <p className="text-[12px] font-medium text-muted-foreground">Type</p>
          {sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No session templates yet — check diary/sessions/ in your data folder.
            </p>
          ) : (
            <ul className="flex w-full flex-col gap-2">
              {sessions.map((template) => {
                const KindGlyph = sessionKindIcon(template.kind)
                return (
                  <li key={template.id} className="w-full">
                    <button
                      type="button"
                      className={cn(
                        'flex w-full cursor-pointer items-center gap-3 rounded-xl border border-border',
                        'bg-card px-4 py-3.5 text-left transition-colors hover:bg-muted/40'
                      )}
                      onClick={() => onAttachSession(template)}
                    >
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#8ECCFA]/20">
                        <KindGlyph className="size-4" strokeWidth={1.75} aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-medium">{template.title}</span>
                        <span className="block text-[12px] text-muted-foreground">
                          {modeKindLabel(template.kind)}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}

      <div className="flex w-full flex-wrap gap-2 border-t border-border/60 pt-4">
        <Button type="button" className="h-10 cursor-pointer rounded-xl px-4" onClick={onToggle}>
          {done ? 'Move to Planned' : 'Mark done'}
        </Button>
      </div>
    </div>
  )
}

interface AccomplishmentSectionProps {
  title: string
  emptyHint: string
  items: DiaryAccomplishment[]
  loading: boolean
  doneList?: boolean
  selectedId: string | null
  onSelect: (id: string) => void
  onToggle: (id: string) => void
  onMove: (id: string, direction: 'up' | 'down') => void
  onRemove: (id: string) => void
}

function AccomplishmentSection({
  title,
  emptyHint,
  items,
  loading,
  doneList = false,
  selectedId,
  onSelect,
  onToggle,
  onMove,
  onRemove
}: AccomplishmentSectionProps): React.JSX.Element {
  return (
    <section className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-3 px-0.5">
        <h2 className="text-[12px] font-medium text-muted-foreground">{title}</h2>
        {items.length > 0 ? (
          <span className="text-[11px] tabular-nums text-muted-foreground/80">{items.length}</span>
        ) : null}
      </div>

      {items.length === 0 ? (
        doneList ? (
          <div className="flex min-h-[4.5rem] items-center justify-center rounded-2xl border border-dashed border-border/80 px-4 py-5">
            <p className="text-center text-[13px] text-muted-foreground/75">{emptyHint}</p>
          </div>
        ) : (
          <p className="px-0.5 text-[13px] text-muted-foreground/70">{emptyHint}</p>
        )
      ) : (
        <ul className="space-y-2">
          {items.map((item, index) => {
            const canMoveUp = index > 0
            const canMoveDown = index < items.length - 1
            const active = selectedId === item.id
            return (
              <li
                key={item.id}
                className={cn(
                  'group flex items-center gap-2 rounded-2xl px-2.5 py-2 transition-colors',
                  'bg-card/80 ring-1 ring-border/40',
                  active && 'ring-[#8ECCFA]/70 bg-[#8ECCFA]/10',
                  doneList && !active && 'bg-card/50'
                )}
              >
                <button
                  type="button"
                  className={cn(
                    'flex size-[18px] shrink-0 cursor-pointer items-center justify-center rounded-full',
                    doneList
                      ? 'bg-[#8ECCFA]/35 text-foreground'
                      : 'ring-1 ring-muted-foreground/30 hover:ring-foreground/40'
                  )}
                  onClick={() => onToggle(item.id)}
                  disabled={loading}
                  aria-checked={doneList}
                  aria-label={doneList ? 'Mark planned' : 'Mark done'}
                  role="checkbox"
                >
                  {doneList ? <Check className="size-2.5" strokeWidth={2.75} aria-hidden /> : null}
                </button>
                <button
                  type="button"
                  className={cn(
                    'min-h-8 min-w-0 flex-1 cursor-pointer truncate text-left text-[13.5px] leading-snug',
                    doneList && 'text-muted-foreground'
                  )}
                  onClick={() => onSelect(item.id)}
                  disabled={loading}
                >
                  {item.text || 'Untitled'}
                </button>
                <div
                  className={cn(
                    'flex shrink-0 items-center gap-0.5',
                    'opacity-100 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100'
                  )}
                >
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="size-7 cursor-pointer p-0"
                    onClick={() => onMove(item.id, 'up')}
                    disabled={loading || !canMoveUp}
                    aria-label="Move up"
                  >
                    <ChevronUp className="size-3.5" aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="size-7 cursor-pointer p-0"
                    onClick={() => onMove(item.id, 'down')}
                    disabled={loading || !canMoveDown}
                    aria-label="Move down"
                  >
                    <ChevronDown className="size-3.5" aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="size-7 cursor-pointer p-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => onRemove(item.id)}
                    disabled={loading}
                    aria-label="Delete"
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
