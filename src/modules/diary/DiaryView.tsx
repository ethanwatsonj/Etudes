import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { LucideIcon } from 'lucide-react'
import {
  Check,
  ExternalLink,
  ListOrdered,
  Timer,
  Trash2
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn, todayISODate } from '@/lib/utils'
import {
  accomplishmentWhen,
  isAccomplishmentDone,
  type AccomplishmentWhen,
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
import { SessionRunner, SessionTimerPanel } from './SessionRunner'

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

interface FlatTypeOption {
  key: string
  session: DiarySessionTemplate
  mode: DiarySessionMode
}

/** Expand each session into one type row per mode (Yoga → Guided + Adriene). */
function flattenTypeOptions(sessions: DiarySessionTemplate[]): FlatTypeOption[] {
  const options: FlatTypeOption[] = []
  for (const session of sessions) {
    const modes = Array.isArray(session.modes) ? session.modes : []
    for (const mode of modes) {
      if (!mode || typeof mode.id !== 'string' || !mode.id.trim()) continue
      options.push({
        key: `${session.id}:${mode.id}`,
        session,
        mode
      })
    }
  }
  return options
}

function typeOptionLabel(session: DiarySessionTemplate, mode: DiarySessionMode): string {
  const modes = Array.isArray(session.modes) ? session.modes : []
  // Single-mode sessions keep the session title (Cleanup); multi-mode use mode labels.
  if (modes.length <= 1) return session.title
  return mode.label || mode.id
}


function typeMetaForItem(
  item: DiaryAccomplishment,
  sessions: DiarySessionTemplate[]
): string | null {
  if (!item.sessionId) return null
  const session = sessions.find((s) => s.id === item.sessionId)
  if (!session) return null
  const modes = Array.isArray(session.modes) ? session.modes : []
  const mode = item.modeId ? modes.find((m) => m.id === item.modeId) : null
  if (mode) return typeOptionLabel(session, mode)
  return session.title
}

function safeUrlHost(url: unknown): string {
  if (typeof url !== 'string' || !url.trim()) return ''
  try {
    return url.replace(/^https?:\/\//i, '')
  } catch {
    return ''
  }
}

const OPEN_BUCKETS: { when: AccomplishmentWhen; title: string; emptyHint: string }[] = [
  { when: 'today', title: 'Today', emptyHint: 'Nothing for today' },
  { when: 'week', title: 'This week', emptyHint: 'Nothing this week' },
  { when: 'eventually', title: 'Eventually', emptyHint: 'Nothing eventual' }
]

/** Reorder within Done by dragging onto another done item. */
function reorderDoneItems(
  items: DiaryAccomplishment[],
  fromId: string,
  toId: string
): DiaryAccomplishment[] {
  if (fromId === toId) return items
  const matches = (item: DiaryAccomplishment): boolean => isAccomplishmentDone(item)
  const subset = items.filter(matches)
  const fromIndex = subset.findIndex((item) => item.id === fromId)
  const toIndex = subset.findIndex((item) => item.id === toId)
  if (fromIndex < 0 || toIndex < 0) return items

  const reordered = [...subset]
  const [moved] = reordered.splice(fromIndex, 1)
  if (!moved) return items
  reordered.splice(toIndex, 0, moved)

  let i = 0
  return items.map((item) => (matches(item) ? reordered[i++]! : item))
}

/**
 * Move an open item into a when-bucket (same or other) and place it
 * before `toId`, or at the end when `toId` is null.
 */
function reorderOpenToBucket(
  items: DiaryAccomplishment[],
  fromId: string,
  toId: string | null,
  targetWhen: AccomplishmentWhen
): DiaryAccomplishment[] {
  const from = items.find((item) => item.id === fromId)
  if (!from || isAccomplishmentDone(from)) return items
  if (toId === fromId) return items

  const without = items.filter((item) => item.id !== fromId)
  const moved: DiaryAccomplishment = { ...from, when: targetWhen, done: false }

  const insertAt = (list: DiaryAccomplishment[]): DiaryAccomplishment[] => {
    if (!toId) return [...list, moved]
    const idx = list.findIndex((item) => item.id === toId)
    if (idx < 0) return [...list, moved]
    const next = [...list]
    next.splice(idx, 0, moved)
    return next
  }

  // Rebuild: keep relative order of non-target open + done; rebuild target bucket.
  const targetOpen: DiaryAccomplishment[] = []
  const others: DiaryAccomplishment[] = []
  for (const item of without) {
    if (!isAccomplishmentDone(item) && accomplishmentWhen(item) === targetWhen) {
      targetOpen.push(item)
    } else {
      others.push(item)
    }
  }
  const newTarget = insertAt(targetOpen)

  // Splice target bucket back where the first target open item was (or after last open of earlier buckets).
  const result: DiaryAccomplishment[] = []
  let targetInserted = false
  const flushTarget = (): void => {
    if (targetInserted) return
    result.push(...newTarget)
    targetInserted = true
  }

  for (const item of others) {
    if (
      !targetInserted &&
      !isAccomplishmentDone(item) &&
      bucketOrder(accomplishmentWhen(item)) > bucketOrder(targetWhen)
    ) {
      flushTarget()
    }
    if (!targetInserted && isAccomplishmentDone(item)) {
      flushTarget()
    }
    result.push(item)
  }
  flushTarget()
  return result
}

function bucketOrder(when: AccomplishmentWhen): number {
  if (when === 'today') return 0
  if (when === 'week') return 1
  return 2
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
  const [activeSession, setActiveSession] = useState<DiarySessionDetail | null>(null)
  const [runnerModeId, setRunnerModeId] = useState<string | undefined>(undefined)
  /** Timer shown inline in the right detail pane (not a modal). */
  const [panelTimer, setPanelTimer] = useState<{
    session: DiarySessionDetail
    mode: DiarySessionMode
  } | null>(null)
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
      .map((item) => {
        const text = item.text.trim()
        if (isAccomplishmentDone(item)) return { ...item, text }
        return { ...item, text, when: accomplishmentWhen(item) }
      })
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

  function markDirty(): void {
    dirtyRef.current = true
    setDirty(true)
    setStatus(null)
  }

  function addPlannedText(): void {
    const text = plannedDraft.trim()
    if (!text) return
    // New items default to Today (most actionable bucket).
    const next: DiaryAccomplishment = {
      id: newAccomplishmentId(),
      text,
      done: false,
      when: 'today'
    }
    setAccomplishments((prev) => {
      // Insert at end of Today open items (before week/eventually/done).
      const todayOpen: DiaryAccomplishment[] = []
      const rest: DiaryAccomplishment[] = []
      for (const item of prev) {
        if (!isAccomplishmentDone(item) && accomplishmentWhen(item) === 'today') {
          todayOpen.push(item)
        } else {
          rest.push(item)
        }
      }
      todayOpen.push(next)
      const result: DiaryAccomplishment[] = []
      let inserted = false
      for (const item of rest) {
        if (
          !inserted &&
          (isAccomplishmentDone(item) ||
            bucketOrder(accomplishmentWhen(item)) > bucketOrder('today'))
        ) {
          result.push(...todayOpen)
          inserted = true
        }
        result.push(item)
      }
      if (!inserted) result.push(...todayOpen)
      return result
    })
    setPlannedDraft('')
    setSelectedId(next.id)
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
    if (fulfillingId === selectedId) {
      setPanelTimer(null)
      setFulfillingId(null)
      setActiveSession(null)
      setRunnerModeId(undefined)
    }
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

  function reorderOpen(fromId: string, toId: string | null, when: AccomplishmentWhen): void {
    setAccomplishments((prev) => reorderOpenToBucket(prev, fromId, toId, when))
    markDirty()
  }

  function reorderDone(fromId: string, toId: string): void {
    setAccomplishments((prev) => reorderDoneItems(prev, fromId, toId))
    markDirty()
  }

  /** One-shot type pick: attach session+mode and open the runner (no How screen). */
  async function pickType(session: DiarySessionTemplate, mode: DiarySessionMode): Promise<void> {
    if (!selectedId || !mode?.id) return
    await flushIfDirty()
    setStarting(true)
    setStatus(null)
    try {
      const label = typeOptionLabel(session, mode)
      setAccomplishments((prev) =>
        prev.map((item) => {
          if (item.id !== selectedId) return item
          const text = item.text.trim() || label
          return {
            ...item,
            text,
            source: 'session',
            sessionId: session.id,
            modeId: mode.id
          }
        })
      )
      markDirty()

      const detail = await window.etudes.sessionsGet(session.id)
      if (!detail) {
        setStatus('Session not found')
        return
      }
      const modes = Array.isArray(detail.modes) ? detail.modes : []
      const resolved = modes.find((item) => item.id === mode.id)
      if (!resolved) {
        setStatus('Mode not found on session')
        return
      }
      setFulfillingId(selectedId)
      if (resolved.kind === 'timer') {
        setActiveSession(null)
        setRunnerModeId(undefined)
        setPanelTimer({ session: detail, mode: resolved })
      } else {
        setPanelTimer(null)
        setRunnerModeId(resolved.id)
        setActiveSession(detail)
      }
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
    setPanelTimer(null)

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

  useEffect(() => {
    if (!panelTimer) return
    if (selectedId && selectedId === fulfillingId) return
    setPanelTimer(null)
    setFulfillingId(null)
  }, [selectedId, panelTimer, fulfillingId])

  const openByWhen = (when: AccomplishmentWhen): DiaryAccomplishment[] =>
    accomplishments.filter(
      (item) => !isAccomplishmentDone(item) && accomplishmentWhen(item) === when
    )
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
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-auto px-3.5 py-4">
          <div className="flex items-center justify-between gap-3 px-0.5">
            <h2 className="m-0 whitespace-nowrap text-body-md font-body-md leading-body-md text-foreground">
              Accomplishments
            </h2>
            {saveHint ? (
              <span className="shrink-0 text-xs leading-xs text-muted-foreground">{saveHint}</span>
            ) : null}
          </div>

          <div className="border-b border-border/50 px-0.5 pb-2">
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
              onBlur={() => {
                if (plannedDraft.trim()) addPlannedText()
              }}
              placeholder="Something to do…"
              aria-label="Add planned"
              className="h-9 w-full min-w-0 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
              disabled={loading}
            />
          </div>

          {OPEN_BUCKETS.map((bucket) => (
            <AccomplishmentSection
              key={bucket.when}
              title={bucket.title}
              emptyHint={bucket.emptyHint}
              items={openByWhen(bucket.when)}
              sessions={sessions}
              loading={loading}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onToggle={toggleAccomplishment}
              onReorder={(fromId, toId) => reorderOpen(fromId, toId, bucket.when)}
              onRemove={removeAccomplishment}
            />
          ))}

          <AccomplishmentSection
            title="Done"
            emptyHint="Nothing logged yet"
            items={done}
            sessions={sessions}
            loading={loading}
            doneList
            collapsible
            selectedId={selectedId}
            onSelect={setSelectedId}
            onToggle={toggleAccomplishment}
            onReorder={(fromId, toId) => {
              if (toId) reorderDone(fromId, toId)
            }}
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
            </div>
          ) : panelTimer && fulfillingId === selected.id ? (
            <SessionTimerPanel
              date={workingDate}
              session={panelTimer.session}
              mode={panelTimer.mode}
              onClose={() => {
                setPanelTimer(null)
                setFulfillingId(null)
              }}
              onCompleted={handleSessionCompleted}
            />
          ) : (
            <SelectedDetail
              item={selected}
              sessions={sessions}
              starting={starting}
              onRename={(text) => updateAccomplishment(selected.id, text)}
              onClearSession={clearSessionFromSelected}
              onPickType={(session, mode) => void pickType(session, mode)}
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

function CompletionCircle({
  done,
  disabled,
  onToggle,
  label
}: {
  done: boolean
  disabled?: boolean
  onToggle: () => void
  label: string
}): React.JSX.Element {
  return (
    <button
      type="button"
      className={cn(
        'box-border flex size-3.5 shrink-0 cursor-pointer items-center justify-center rounded-full',
        done
          ? 'border border-transparent bg-[#8ECCFA]/45 text-foreground'
          : 'border border-muted-foreground/40 hover:border-foreground/55'
      )}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
      onMouseDown={(e) => e.stopPropagation()}
      disabled={disabled}
      aria-checked={done}
      aria-label={label}
      role="checkbox"
    >
      {done ? <Check className="size-2" strokeWidth={2.75} aria-hidden /> : null}
    </button>
  )
}

function SelectedDetail({
  item,
  sessions,
  starting,
  onRename,
  onClearSession,
  onPickType,
  onToggle
}: {
  item: DiaryAccomplishment
  sessions: DiarySessionTemplate[]
  starting: boolean
  onRename: (text: string) => void
  onClearSession: () => void
  onPickType: (session: DiarySessionTemplate, mode: DiarySessionMode) => void
  onToggle: () => void
}): React.JSX.Element {
  const done = isAccomplishmentDone(item)
  const titleId = useId()
  const typeOptions = flattenTypeOptions(sessions)
  const selectedKey =
    item.sessionId && item.modeId ? `${item.sessionId}:${item.modeId}` : null

  return (
    <div className="flex w-full min-w-0 flex-col gap-6">
      <div className="flex w-full min-w-0 items-start gap-3">
        <div className="pt-2.5">
          <CompletionCircle
            done={done}
            onToggle={onToggle}
            label={done ? 'Mark planned' : 'Mark done'}
          />
        </div>
        <div className="min-w-0 flex-1">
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
              'placeholder:text-muted-foreground/45 focus-visible:ring-0',
              done && 'text-muted-foreground'
            )}
          />
        </div>
      </div>

      <section className="w-full min-w-0 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-medium text-muted-foreground">Type</p>
          {item.sessionId ? (
            <button
              type="button"
              className="cursor-pointer text-xs text-muted-foreground hover:text-foreground"
              onClick={onClearSession}
            >
              Clear type
            </button>
          ) : null}
        </div>
        {typeOptions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No session templates yet — check diary/sessions/ in your data folder.
          </p>
        ) : (
          <ul className="flex w-full min-w-0 flex-col gap-2">
            {typeOptions.map(({ key, session, mode }) => {
              const kind = mode.kind ?? session.kind
              const KindGlyph = sessionKindIcon(kind)
              const active = selectedKey === key
              const host = safeUrlHost(mode.url)
              return (
                <li key={key} className="w-full min-w-0">
                  <button
                    type="button"
                    disabled={starting}
                    className={cn(
                      'flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-xl border border-border',
                      'bg-card px-4 py-3.5 text-left transition-colors hover:bg-muted/40',
                      'disabled:cursor-not-allowed disabled:opacity-60',
                      active && 'border-[#8ECCFA]/80 bg-[#8ECCFA]/10'
                    )}
                    onClick={() => onPickType(session, mode)}
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#8ECCFA]/20">
                      <KindGlyph className="size-4" strokeWidth={1.75} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-medium">
                        {typeOptionLabel(session, mode)}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {modeKindLabel(kind)}
                        {host ? ` · ${host}` : ''}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

interface AccomplishmentSectionProps {
  title: string
  emptyHint: string
  items: DiaryAccomplishment[]
  sessions: DiarySessionTemplate[]
  loading: boolean
  doneList?: boolean
  collapsible?: boolean
  selectedId: string | null
  onSelect: (id: string) => void
  onToggle: (id: string) => void
  /** `toId` null = append to end of this section (empty-zone / cross-bucket drop). */
  onReorder: (fromId: string, toId: string | null) => void
  onRemove: (id: string) => void
}

function AccomplishmentSection({
  title,
  emptyHint,
  items,
  sessions,
  loading,
  doneList = false,
  collapsible = false,
  selectedId,
  onSelect,
  onToggle,
  onReorder,
  onRemove
}: AccomplishmentSectionProps): React.JSX.Element {
  const dragIdRef = useRef<string | null>(null)
  const [expanded, setExpanded] = useState(!collapsible)
  const [dragOver, setDragOver] = useState(false)

  function acceptDrop(e: React.DragEvent): string | null {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(false)
    const fromId = dragIdRef.current || e.dataTransfer.getData('text/plain')
    dragIdRef.current = null
    return fromId || null
  }

  return (
    <section
      className="w-full min-w-0 space-y-1"
      onDragOver={(e) => {
        if (doneList || loading) return
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        if (doneList || loading) return
        const fromId = acceptDrop(e)
        if (!fromId) return
        // Drop on section chrome / empty → append to this bucket.
        onReorder(fromId, null)
      }}
    >
      <div className="flex items-baseline justify-between gap-3 px-0.5">
        {collapsible ? (
          <button
            type="button"
            className="cursor-pointer text-xs font-medium text-muted-foreground hover:text-foreground"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
          >
            {expanded ? '▾' : '▸'} {title}
          </button>
        ) : (
          <h2 className="text-xs font-medium text-muted-foreground">{title}</h2>
        )}
        {items.length > 0 ? (
          <span className="text-[11px] tabular-nums text-muted-foreground/80">{items.length}</span>
        ) : null}
      </div>

      {!expanded ? null : items.length === 0 ? (
        <div
          className={cn(
            'flex min-h-[2.75rem] items-center rounded-md px-0.5 py-2',
            !doneList && dragOver && 'bg-[#8ECCFA]/12'
          )}
        >
          <p className="text-sm text-muted-foreground">{emptyHint}</p>
        </div>
      ) : (
        <ul
          className={cn(
            'w-full min-w-0 rounded-md',
            !doneList && dragOver && 'bg-[#8ECCFA]/08'
          )}
        >
          {items.map((item) => {
            const active = selectedId === item.id
            const meta = typeMetaForItem(item, sessions)
            return (
              <li
                key={item.id}
                draggable={!loading}
                onDragStart={(e) => {
                  dragIdRef.current = item.id
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/plain', item.id)
                }}
                onDragOver={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  e.dataTransfer.dropEffect = 'move'
                }}
                onDrop={(e) => {
                  const fromId = acceptDrop(e)
                  if (!fromId || fromId === item.id) return
                  onReorder(fromId, item.id)
                }}
                onDragEnd={() => {
                  dragIdRef.current = null
                  setDragOver(false)
                }}
                className={cn(
                  'group flex w-full min-w-0 items-start gap-2.5 border-b border-border/40 px-1 py-2 last:border-b-0',
                  'transition-colors',
                  active && 'rounded-lg border-b-transparent bg-[#8ECCFA]/12',
                  doneList && !active && 'opacity-70',
                  !loading && 'cursor-grab active:cursor-grabbing'
                )}
              >
                {/* Shared first-line box (h-5 = text-sm leading-5) so circle centers on title */}
                <div className="flex h-5 w-3.5 shrink-0 items-center justify-center">
                  <CompletionCircle
                    done={doneList}
                    disabled={loading}
                    onToggle={() => onToggle(item.id)}
                    label={doneList ? 'Mark planned' : 'Mark done'}
                  />
                </div>
                <button
                  type="button"
                  className="min-w-0 flex-1 cursor-pointer py-0 text-left leading-none"
                  onClick={() => onSelect(item.id)}
                  disabled={loading}
                >
                  <span
                    className={cn(
                      'block truncate text-sm leading-5',
                      doneList && 'text-muted-foreground line-through decoration-muted-foreground/40'
                    )}
                  >
                    {item.text || 'Untitled'}
                  </span>
                  {meta ? (
                    <span className="mt-0.5 block truncate text-xs leading-4 text-muted-foreground">
                      {meta}
                    </span>
                  ) : null}
                </button>
                <div className="flex h-5 shrink-0 items-center">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className={cn(
                      'size-6 shrink-0 cursor-pointer p-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive',
                      'opacity-100 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100'
                    )}
                    onClick={() => onRemove(item.id)}
                    onMouseDown={(e) => e.stopPropagation()}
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
