import { useCallback, useEffect, useId, useRef, useState } from 'react'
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
  DiarySessionTemplate
} from '@/types/diary-sessions'
import { registerDiaryFlush } from './diary-flush'
import { SessionRunner } from './SessionRunner'

type InteractTab = 'next' | 'planned' | 'done'

function sessionKindIcon(kind: DiarySessionKind): LucideIcon {
  if (kind === 'timer') return Timer
  if (kind === 'guided') return ListOrdered
  return ExternalLink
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

function draftFingerprint(draft: {
  accomplishments: DiaryAccomplishment[]
}): string {
  return JSON.stringify({ accomplishments: draft.accomplishments })
}

export function DiaryView(): React.JSX.Element {
  // Not day-based in the UI — always the running today file under the hood.
  const workingDate = todayISODate()
  const [entry, setEntry] = useState<DiaryEntry | null>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [accomplishments, setAccomplishments] = useState<DiaryAccomplishment[]>([])
  const [plannedDraft, setPlannedDraft] = useState('')
  const [doneDraft, setDoneDraft] = useState('')
  const [interactTab, setInteractTab] = useState<InteractTab>('next')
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
    // Notes removed from UI — keep body only so we don't wipe existing files on save.
    setBody(found?.body ?? '')
    setAccomplishments(found?.frontmatter.accomplishments ?? [])
    setPlannedDraft('')
    setDoneDraft('')
    dirtyRef.current = false
    setDirty(false)
    setStatus(null)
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
    if (saved.date === todayISODate()) {
      applyEntry(saved)
    }
    setActiveSession(null)
    setInteractTab('done')
    setStatus('Logged to Done')
  }

  function markDirty(): void {
    dirtyRef.current = true
    setDirty(true)
    setStatus(null)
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

  const planned = accomplishments.filter((item) => !isAccomplishmentDone(item))
  const done = accomplishments.filter((item) => isAccomplishmentDone(item))
  const saveHint = saving ? 'Saving…' : status

  const interactTabs: { id: InteractTab; label: string }[] = [
    { id: 'next', label: 'What’s next' },
    { id: 'planned', label: 'Planned' },
    { id: 'done', label: 'Done' }
  ]

  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row">
      {/* Left: planned / done items */}
      <aside
        className={cn(
          'flex min-h-0 shrink-0 flex-col border-border bg-secondary/30',
          'border-b md:h-full md:w-[min(100%,24rem)] md:border-b-0 md:border-r'
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border/60 px-4 py-3">
          <h2 className="text-[15px] font-semibold tracking-tight">Accomplishments</h2>
          {saveHint ? (
            <span className="text-[11px] text-muted-foreground">{saveHint}</span>
          ) : null}
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-auto px-3.5 py-4">
          <AccomplishmentSection
            title="Planned"
            emptyHint="Nothing planned"
            items={planned}
            loading={loading}
            emphasized={interactTab === 'planned'}
            onToggle={toggleAccomplishment}
            onUpdate={updateAccomplishment}
            onMove={(id, direction) => moveAccomplishment(id, direction, false)}
            onRemove={removeAccomplishment}
          />

          <AccomplishmentSection
            title="Done"
            emptyHint="Nothing logged yet"
            items={done}
            loading={loading}
            doneList
            emphasized={interactTab === 'done'}
            onToggle={toggleAccomplishment}
            onUpdate={updateAccomplishment}
            onMove={(id, direction) => moveAccomplishment(id, direction, true)}
            onRemove={removeAccomplishment}
          />
        </div>
      </aside>

      {/* Right: how to accomplish + What’s next / Planned / Done interaction */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-auto px-5 py-6 md:px-8 md:py-8">
          <div className="flex flex-wrap gap-1" role="tablist" aria-label="Interaction">
            {interactTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={interactTab === tab.id}
                className={cn(
                  'h-9 cursor-pointer rounded-lg px-3 text-[13px] transition-colors',
                  interactTab === tab.id
                    ? 'bg-muted font-medium text-foreground'
                    : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                )}
                onClick={() => setInteractTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {interactTab === 'next' ? (
            <div className="rounded-2xl bg-card px-4 py-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] ring-1 ring-border/50">
              <label
                htmlFor={plannedInputId}
                className="mb-2 block text-[11px] font-medium text-muted-foreground"
              >
                What’s next
              </label>
              <div className="flex items-center gap-2">
                <Input
                  id={plannedInputId}
                  value={plannedDraft}
                  onChange={(e) => setPlannedDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addItem('planned')
                    }
                  }}
                  placeholder="Add to Planned…"
                  className="h-11 flex-1 border-0 bg-transparent px-0 text-[15px] shadow-none placeholder:text-muted-foreground/70 focus-visible:ring-0"
                  disabled={loading}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-10 w-10 shrink-0 cursor-pointer rounded-full p-0 text-muted-foreground hover:bg-[#8ECCFA]/15 hover:text-foreground disabled:opacity-30"
                  onClick={() => addItem('planned')}
                  disabled={loading || !plannedDraft.trim()}
                  aria-label="Add planned"
                >
                  <Plus className="size-4" aria-hidden />
                </Button>
              </div>
            </div>
          ) : null}

          {interactTab === 'planned' ? (
            <p className="text-sm leading-relaxed text-muted-foreground">
              Pick a way to work a Planned item — timer, guided steps, or a video.
            </p>
          ) : null}

          {interactTab === 'done' ? (
            <div className="rounded-2xl bg-card px-4 py-4 ring-1 ring-border/50">
              <label
                htmlFor={doneInputId}
                className="mb-2 block text-[11px] font-medium text-muted-foreground"
              >
                Log to Done
              </label>
              <Input
                id={doneInputId}
                value={doneDraft}
                onChange={(e) => setDoneDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addItem('done')
                  }
                }}
                placeholder="Already finished? Add it…"
                className="h-11 border-0 bg-transparent px-0 text-[15px] shadow-none placeholder:text-muted-foreground/70 focus-visible:ring-0"
                disabled={loading}
              />
            </div>
          ) : null}

          <section className="space-y-3">
            <h2 className="text-[12px] font-medium text-muted-foreground">How</h2>
            {sessions.length === 0 ? (
              <p className="text-sm leading-relaxed text-muted-foreground">
                Session templates (timer, yoga video, …) live under diary/sessions/ in your data
                folder.
              </p>
            ) : (
              <div className="flex flex-col gap-2 sm:max-w-md">
                {sessions.map((session) => {
                  const KindGlyph = sessionKindIcon(session.kind)
                  return (
                    <Button
                      key={session.id}
                      type="button"
                      variant="secondary"
                      className="h-12 cursor-pointer justify-start gap-3 rounded-xl px-4 text-[15px]"
                      disabled={loading || startingSessionId === session.id}
                      onClick={() => void startSession(session)}
                    >
                      <KindGlyph
                        className="size-4 shrink-0 text-muted-foreground"
                        strokeWidth={1.75}
                        aria-hidden
                      />
                      <span className="truncate">
                        {startingSessionId === session.id ? 'Opening…' : session.title}
                      </span>
                    </Button>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {activeSession
        ? createPortal(
            <SessionRunner
              date={workingDate}
              session={activeSession}
              onClose={() => setActiveSession(null)}
              onCompleted={handleSessionCompleted}
            />,
            document.body
          )
        : null}
    </div>
  )
}

interface AccomplishmentSectionProps {
  title: string
  emptyHint: string
  items: DiaryAccomplishment[]
  loading: boolean
  doneList?: boolean
  emphasized?: boolean
  onToggle: (id: string) => void
  onUpdate: (id: string, text: string) => void
  onMove: (id: string, direction: 'up' | 'down') => void
  onRemove: (id: string) => void
}

function AccomplishmentSection({
  title,
  emptyHint,
  items,
  loading,
  doneList = false,
  emphasized = false,
  onToggle,
  onUpdate,
  onMove,
  onRemove
}: AccomplishmentSectionProps): React.JSX.Element {
  return (
    <section className={cn('space-y-2.5', emphasized && 'rounded-2xl bg-card/40 p-2 ring-1 ring-[#8ECCFA]/25')}>
      <div className="flex items-baseline justify-between gap-3 px-0.5">
        <h2 className="text-[12px] font-medium text-muted-foreground">{title}</h2>
        {items.length > 0 ? (
          <span className="text-[11px] tabular-nums text-muted-foreground/80">{items.length}</span>
        ) : null}
      </div>

      {items.length === 0 ? (
        doneList ? (
          <div
            className={cn(
              'flex min-h-[4.5rem] items-center justify-center rounded-2xl px-4 py-5',
              'border border-dashed border-border/80 bg-transparent'
            )}
          >
            <p className="text-center text-[13px] leading-relaxed text-muted-foreground/75">
              {emptyHint}
            </p>
          </div>
        ) : (
          <p className="px-0.5 text-[13px] leading-relaxed text-muted-foreground/70">{emptyHint}</p>
        )
      ) : (
        <ul className="space-y-2">
          {items.map((item, index) => {
            const canMoveUp = index > 0
            const canMoveDown = index < items.length - 1
            return (
              <li
                key={item.id}
                className={cn(
                  'group flex items-start gap-2.5 rounded-2xl px-3 py-2.5 transition-colors',
                  'bg-card/80 ring-1 ring-border/40',
                  'hover:ring-border/70',
                  doneList && 'bg-card/50'
                )}
              >
                <button
                  type="button"
                  className={cn(
                    'mt-0.5 flex size-[18px] shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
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
                <Input
                  value={item.text}
                  onChange={(e) => onUpdate(item.id, e.target.value)}
                  className={cn(
                    'h-auto min-h-8 flex-1 border-0 bg-transparent px-0 py-0.5 text-[13.5px] leading-snug shadow-none focus-visible:ring-0',
                    doneList && 'text-muted-foreground'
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
                    className="size-7 cursor-pointer p-0 text-muted-foreground hover:text-foreground"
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
                    className="size-7 cursor-pointer p-0 text-muted-foreground hover:text-foreground"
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
