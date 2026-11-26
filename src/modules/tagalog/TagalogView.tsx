import { useCallback, useEffect, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { TAGALOG_LESSONS, type Lesson } from '@/modules/tagalog/lessons'
import { SpeakDrill } from '@/modules/tagalog/SpeakDrill'
import { isSpeechAvailable } from '@/modules/tagalog/tts'
import type {
  TagalogProfile,
  TagalogProgressEvent,
  TagalogResource
} from '@/types/tagalog'

type TagalogPane = 'practice' | 'home' | 'resources'

export function TagalogView(): React.JSX.Element {
  const [pane, setPane] = useState<TagalogPane>('practice')
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null)
  const [profile, setProfile] = useState<TagalogProfile | null>(null)
  const [resources, setResources] = useState<TagalogResource[]>([])
  const [progress, setProgress] = useState<TagalogProgressEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState<string | null>(null)

  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [notes, setNotes] = useState('')
  const [savingResource, setSavingResource] = useState(false)

  const speechOk = isSpeechAvailable()
  const voiceEvents = progress.filter((e) => e.kind === 'voice')

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const [nextProfile, nextResources, nextProgress] = await Promise.all([
        window.etudes.tagalogGetProfile(),
        window.etudes.tagalogListResources(),
        window.etudes.tagalogListProgress(40)
      ])
      setProfile(nextProfile)
      setResources(nextResources)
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

  async function logVoice(ref: string, result: string): Promise<void> {
    await window.etudes.tagalogAppendProgress({
      at: new Date().toISOString(),
      kind: 'voice',
      ref,
      result
    })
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
    { id: 'practice', label: 'Practice' },
    { id: 'home', label: 'Progress' },
    { id: 'resources', label: 'Resources' }
  ]

  return (
    <div className="h-full min-h-0 min-w-0 w-full overflow-auto">
      <div className="mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-5 p-4 md:gap-6 md:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight">Tagalog</h2>
          <p className="mt-1 text-sm text-muted-foreground">Listen · say aloud · check</p>
        </div>
        {status ? <span className="shrink-0 text-xs text-muted-foreground">{status}</span> : null}
      </div>

      {!activeLesson ? (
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
      ) : null}

      {loading && !profile ? <p className="text-sm text-muted-foreground">Loading…</p> : null}

      {pane === 'practice' ? (
        activeLesson ? (
          <SpeakDrill
            lesson={activeLesson}
            onExit={() => setActiveLesson(null)}
            onProgress={(item, result) => {
              void logVoice(`${activeLesson.id}/${item.id}`, result)
            }}
          />
        ) : (
          <div className="flex flex-col gap-4">
            {!speechOk ? (
              <p className="rounded-lg bg-muted/40 px-3 py-2 text-[13px] text-muted-foreground">
                System speech isn’t available — you can still self-check after peeking.
              </p>
            ) : null}

            <ul className="space-y-2">
              {TAGALOG_LESSONS.map((lesson) => (
                <li key={lesson.id}>
                  <button
                    type="button"
                    className={cn(
                      'flex w-full cursor-pointer items-center gap-3 rounded-xl border border-border',
                      'bg-card px-4 py-3.5 text-left transition-colors hover:bg-muted/40'
                    )}
                    onClick={() => {
                      setStatus(null)
                      setActiveLesson(lesson)
                    }}
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#8ECCFA]/22">
                      <Volume2 className="size-5 text-foreground" strokeWidth={1.75} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-medium">{lesson.title}</span>
                      <span className="mt-0.5 block text-[13px] text-muted-foreground">
                        {lesson.blurb}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                      {lesson.items.length}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )
      ) : null}

      {pane === 'home' && profile && !activeLesson ? (
        <div className="flex flex-col gap-5">
          <section className="space-y-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Focus</p>
            <p className="text-sm text-muted-foreground">
              {profile.focus.join(' · ') || 'Listening & speaking'} · {profile.prefs.dailyMinutesTarget}{' '}
              min/day
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button size="sm" className="cursor-pointer" onClick={() => setPane('practice')}>
                Practice
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="cursor-pointer"
                onClick={() => void toggleVoicePref()}
              >
                Prefer voice: {profile.prefs.voiceWhenAvailable ? 'on' : 'off'}
              </Button>
            </div>
          </section>

          <section className="space-y-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Said aloud</p>
            {voiceEvents.length === 0 ? (
              <p className="text-sm text-muted-foreground">No listen/speak reps yet.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {voiceEvents.slice(0, 8).map((event, index) => (
                  <li
                    key={`${event.at}-${index}`}
                    className="font-mono text-xs text-muted-foreground"
                  >
                    {event.at.slice(0, 19)} · {event.result ?? '—'}
                    {event.ref ? ` · ${event.ref}` : ''}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}

      {pane === 'resources' && !activeLesson ? (
        <div className="flex flex-col gap-6">
          <section className="space-y-3">
            <p className="text-sm text-muted-foreground">Optional links — practice doesn’t need them.</p>
            {resources.length === 0 ? (
              <p className="text-sm text-muted-foreground">None yet.</p>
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
                    </div>
                    {item.frontmatter.url ? (
                      <div className="mt-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="cursor-pointer"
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
                  className="cursor-pointer"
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
    </div>
  )
}
