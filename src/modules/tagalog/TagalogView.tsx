import { useCallback, useEffect, useMemo, useState } from 'react'
import { Flame, Headphones, Lock, Mic } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import {
  TAGALOG_SECTIONS,
  TAGALOG_UNITS,
  getLesson,
  getSection,
  getUnit,
  type Lesson
} from '@/modules/tagalog/lessons'
import {
  currentLessonId,
  isLessonComplete,
  isLessonUnlocked,
  lessonCompletionRatio,
  voiceStreakDays
} from '@/modules/tagalog/path'
import { SpeakDrill } from '@/modules/tagalog/SpeakDrill'
import { isSpeechAvailable } from '@/modules/tagalog/tts'
import type {
  TagalogProfile,
  TagalogProgressEvent,
  TagalogResource
} from '@/types/tagalog'

type TagalogPane = 'path' | 'today' | 'resources'

const CURATED_LINKS: { title: string; url: string; note: string }[] = [
  {
    title: 'Wiktionary · Tagalog',
    url: 'https://en.wiktionary.org/wiki/Category:Tagalog_lemmas',
    note: 'CC BY-SA dictionary lemmas — free lookup.'
  },
  {
    title: 'Tagalog.com',
    url: 'https://www.tagalog.com/',
    note: 'Free Tagalog reference / word notes.'
  },
  {
    title: 'TagalogLang',
    url: 'https://www.tagaloglang.com/',
    note: 'Free grammar & phrase pages.'
  },
  {
    title: 'Forvo · Tagalog',
    url: 'https://forvo.com/languages/tl/',
    note: 'Native pronunciation clips (optional; cite when you use).'
  }
]

