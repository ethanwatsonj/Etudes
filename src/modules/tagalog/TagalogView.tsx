import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { isTutorAvailable } from '@/modules/tagalog/tutor-port'
import type {
  TagalogPracticeTab,
  TagalogProfile,
  TagalogProgressEvent,
  TagalogReading,
  TagalogResource,
  TagalogVocabCard
} from '@/types/tagalog'

type TagalogPane = 'home' | 'practice' | 'resources'

export function TagalogView(): React.JSX.Element {
  const [pane, setPane] = useState<TagalogPane>('home')
  const [practiceTab, setPracticeTab] = useState<TagalogPracticeTab>('reading')
  const [profile, setProfile] = useState<TagalogProfile | null>(null)
  const [resources, setResources] = useState<TagalogResource[]>([])
  const [cards, setCards] = useState<TagalogVocabCard[]>([])
  const [reading, setReading] = useState<TagalogReading[]>([])
  const [progress, setProgress] = useState<TagalogProgressEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState<string | null>(null)

  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [notes, setNotes] = useState('')
  const [savingResource, setSavingResource] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const [nextProfile, nextResources, nextCards, nextReading, nextProgress] = await Promise.all([
        window.etudes.tagalogGetProfile(),
        window.etudes.tagalogListResources(),
        window.etudes.tagalogListCards(),
        window.etudes.tagalogListReading(),
        window.etudes.tagalogListProgress(20)
      ])
      setProfile(nextProfile)
      setResources(nextResources)
      setCards(nextCards)
      setReading(nextReading)
      setProgress(nextProgress)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    return window.etudes.onDataChanged((payload) => {
      if (payload.kind === 'tagalog') void refresh()
    })
  }, [refresh])

  async function addResource(): Promise<void> {
    if (!title.trim() || !url.trim()) return
    setSavingResource(true)
    try {
      await window.etudes.tagalogUpsertResource({
        title: title.trim(),
        url: url.trim(),
        notes: notes.trim()
      })
      setTitle('')
      setUrl('')
      setNotes('')
      setStatus('Resource saved')
      await refresh()
    } finally {
      setSavingResource(false)
    }
  }

  async function logPractice(kind: TagalogProgressEvent['kind'], ref: string): Promise<void> {
    await window.etudes.tagalogAppendProgress({
      at: new Date().toISOString(),
      kind,
      ref,
      result: 'stub'
    })
    setStatus(`Logged ${kind}`)
    await refresh()
  }

  async function toggleVoicePref(): Promise<void> {
    if (!profile) return
    const next = await window.etudes.tagalogSaveProfile({
      prefs: {
        ...profile.prefs,
        voiceWhenAvailable: !profile.prefs.voiceWhenAvailable
      }
    })
    setProfile(next)
    setStatus('Preference saved')
  }

  const panes: { id: TagalogPane; label: string }[] = [
    { id: 'home', label: 'Where I am' },
    { id: 'practice', label: 'Practice' },
    { id: 'resources', label: 'Resources' }
  ]

  const practiceTabs: { id: TagalogPracticeTab; label: string }[] = [
    { id: 'reading', label: 'Reading' },
    { id: 'flashcards', label: 'Cards' },
    { id: 'conversation', label: 'Conversation' }
  ]

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-4 md:gap-6 md:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Tagalog</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            File-backed learning stubs — profile, resources, practice loops.
          </p>
        </div>
        {status ? <span className="text-xs text-muted-foreground">{status}</span> : null}
      </div>

      <div className="flex flex-wrap gap-1 border-b border-border pb-2">
        {panes.map((item) => (
          <button
            key={item.id}
            type="button"
            className={cn(
              'min-h-10 cursor-pointer rounded-md px-3 py-2 text-sm transition-colors md:min-h-0 md:py-1.5',
              pane === item.id
                ? 'bg-card text-foreground'
                : 'text-muted-foreground hover:bg-card/70 hover:text-foreground'
            )}
            onClick={() => setPane(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading && !profile ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : null}

      {pane === 'home' && profile ? (
        <div className="flex flex-col gap-5">
          <section className="space-y-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Level</p>
            <p className="text-lg font-medium">
              {profile.level.selfLabel}
              {profile.level.cefr ? (
                <span className="ml-2 font-mono text-sm text-muted-foreground">
                  {profile.level.cefr}
                </span>
              ) : null}
            </p>
          </section>

          <section className="space-y-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Goals</p>
            <ul className="list-inside list-disc space-y-1 text-sm">
              {profile.goals.map((goal) => (
                <li key={goal}>{goal}</li>
              ))}
            </ul>
          </section>

          <section className="space-y-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Today</p>
            <p className="text-sm text-muted-foreground">
              Target {profile.prefs.dailyMinutesTarget} minutes · Focus:{' '}
              {profile.focus.join(', ') || '—'}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button size="sm" onClick={() => setPane('practice')}>
                Practice today
              </Button>
              <Button size="sm" variant="outline" onClick={() => void toggleVoicePref()}>
                Voice when available: {profile.prefs.voiceWhenAvailable ? 'on' : 'off'}
              </Button>
            </div>
            {!isTutorAvailable() ? (
              <p className="text-xs text-muted-foreground">
                Tutor hooks are stubbed — add an AI key in Settings; provider adapter comes next.
                Practice still works offline.
              </p>
            ) : null}
          </section>

          <section className="space-y-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Recent progress</p>
            {progress.length === 0 ? (
              <p className="text-sm text-muted-foreground">No practice events yet.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {progress.slice(0, 5).map((event, index) => (
                  <li key={`${event.at}-${index}`} className="font-mono text-xs text-muted-foreground">
                    {event.at.slice(0, 19)} · {event.kind}
                    {event.ref ? ` · ${event.ref}` : ''}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}

      {pane === 'practice' ? (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap gap-1">
            {practiceTabs.map((item) => (
              <button
                key={item.id}
                type="button"
                className={cn(
                  'min-h-10 cursor-pointer rounded-md px-3 py-2 text-sm transition-colors md:min-h-0 md:py-1.5',
                  practiceTab === item.id
                    ? 'bg-card text-foreground'
                    : 'text-muted-foreground hover:bg-card/70 hover:text-foreground'
                )}
                onClick={() => setPracticeTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {practiceTab === 'reading' ? (
            <section className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Passages from <span className="font-mono text-xs">tagalog/reading/*.md</span>. Drop
                files in the data root to see them here.
              </p>
              {reading.length === 0 ? (
                <p className="text-sm text-muted-foreground">No reading files yet.</p>
              ) : (
                <ul className="space-y-2">
                  {reading.map((item) => (
                    <li
                      key={item.frontmatter.id}
                      className="flex items-center justify-between gap-3 rounded-md border border-border bg-card px-3 py-2"
                    >
                      <div>
                        <p className="text-sm font-medium">{item.frontmatter.title}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {item.filename}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void logPractice('read', item.frontmatter.id)}
                      >
                        Mark read
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}

          {practiceTab === 'flashcards' ? (
            <section className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Cards from <span className="font-mono text-xs">tagalog/vocab/cards.jsonl</span>.
                Review UI is a stub — due count only for now.
              </p>
              <p className="text-2xl font-semibold tabular-nums">{cards.length}</p>
              <p className="text-sm text-muted-foreground">cards on file</p>
              <Button
                size="sm"
                variant="secondary"
                disabled={cards.length === 0}
                onClick={() => void logPractice('flashcard', cards[0]?.id ?? 'deck')}
              >
                Log stub review
              </Button>
            </section>
          ) : null}

          {practiceTab === 'conversation' ? (
            <section className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Text conversation for now. Sessions will write to{' '}
                <span className="font-mono text-xs">tagalog/sessions/YYYY/MM/</span> when the loop
                lands. Voice uses the same shape once STT is ready.
              </p>
              <Button
                size="sm"
                onClick={() => void logPractice('conversation', 'stub-session')}
              >
                Log stub session
              </Button>
            </section>
          ) : null}
        </div>
      ) : null}

      {pane === 'resources' ? (
        <div className="flex flex-col gap-6">
          <section className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Curated free links as Markdown under{' '}
              <span className="font-mono text-xs">tagalog/resources/</span>.
            </p>
            {resources.length === 0 ? (
              <p className="text-sm text-muted-foreground">No resources yet — add one below.</p>
            ) : (
              <ul className="space-y-2">
                {resources.map((item) => (
                  <li
                    key={item.frontmatter.id}
                    className="rounded-md border border-border bg-card px-3 py-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{item.frontmatter.title}</p>
                        <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
                          {item.frontmatter.url || '—'}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                        {item.frontmatter.kind}
                        {item.frontmatter.level ? ` · ${item.frontmatter.level}` : ''}
                      </span>
                    </div>
                    {item.body.trim() ? (
                      <p className="mt-2 text-sm text-muted-foreground">{item.body.trim()}</p>
                    ) : null}
                    {item.frontmatter.url ? (
                      <div className="mt-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => window.open(item.frontmatter.url, '_blank', 'noopener')}
                        >
                          Open URL
                        </Button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-medium">Add resource</h3>
            <div className="grid gap-2">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Title"
              />
              <Input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://…"
              />
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Why it’s useful…"
                className="min-h-[88px]"
              />
              <div>
                <Button
                  size="sm"
                  disabled={savingResource || !title.trim() || !url.trim()}
                  onClick={() => void addResource()}
                >
                  {savingResource ? 'Saving…' : 'Add resource'}
                </Button>
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  )
}
