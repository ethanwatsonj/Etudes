import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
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
import type { DiarySessionDetail, DiarySessionTemplate } from '@/types/diary-sessions'
import { SessionRunner } from './SessionRunner'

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

function newAccomplishmentId(): string {
  return `a_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

function nowIso(): string {
  return new Date().toISOString()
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
  const plannedInputId = useId()
  const doneInputId = useId()
  const skipWatcherReload = useRef(false)
  const dirtyRef = useRef(false)
  const saveInFlight = useRef<Promise<void> | null>(null)
  const latestDraft = useRef({
    selected,
    title,
    body,
    tags: [] as string[],
    accomplishments
  })

  latestDraft.current = {
    selected,
    title,
    body,
    tags: entry?.frontmatter.tags ?? [],
    accomplishments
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
    setTitle(found?.frontmatter.title ?? (date === todayISODate() ? 'Today' : ''))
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
      setLoading(true)
      try {
        const found = await window.etudes.diaryGet(date)
        applyEntry(found, date)
      } finally {
        setLoading(false)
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
        if (latestDraft.current.selected === draft.selected) {
          applyEntry(saved, draft.selected)
          setStatus('Saved')
        } else {
          dirtyRef.current = false
          setDirty(false)
        }
        await refreshList()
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
    return () => {
      if (dirtyRef.current) void persistDraft()
    }
  }, [persistDraft])

  async function selectDay(date: string): Promise<void> {
    if (date === selected) return
    await flushIfDirty()
    setSelected(date)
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

  function handleSessionCompleted(entry: DiaryEntry): void {
    skipWatcherReload.current = true
    applyEntry(entry, selected)
    setActiveSession(null)
    setStatus('Logged to day')
    void refreshList()
  }

  function markDirty(): void {
    dirtyRef.current = true
    setDirty(true)
    setStatus(null)
  }

  async function ensureToday(): Promise<void> {
    await flushIfDirty()
    const today = todayISODate()
    setSelected(today)
    const existing = await window.etudes.diaryGet(today)
    if (existing) {
      applyEntry(existing, today)
      await refreshList()
      return
    }
    skipWatcherReload.current = true
    const created = await window.etudes.diaryUpsert({
      date: today,
      title: 'Today',
      body: '',
      accomplishments: []
    })
    applyEntry(created, today)
    setStatus('Created today')
    await refreshList()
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

  const isToday = selected === todayISODate()
  const hasEntry = entry !== null
  const planned = accomplishments.filter((item) => !isAccomplishmentDone(item))
  const done = accomplishments.filter((item) => isAccomplishmentDone(item))
  const saveHint = saving ? 'Saving…' : status

  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row">
      <div
        className={cn(
          'flex shrink-0 flex-col border-border bg-secondary/40',
          'border-b md:w-60 md:border-b-0 md:border-r'
        )}
      >
        <div className="flex items-center justify-end gap-2 border-b border-border px-3 py-2.5 md:py-3">
          <Button
            size="sm"
            variant="secondary"
            className="min-h-10 md:min-h-8"
            onClick={() => void ensureToday()}
          >
            Today
          </Button>
        </div>
        <ul className="flex gap-1 overflow-x-auto p-2 md:flex-1 md:flex-col md:overflow-auto">
          {items.length === 0 ? (
            <li className="px-2 py-3 text-sm leading-relaxed text-muted-foreground md:py-4 md:text-xs">
              No days yet. Start with Today.
            </li>
          ) : (
            items.map((item) => (
              <li key={item.date} className="shrink-0 md:w-full">
                <button
                  type="button"
                  className={cn(
                    'cursor-pointer rounded-md px-3 py-2.5 text-left transition-colors md:w-full md:px-2.5 md:py-2',
                    'min-h-11 min-w-[9.5rem] md:min-h-0 md:min-w-0',
                    selected === item.date ? 'bg-muted' : 'hover:bg-muted/50'
                  )}
                  onClick={() => void selectDay(item.date)}
                >
                  <span className="block truncate text-sm font-medium">{item.title}</span>
                  <span className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-muted-foreground md:text-[11px]">
                      {item.date}
                    </span>
                    {item.accomplishmentCount > 0 ? (
                      <span className="text-xs text-muted-foreground md:text-[11px]">
                        {item.accomplishmentCount}
                      </span>
                    ) : null}
                  </span>
                </button>
              </li>
            ))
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
                  {!hasEntry && !loading ? ' · new' : ''}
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
                {sessions.map((session) => (
                  <Button
                    key={session.id}
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="min-h-10 md:min-h-8"
                    disabled={loading || startingSessionId === session.id}
                    onClick={() => void startSession(session)}
                  >
                    {startingSessionId === session.id ? 'Opening…' : session.title}
                  </Button>
                ))}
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
            emptyLabel="Nothing planned"
            onDraftChange={setPlannedDraft}
            onAdd={() => addItem('planned')}
            onToggle={toggleAccomplishment}
            onUpdate={updateAccomplishment}
            onRemove={removeAccomplishment}
          />

          <AccomplishmentSection
            title="Done"
            items={done}
            draft={doneDraft}
            draftId={doneInputId}
            draftPlaceholder="Log something done…"
            loading={loading}
            emptyLabel="Nothing logged"
            doneList
            onDraftChange={setDoneDraft}
            onAdd={() => addItem('done')}
            onToggle={toggleAccomplishment}
            onUpdate={updateAccomplishment}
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
  emptyLabel: string
  doneList?: boolean
  onDraftChange: (value: string) => void
  onAdd: () => void
  onToggle: (id: string) => void
  onUpdate: (id: string, text: string) => void
  onRemove: (id: string) => void
}

function AccomplishmentSection({
  title,
  items,
  draft,
  draftId,
  draftPlaceholder,
  loading,
  emptyLabel,
  doneList = false,
  onDraftChange,
  onAdd,
  onToggle,
  onUpdate,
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

      {items.length === 0 ? (
        <p className="text-sm leading-relaxed text-muted-foreground">{emptyLabel}</p>
      ) : (
        <ul className="space-y-1.5">
          {items.map((item) => (
            <li key={item.id} className="group flex items-start gap-2">
              <button
                type="button"
                className={cn(
                  'mt-1.5 flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-[5px] border transition-colors',
                  doneList
                    ? 'border-foreground/80 bg-foreground text-background'
                    : 'border-border bg-card hover:border-foreground/40'
                )}
                onClick={() => onToggle(item.id)}
                disabled={loading}
                aria-label={doneList ? 'Mark planned' : 'Mark done'}
              >
                {doneList ? <Check className="size-3.5" strokeWidth={2.5} aria-hidden /> : null}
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
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="mt-0.5 size-9 shrink-0 p-0 text-muted-foreground opacity-70 hover:opacity-100 md:size-8 md:opacity-0 md:group-hover:opacity-100"
                onClick={() => onRemove(item.id)}
                disabled={loading}
                aria-label="Remove"
              >
                <X className="size-4" aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}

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