export function TagalogView(): React.JSX.Element {
  const [pane, setPane] = useState<TagalogPane>('path')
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
  const streak = useMemo(() => voiceStreakDays(progress), [progress])
  const focusId = useMemo(() => currentLessonId(progress), [progress])
  const focusLesson = getLesson(focusId)
  const focusUnit = focusLesson ? getUnit(focusLesson.unitId) : undefined
  const focusSection = focusUnit ? getSection(focusUnit.sectionId) : undefined

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const [nextProfile, nextResources, nextProgress] = await Promise.all([
        window.etudes.tagalogGetProfile(),
        window.etudes.tagalogListResources(),
        window.etudes.tagalogListProgress(200)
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

  const panes: { id: TagalogPane; label: string }[] = [
    { id: 'path', label: 'Path' },
    { id: 'today', label: 'Today' },
    { id: 'resources', label: 'Sources' }
  ]

  return (
    <div className="h-full min-h-0 w-full min-w-0 overflow-auto">
      <div className="mx-auto flex w-full min-w-0 max-w-2xl flex-col gap-5 p-4 md:gap-6 md:p-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 className="m-0 text-xl font-semibold tracking-tight">Tagalog</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Ethan’s path · listen · speak · free sources cited
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {streak > 0 ? (
              <span
                className="inline-flex items-center gap-1 text-xs text-muted-foreground"
                title="Days in a row with something said aloud"
              >
                <Flame className="size-3.5 text-orange-500/90" strokeWidth={1.75} aria-hidden />
                {streak}
              </span>
            ) : null}
            {status ? <span className="text-xs text-muted-foreground">{status}</span> : null}
          </div>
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

        {pane === 'path' ? (
          activeLesson ? (
            <SpeakDrill
              lesson={activeLesson}
              onExit={() => setActiveLesson(null)}
              onProgress={(item, result) => {
                void logVoice(`${activeLesson.id}/${item.id}`, result)
              }}
            />
          ) : (
            <PathPane
              progress={progress}
              focusId={focusId}
              speechOk={speechOk}
              onOpenLesson={(lesson) => {
                setStatus(null)
                setActiveLesson(lesson)
              }}
            />
          )
        ) : null}

        {pane === 'today' && !activeLesson ? (
          <div className="flex w-full min-w-0 flex-col gap-5">
            <section className="w-full min-w-0 space-y-3 rounded-2xl border border-border bg-card/60 px-4 py-4">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Today
              </p>
              <p className="text-balance text-[15px] leading-snug">
                {focusUnit && focusSection
                  ? `Wondering how far you’d get if you finished “${focusLesson?.title}” in ${focusSection.title} → ${focusUnit.title}?`
                  : 'Wondering where to start? Open the first listen node on the path.'}
              </p>
              {focusLesson ? (
                <Button
                  className="h-10 cursor-pointer rounded-lg"
                  onClick={() => {
                    setPane('path')
                    setActiveLesson(focusLesson)
                  }}
                >
                  Continue · {focusLesson.title}
                </Button>
              ) : null}
            </section>

            <section className="space-y-2">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Focus</p>
              <p className="text-sm text-muted-foreground">
                {(profile?.focus ?? ['listening', 'speaking']).join(' · ')} ·{' '}
                {profile?.prefs.dailyMinutesTarget ?? 10} min/day
              </p>
            </section>
          </div>
        ) : null}

        {pane === 'resources' && !activeLesson ? (
          <div className="flex w-full min-w-0 flex-col gap-6">
            <section className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Free references used for Ethan’s path (original lesson copy; cite, don’t scrape
                paywalled).
              </p>
              <ul className="space-y-2">
                {CURATED_LINKS.map((item) => (
                  <li
                    key={item.url}
                    className="w-full min-w-0 rounded-xl border border-border bg-card px-3 py-3"
                  >
                    <p className="text-sm font-medium">{item.title}</p>
                    <p className="mt-0.5 text-[12px] text-muted-foreground">{item.note}</p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-2 cursor-pointer"
                      onClick={() => window.open(item.url, '_blank', 'noopener')}
                    >
                      Open
                    </Button>
                  </li>
                ))}
                {resources.map((item) => (
                  <li
                    key={item.frontmatter.id}
                    className="w-full min-w-0 rounded-xl border border-border bg-card px-3 py-3"
                  >
                    <p className="text-sm font-medium">{item.frontmatter.title}</p>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
                      {item.frontmatter.url || '—'}
                    </p>
                    {item.frontmatter.url ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-2 cursor-pointer"
                        onClick={() => window.open(item.frontmatter.url, '_blank', 'noopener')}
                      >
                        Open URL
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>

            <section className="space-y-3">
              <h3 className="text-sm font-medium">Add your own source</h3>
              <div className="grid gap-2">
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Title"
                  className="w-full min-w-0"
                />
                <Input
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://…"
                  className="w-full min-w-0"
                />
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Why it’s useful…"
                  className="min-h-[88px] w-full min-w-0"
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

function PathPane({
  progress,
  focusId,
  speechOk,
  onOpenLesson
}: {
  progress: TagalogProgressEvent[]
  focusId: string
  speechOk: boolean
  onOpenLesson: (lesson: Lesson) => void
}): React.JSX.Element {
  const units = [...TAGALOG_UNITS].sort((a, b) => a.order - b.order)

  return (
    <div className="flex w-full min-w-0 flex-col gap-8">
      {!speechOk ? (
        <p className="rounded-lg bg-muted/40 px-3 py-2 text-[13px] text-muted-foreground">
          System speech isn’t available — you can still peek and self-check.
        </p>
      ) : null}

      {TAGALOG_SECTIONS.map((section) => {
        const sectionUnits = units.filter((u) => u.sectionId === section.id)
        return (
          <section key={section.id} className="w-full min-w-0 space-y-5">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Section {section.order}
              </p>
              <h3 className="mt-0.5 text-lg font-semibold tracking-tight">{section.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{section.blurb}</p>
            </div>

            {sectionUnits.map((unit) => {
              const lessons = unit.lessonIds
                .map((id) => getLesson(id))
                .filter((l): l is Lesson => Boolean(l))
              const doneCount = lessons.filter((l) => isLessonComplete(l, progress)).length
              const isFocusUnit = lessons.some((l) => l.id === focusId)

              return (
                <div key={unit.id} className="w-full min-w-0 space-y-4">
                  <div
                    className={cn(
                      'flex w-full min-w-0 items-start justify-between gap-3 rounded-2xl px-4 py-3.5',
                      isFocusUnit
                        ? 'bg-[#1a7a4c] text-white'
                        : 'border border-border bg-muted/30 text-foreground'
                    )}
                  >
                    <div className="min-w-0">
                      <p
                        className={cn(
                          'text-[10px] font-medium uppercase tracking-wide',
                          isFocusUnit ? 'text-white/75' : 'text-muted-foreground'
                        )}
                      >
                        Unit {unit.order}
                      </p>
                      <p className="mt-0.5 text-[15px] font-semibold leading-snug">{unit.title}</p>
                      <p
                        className={cn(
                          'mt-1 text-[13px] leading-snug',
                          isFocusUnit ? 'text-white/85' : 'text-muted-foreground'
                        )}
                      >
                        {unit.goal}
                      </p>
                    </div>
                    <p
                      className={cn(
                        'shrink-0 font-mono text-[11px] tabular-nums',
                        isFocusUnit ? 'text-white/80' : 'text-muted-foreground'
                      )}
                    >
                      {doneCount}/{lessons.length}
                    </p>
                  </div>

                  {/* Vertical path nodes — Duolingo IA, Etudes chrome */}
                  <ol className="relative mx-auto flex w-full min-w-0 max-w-sm flex-col items-center gap-5 py-1">
                    {lessons.map((lesson, index) => {
                      const unlocked = isLessonUnlocked(lesson.id, progress)
                      const complete = isLessonComplete(lesson, progress)
                      const current = lesson.id === focusId
                      const ratio = lessonCompletionRatio(lesson, progress)
                      const KindIcon = lesson.kind === 'listen' ? Headphones : Mic
                      const offset =
                        index % 3 === 0 ? 'self-center' : index % 3 === 1 ? 'self-start ml-6' : 'self-end mr-6'

                      return (
                        <li key={lesson.id} className={cn('relative w-auto', offset)}>
                          <button
                            type="button"
                            disabled={!unlocked}
                            aria-current={current ? 'step' : undefined}
                            aria-label={`${lesson.title}${complete ? ', complete' : unlocked ? '' : ', locked'}`}
                            className={cn(
                              'group flex flex-col items-center gap-2',
                              unlocked ? 'cursor-pointer' : 'cursor-not-allowed'
                            )}
                            onClick={() => {
                              if (unlocked) onOpenLesson(lesson)
                            }}
                          >
                            {current ? (
                              <span className="rounded-full bg-[#8ECCFA]/25 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-foreground">
                                Start
                              </span>
                            ) : (
                              <span className="h-4" aria-hidden />
                            )}
                            <span
                              className={cn(
                                'flex size-16 items-center justify-center rounded-full transition-colors',
                                'ring-4 ring-transparent',
                                complete && 'bg-[#1a7a4c] text-white shadow-sm',
                                current && !complete && 'bg-[#8ECCFA] text-foreground ring-[#8ECCFA]/35',
                                unlocked && !complete && !current && 'bg-muted text-foreground',
                                !unlocked && 'bg-muted/50 text-muted-foreground'
                              )}
                            >
                              {!unlocked ? (
                                <Lock className="size-5" strokeWidth={1.75} aria-hidden />
                              ) : (
                                <KindIcon className="size-6" strokeWidth={1.75} aria-hidden />
                              )}
                            </span>
                            <span className="max-w-[9.5rem] text-center">
                              <span className="block truncate text-[13px] font-medium leading-snug">
                                {lesson.title}
                              </span>
                              <span className="mt-0.5 block text-[11px] text-muted-foreground">
                                {lesson.kind === 'listen' ? 'Listen' : 'Speak'}
                                {unlocked && ratio > 0 && ratio < 1
                                  ? ` · ${Math.round(ratio * 100)}%`
                                  : complete
                                    ? ' · done'
                                    : ''}
                              </span>
                            </span>
                          </button>
                        </li>
                      )
                    })}
                  </ol>
                </div>
              )
            })}
          </section>
        )
      })}
    </div>
  )
}
