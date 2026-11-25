import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  CalendarDays,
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
import { Textarea } from '@/components/ui/textarea'
import { cn, todayISODate } from '@/lib/utils'
import {
  isAccomplishmentDone,
  type DiaryAccomplishment,
  type DiaryEntry,
  type DiaryListItem
} from '@/types/diary'
import type {
  DiarySessionDetail,
  DiarySessionKind,
  DiarySessionTemplate
} from '@/types/diary-sessions'
import { DayPickerPanel } from './DayPickerPanel'
import { registerDiaryFlush } from './diary-flush'
import { dayOfMonth, shiftISODate, startOfMonth, weekdayShort } from './day-helpers'
import { SessionRunner } from './SessionRunner'

function sessionKindIcon(kind: DiarySessionKind): LucideIcon {
  if (kind === 'timer') return Timer
  if (kind === 'guided') return ListOrdered
  return ExternalLink
}

function sessionLauncherHint(session: DiarySessionTemplate): string | null {
  const kinds = Array.from(new Set(session.modes.map((mode) => mode.kind)))
  if (kinds.length > 1) {
    return kinds
      .map((kind) => (kind === 'timer' ? 'Timer' : kind === 'guided' ? 'Guided' : 'Video'))
      .join(' · ')
  }
  if (session.kind === 'timer' && session.durationMinutes) {
    const { min, max } = session.durationMinutes
    return min === max ? `${min} min` : `${min}–${max} min`
  }
  if (session.kind === 'guided') return 'Guided steps'
  if (session.kind === 'video') return 'Opens video'
  return null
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

function formatDayLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  if (!y || !m || !d) return date
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }).format(new Date(y, m - 1, d))
}

function formatDayLabelShort(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  if (!y || !m || !d) return date
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  }).format(new Date(y, m - 1, d))
}

/** Seeded / legacy junk titles that should read as blank in the editor. */
function isJunkDayTitle(title: string, date: string): boolean {
  const stored = title.trim()
  if (!stored) return true
  if (stored === date) return true
  if (/^today$/i.test(stored)) return true
  return false
}

