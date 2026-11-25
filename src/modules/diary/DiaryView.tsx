import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn, todayISODate } from '@/lib/utils'
import type { DiaryAccomplishment, DiaryEntry, DiaryListItem } from '@/types/diary'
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

export function DiaryView(): React.JSX.Element {
  const [items, setItems] = useState<DiaryListItem[]>([])
  const [selected, setSelected] = useState<string>(todayISODate())
  const [entry, setEntry] = useState<DiaryEntry | null>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [accomplishments, setAccomplishments] = useState<DiaryAccomplishment[]>([])
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [sessions, setSessions] = useState<DiarySessionTemplate[]>([])
  const [activeSession, setActiveSession] = useState<DiarySessionDetail | null>(null)
  const [startingSessionId, setStartingSessionId] = useState<string | null>(null)
  const draftInputId = useId()
  const skipWatcherReload = useRef(false)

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
    setDraft('')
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
      if (!dirty) void loadEntry(selected)
    })
  }, [refreshList, refreshSessions, loadEntry, selected, dirty])

  async function startSession(template: DiarySessionTemplate): Promise<void> {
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
    setDirty(true)
    setStatus(null)
  }

  async function ensureToday(): Promise<void> {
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

  function addAccomplishment(): void {
    const text = draft.trim()
    if (!text) return
    setAccomplishments((prev) => [...prev, { id: newAccomplishmentId(), text }])
    setDraft('')
    markDirty()
  }

  function updateAccomplishment(id: string, text: string): void {
    setAccomplishments((prev) => prev.map((item) => (item.id === id ? { ...item, text } : item)))
    markDirty()
  }

  function removeAccomplishment(id: string): void {
    setAccomplishments((prev) => prev.filter((item) => item.id !== id))
    markDirty()
  }

  const save = useCallback(async (): Promise<void> => {
    const cleaned = accomplishments
      .map((item) => ({ ...item, text: item.text.trim() }))
      .filter((item) => item.text.length > 0)

    setSaving(true)
    try {
      skipWatcherReload.current = true
      const saved = await window.etudes.diaryUpsert({
        date: selected,
        title,
        body,
        tags: entry?.frontmatter.tags ?? [],
        accomplishments: cleaned
      })
      applyEntry(saved, selected)
      setStatus('Saved')
      await refreshList()
    } finally {
      setSaving(false)
    }
  }, [accomplishments, applyEntry, body, entry?.frontmatter.tags, refreshList, selected, title])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        void save()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [save])

  const isToday = selected === todayISODate()
  const hasEntry = entry !== null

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
        {/* Phone: horizontal day chips; desktop: vertical list */}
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
                  onClick={() => setSelected(item.date)}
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
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 self-end pb-1">
              {status ? <span className="text-xs text-muted-foreground">{status}</span> : null}
              {dirty ? <span className="text-xs text-muted-foreground">Unsaved</span> : null}
              <Button
                size="sm"
                className="min-h-10 min-w-20 md:min-h-8"
                disabled={saving || loading}
                onClick={() => void save()}
              >
                {saving ? 'Saving…' : hasEntry ? 'Save' : 'Create'}
              </Button>
            </div>
          </div>

          <section className="space-y-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Sessions
              </h2>
              <span className="text-xs text-muted-foreground md:text-[11px]">
                {sessions.length === 0 ? 'None yet' : 'Launch & log'}
              </span>
            </div>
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

          <section className="space-y-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Accomplishments
              </h2>
              <span className="text-xs text-muted-foreground md:text-[11px]">
                {accomplishments.length === 0
                  ? 'None yet'
                  : `${accomplishments.length} item${accomplishments.length === 1 ? '' : 's'}`}
              </span>
            </div>

            <ul className="space-y-2">
              {accomplishments.map((item, index) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-2 sm:flex-row sm:items-start"
                >
                  <span className="hidden w-5 shrink-0 text-right font-mono text-[11px] text-muted-foreground sm:mt-2.5 sm:block">
                    {index + 1}
                  </span>
                  <Input
                    value={item.text}
                    onChange={(e) => updateAccomplishment(item.id, e.target.value)}
                    className="h-11 flex-1 text-base md:h-9 md:text-[13px]"
                    disabled={loading}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="min-h-10 shrink-0 self-end text-muted-foreground sm:self-start md:min-h-8"
                    onClick={() => removeAccomplishment(item.id)}
                    disabled={loading}
                    aria-label="Remove accomplishment"
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <label htmlFor={draftInputId} className="sr-only">
                Add accomplishment
              </label>
              <Input
                id={draftInputId}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addAccomplishment()
                  }
                }}
                placeholder="Add an accomplishment…"
                className="h-11 text-base md:h-9 md:text-[13px]"
                disabled={loading}
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="min-h-11 w-full sm:w-auto md:min-h-8"
                onClick={addAccomplishment}
                disabled={loading || !draft.trim()}
              >
                Add
              </Button>
            </div>
          </section>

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