function newAccomplishmentId(): string {
  return `a_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

function nowIso(): string {
  return new Date().toISOString()
}

function draftFingerprint(draft: {
  title: string
  body: string
  accomplishments: DiaryAccomplishment[]
}): string {
  return JSON.stringify({
    title: draft.title,
    body: draft.body,
    accomplishments: draft.accomplishments
  })
}

export function DiaryView(): React.JSX.Element {
  const [items, setItems] = useState<DiaryListItem[]>([])
  const [selected, setSelected] = useState<string>(todayISODate())
  const [entry, setEntry] = useState<DiaryEntry | null>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [accomplishments, setAccomplishments] = useState<DiaryAccomplishment[]>([])
  const [plannedDraft, setPlannedDraft] = useState('')
  const [doneDraft, setDoneDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [sessions, setSessions] = useState<DiarySessionTemplate[]>([])
  const [activeSession, setActiveSession] = useState<DiarySessionDetail | null>(null)
  const [startingSessionId, setStartingSessionId] = useState<string | null>(null)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [monthAnchor, setMonthAnchor] = useState(() => startOfMonth(todayISODate()))
  const plannedInputId = useId()
  const doneInputId = useId()
  const skipWatcherReload = useRef(false)
  const dirtyRef = useRef(false)
  const saveInFlight = useRef<Promise<void> | null>(null)
  const loadGeneration = useRef(0)
  const navInFlight = useRef<Promise<void> | null>(null)
  const latestDraft = useRef({
    selected,
    title,
    body,
    tags: [] as string[],
    accomplishments,
    exists: false
  })
  const entryDates = useMemo(() => new Set(items.map((item) => item.date)), [items])
  const listItems = useMemo(() => {
    if (entryDates.has(selected)) return items
    // Day jump can land on a day with no file yet — keep it visible in the rail.
    const placeholder: DiaryListItem = {
      date: selected,
      title: '',
      path: '',
      tags: [],
      accomplishmentCount: 0
    }
    return [placeholder, ...items]
  }, [items, selected, entryDates])

  latestDraft.current = {
    selected,
    title,
    body,
    tags: entry?.frontmatter.tags ?? [],
    accomplishments,
    exists: entry !== null
  }

  const refreshList = useCallback(async () => {
    const list = await window.etudes.diaryList()
    setItems(list)
  }, [])

  const refreshSessions = useCallback(async () => {
    try {
      const list = await window.etudes.sessionsList()
      setSessions(list)
    } catch {
      setSessions([])
    }
  }, [])

  const applyEntry = useCallback((found: DiaryEntry | null, date: string) => {
    setEntry(found)
    const stored = found?.frontmatter.title?.trim() ?? ''
    // Quiet default: no seeded "Today" / date-as-title junk labels.
    setTitle(isJunkDayTitle(stored, date) ? '' : stored)
    setBody(found?.body ?? '')
    setAccomplishments(found?.frontmatter.accomplishments ?? [])
    setPlannedDraft('')
    setDoneDraft('')
    dirtyRef.current = false
    setDirty(false)
    setStatus(null)
  }, [])

  const loadEntry = useCallback(
    async (date: string) => {
      const generation = ++loadGeneration.current
      setLoading(true)
      try {
        const found = await window.etudes.diaryGet(date)
        if (generation !== loadGeneration.current) return
        if (latestDraft.current.selected !== date) return
        applyEntry(found, date)
      } catch (err) {
        if (generation !== loadGeneration.current) return
        if (latestDraft.current.selected !== date) return
        // Corrupt/unreadable day must not keep the previous day's fields painted.
        applyEntry(null, date)
        setStatus(err instanceof Error ? err.message : 'Could not load day')
      } finally {
        if (generation === loadGeneration.current) setLoading(false)
      }
    },
    [applyEntry]
  )

  const persistDraft = useCallback(async (): Promise<void> => {
    if (saveInFlight.current) {
      await saveInFlight.current
      if (!dirtyRef.current) return
    }

    const draft = latestDraft.current
    const cleaned = draft.accomplishments
      .map((item) => ({ ...item, text: item.text.trim() }))
      .filter((item) => item.text.length > 0)
    const empty =
      !draft.title.trim() && !draft.body.trim() && cleaned.length === 0

    // Day jump onto an empty day must not create a junk file until the user types.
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
        await refreshList()
        if (latestDraft.current.selected !== draft.selected) return
        // Edits during save: keep local draft dirty; don't clobber with stale response.
        if (
          dirtyRef.current ||
          draftFingerprint(latestDraft.current) !== fingerprint
        ) {
          dirtyRef.current = true
          setDirty(true)
          setStatus(null)
          return
        }
        applyEntry(saved, draft.selected)
        setStatus('Saved')
      } finally {
        setSaving(false)
        saveInFlight.current = null
      }
    })()

    saveInFlight.current = run
    await run
  }, [applyEntry, refreshList])

  const flushIfDirty = useCallback(async (): Promise<void> => {
    if (!dirtyRef.current) return
    await persistDraft()
  }, [persistDraft])

  useEffect(() => {
    void refreshList()
    void refreshSessions()
    void loadEntry(selected)
  }, [refreshList, refreshSessions, loadEntry, selected])

  useEffect(() => {
    return window.etudes.onDataChanged((payload) => {
      if (payload.kind !== 'diary') return
      void refreshList()
      void refreshSessions()
      if (skipWatcherReload.current) {
        skipWatcherReload.current = false
        return
      }
      if (!dirtyRef.current) void loadEntry(selected)
    })
  }, [refreshList, refreshSessions, loadEntry, selected])

  useEffect(() => {
    if (!dirty || loading) return
    const timer = window.setTimeout(() => {
      void persistDraft()
    }, 400)
    return () => window.clearTimeout(timer)
  }, [dirty, loading, title, body, accomplishments, persistDraft])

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
      // Best-effort if navigation did not await flushDiaryIfNeeded.
      if (dirtyRef.current) void persistDraft()
    }
  }, [flushIfDirty, persistDraft])

  async function selectDay(date: string): Promise<void> {
    if (date === selected) {
      setCalendarOpen(false)
      return
    }
    const run = (async () => {
      if (navInFlight.current) await navInFlight.current
      await flushIfDirty()
      setSelected(date)
      setMonthAnchor(startOfMonth(date))
      setCalendarOpen(false)
    })()
    navInFlight.current = run.finally(() => {
      if (navInFlight.current === run) navInFlight.current = null
    })
    await run
  }

  async function jumpByDays(delta: number): Promise<void> {
    await selectDay(shiftISODate(latestDraft.current.selected, delta))
  }

  function toggleCalendar(): void {
    setMonthAnchor(startOfMonth(selected))
    setCalendarOpen((open) => !open)
  }

  async function startSession(template: DiarySessionTemplate): Promise<void> {
    await flushIfDirty()
    setStartingSessionId(template.id)
    setStatus(null)
    try {
      const detail = await window.etudes.sessionsGet(template.id)
      if (!detail) {
        setStatus('Session not found')
        return
      }
      setActiveSession(detail)
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not start session')
    } finally {
      setStartingSessionId(null)
    }
  }

  function handleSessionCompleted(saved: DiaryEntry): void {
    skipWatcherReload.current = true
    if (saved.date === selected) {
      applyEntry(saved, saved.date)
    }
    setActiveSession(null)
    setStatus('Logged to Done')
    void refreshList()
  }

  function markDirty(): void {
    dirtyRef.current = true
    setDirty(true)
    setStatus(null)
  }

  async function ensureToday(): Promise<void> {
    await selectDay(todayISODate())
  }

  function addItem(kind: 'planned' | 'done'): void {
    const text = (kind === 'planned' ? plannedDraft : doneDraft).trim()
    if (!text) return
    const next: DiaryAccomplishment =
      kind === 'planned'
        ? { id: newAccomplishmentId(), text, done: false }
        : { id: newAccomplishmentId(), text, done: true, completedAt: nowIso() }
    setAccomplishments((prev) => [...prev, next])
    if (kind === 'planned') setPlannedDraft('')
    else setDoneDraft('')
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
    markDirty()
  }

  function moveAccomplishment(id: string, direction: 'up' | 'down', wantDone: boolean): void {
    setAccomplishments((prev) => moveWithinDoneState(prev, id, direction, wantDone))
    markDirty()
  }

  const isToday = selected === todayISODate()
  const planned = accomplishments.filter((item) => !isAccomplishmentDone(item))
  const done = accomplishments.filter((item) => isAccomplishmentDone(item))
  const saveHint = saving ? 'Saving…' : status

  function listDayTitle(item: DiaryListItem): string {
    if (isJunkDayTitle(item.title, item.date)) return formatDayLabel(item.date)
    return item.title.trim()
  }

  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row">
      <div
        className={cn(
          'relative flex shrink-0 flex-col border-border bg-secondary/40',
          'border-b md:h-full md:w-64 md:border-b-0 md:border-r'
        )}
      >
        <div className="relative z-30 border-b border-border px-2 py-2 md:px-2.5 md:py-2.5">
          <div className="flex flex-col gap-1.5">
            <div className="flex h-8 items-center gap-0.5">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-8 flex-1 cursor-pointer px-2 text-xs"
                onClick={() => void jumpByDays(-1)}
              >
                Prev
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-8 flex-1 cursor-pointer px-2 text-xs"
                onClick={() => void ensureToday()}
              >
                Today
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-8 flex-1 cursor-pointer px-2 text-xs"
                onClick={() => void jumpByDays(1)}
              >
                Next
              </Button>
            </div>
            <div className="flex h-8 items-center gap-0.5">
              <button
                type="button"
                className="inline-flex h-8 min-w-0 flex-1 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-medium hover:bg-muted"
                onClick={toggleCalendar}
                aria-expanded={calendarOpen}
                aria-label="Jump to date"
              >
                <span className="truncate">{formatDayLabelShort(selected)}</span>
                <ChevronDown
                  className={cn(
                    'size-3.5 shrink-0 text-muted-foreground transition-transform',
                    calendarOpen && 'rotate-180'
                  )}
                />
              </button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className={cn('h-8 w-8 shrink-0 cursor-pointer p-0', calendarOpen && 'bg-muted')}
                aria-label="Open calendar"
                aria-pressed={calendarOpen}
                onClick={toggleCalendar}
              >
                <CalendarDays className="size-4" aria-hidden />
              </Button>
            </div>
          </div>

          {calendarOpen ? (
            <>
              <button
                type="button"
                className="fixed inset-0 z-40 cursor-default bg-transparent"
                aria-label="Dismiss calendar"
                onClick={() => setCalendarOpen(false)}
              />
              <div className="absolute left-2 right-2 top-full z-50 mt-1.5 md:left-2.5 md:right-2.5">
                <DayPickerPanel
                  selected={selected}
                  monthAnchor={monthAnchor}
                  entryDates={entryDates}
                  onSelect={(next) => void selectDay(next)}
                  onMonthChange={setMonthAnchor}
                />
              </div>
            </>
          ) : null}
        </div>

        <ul className="flex gap-1 overflow-x-auto p-2 md:min-h-0 md:flex-1 md:flex-col md:overflow-auto">
          {listItems.length === 0 ? (
            <li className="px-2 py-3 text-sm leading-relaxed text-muted-foreground md:py-4 md:text-xs">
              No days yet.
            </li>
          ) : (
            listItems.map((item) => {
              const itemIsToday = item.date === todayISODate()
              return (
                <li key={item.date} className="shrink-0 md:w-full">
                  <button
                    type="button"
                    className={cn(
                      'flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-left transition-colors md:w-full',
                      'min-h-11 min-w-[10.5rem] md:min-h-0 md:min-w-0',
                      selected === item.date ? 'bg-muted' : 'hover:bg-muted/50'
                    )}
                    onClick={() => void selectDay(item.date)}
                  >
                    <span
                      className={cn(
                        'flex size-10 shrink-0 flex-col items-center justify-center rounded-md border border-border bg-card tabular-nums',
                        selected === item.date && 'border-foreground/25 bg-background',
                        itemIsToday && selected !== item.date && 'ring-1 ring-border'
                      )}
                    >
                      <span className="text-[9px] font-medium uppercase leading-none text-muted-foreground">
                        {weekdayShort(item.date).slice(0, 3)}
                      </span>
                      <span className="mt-0.5 text-sm font-semibold leading-none">
                        {dayOfMonth(item.date)}
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{listDayTitle(item)}</span>
                      <span className="mt-0.5 flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {item.date}
                        </span>
                        {item.accomplishmentCount > 0 ? (
                          <span className="text-[11px] text-muted-foreground">
                            {item.accomplishmentCount}
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })
          )}
        </ul>
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-auto p-4 md:p-6">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-xs text-muted-foreground md:text-[11px]">
                <span className="font-medium text-foreground/80">{formatDayLabel(selected)}</span>
                <span className="font-mono">
                  {' '}
                  · {selected}
                  {isToday ? ' · today' : ''}
                </span>
              </p>
              <Input
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  markDirty()
                }}
                placeholder="Day title"
                className="h-12 border-0 bg-transparent px-0 text-xl font-semibold shadow-none focus-visible:ring-0 md:h-11"
                disabled={loading}
              />
            </div>
            {saveHint ? (
              <span className="shrink-0 self-end pb-2 text-xs text-muted-foreground">{saveHint}</span>
            ) : null}
          </div>

          <section className="space-y-3">
            <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Sessions
            </h2>
            {sessions.length === 0 ? (
              <p className="text-sm leading-relaxed text-muted-foreground">
                Session templates appear under diary/sessions/ in your data folder.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {sessions.map((session) => {
                  const hint = sessionLauncherHint(session)
                  const KindGlyph = sessionKindIcon(session.kind)
                  return (
                    <Button
                      key={session.id}
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="h-auto min-h-10 gap-2 px-3 py-2 md:min-h-8"
                      disabled={loading || startingSessionId === session.id}
                      onClick={() => void startSession(session)}
                    >
                      <KindGlyph
                        className="size-3.5 shrink-0 text-muted-foreground"
                        strokeWidth={1.75}
                        aria-hidden
                      />
                      <span className="text-left leading-tight">
                        <span className="block">
                          {startingSessionId === session.id ? 'Opening…' : session.title}
                        </span>
                        {hint ? (
                          <span className="block text-[10px] font-normal text-muted-foreground">
                            {hint}
                          </span>
                        ) : null}
                      </span>
                    </Button>
                  )
                })}
              </div>
            )}
          </section>

          <AccomplishmentSection
            title="Planned"
            items={planned}
            draft={plannedDraft}
            draftId={plannedInputId}
            draftPlaceholder="Plan something…"
            loading={loading}
            onDraftChange={setPlannedDraft}
            onAdd={() => addItem('planned')}
            onToggle={toggleAccomplishment}
            onUpdate={updateAccomplishment}
            onMove={(id, direction) => moveAccomplishment(id, direction, false)}
            onRemove={removeAccomplishment}
          />

          <AccomplishmentSection
            title="Done"
            items={done}
            draft={doneDraft}
            draftId={doneInputId}
            draftPlaceholder="Log something done…"
            loading={loading}
            doneList
            onDraftChange={setDoneDraft}
            onAdd={() => addItem('done')}
            onToggle={toggleAccomplishment}
            onUpdate={updateAccomplishment}
            onMove={(id, direction) => moveAccomplishment(id, direction, true)}
            onRemove={removeAccomplishment}
          />

          <section className="flex min-h-0 flex-1 flex-col gap-2">
            <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Notes
            </h2>
            <Textarea
              value={body}
              onChange={(e) => {
                setBody(e.target.value)
                markDirty()
              }}
              placeholder="Optional notes for the day…"
              className="min-h-[200px] flex-1 resize-none text-base leading-relaxed md:text-[13px]"
              disabled={loading}
            />
          </section>
        </div>
      </div>

      {activeSession ? (
        <SessionRunner
          date={selected}
          session={activeSession}
          onClose={() => setActiveSession(null)}
          onCompleted={handleSessionCompleted}
        />
      ) : null}
    </div>
  )
}

interface AccomplishmentSectionProps {
  title: string
  items: DiaryAccomplishment[]
  draft: string
  draftId: string
  draftPlaceholder: string
  loading: boolean
  doneList?: boolean
  onDraftChange: (value: string) => void
  onAdd: () => void
  onToggle: (id: string) => void
  onUpdate: (id: string, text: string) => void
  onMove: (id: string, direction: 'up' | 'down') => void
  onRemove: (id: string) => void
}

function AccomplishmentSection({
  title,
  items,
  draft,
  draftId,
  draftPlaceholder,
  loading,
  doneList = false,
  onDraftChange,
  onAdd,
  onToggle,
  onUpdate,
  onMove,
  onRemove
}: AccomplishmentSectionProps): React.JSX.Element {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {title}
        </h2>
        {items.length > 0 ? (
          <span className="font-mono text-xs text-muted-foreground md:text-[11px]">
            {items.length}
          </span>
        ) : null}
      </div>

      {items.length > 0 ? (
        <ul className="space-y-1">
          {items.map((item, index) => {
            const canMoveUp = index > 0
            const canMoveDown = index < items.length - 1
            return (
              <li
                key={item.id}
                className="group flex items-start gap-2 rounded-md px-0.5 py-0.5 transition-colors hover:bg-muted/40"
              >
                <button
                  type="button"
                  className={cn(
                    'mt-1.5 flex size-[18px] shrink-0 cursor-pointer items-center justify-center rounded-[5px] border-2 transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
                    doneList
                      ? 'border-foreground bg-foreground text-background'
                      : 'border-muted-foreground/40 bg-card hover:border-foreground/55'
                  )}
                  onClick={() => onToggle(item.id)}
                  disabled={loading}
                  aria-checked={doneList}
                  aria-label={doneList ? 'Mark planned' : 'Mark done'}
                  role="checkbox"
                >
                  {doneList ? <Check className="size-3" strokeWidth={3} aria-hidden /> : null}
                </button>
                <Input
                  value={item.text}
                  onChange={(e) => onUpdate(item.id, e.target.value)}
                  className={cn(
                    'h-11 flex-1 border-0 bg-transparent px-0 text-base shadow-none focus-visible:ring-0 md:h-9 md:text-[13px]',
                    doneList && 'text-muted-foreground line-through decoration-foreground/25'
                  )}
                  disabled={loading}
                />
                <div
                  className={cn(
                    'mt-0.5 flex shrink-0 items-center gap-0.5',
                    'opacity-100 md:opacity-0 md:transition-opacity md:group-focus-within:opacity-100 md:group-hover:opacity-100'
                  )}
                >
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="size-8 p-0 text-muted-foreground hover:text-foreground md:size-7"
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
                    className="size-8 p-0 text-muted-foreground hover:text-foreground md:size-7"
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
                    className="size-8 p-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive md:size-7"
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
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label htmlFor={draftId} className="sr-only">
          {draftPlaceholder}
        </label>
        <Input
          id={draftId}
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              onAdd()
            }
          }}
          placeholder={draftPlaceholder}
          className="h-11 text-base md:h-9 md:text-[13px]"
          disabled={loading}
        />
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="min-h-11 w-full gap-1.5 sm:w-auto md:min-h-8"
          onClick={onAdd}
          disabled={loading || !draft.trim()}
        >
          <Plus className="size-3.5" aria-hidden />
          Add
        </Button>
      </div>
    </section>
  )
}
