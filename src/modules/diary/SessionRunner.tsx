import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { DiaryEntry } from '@/types/diary'
import type {
  DiarySessionDetail,
  DiarySessionDurationConfig,
  DiarySessionMode
} from '@/types/diary-sessions'

export interface SessionRunnerProps {
  date: string
  session: DiarySessionDetail
  initialModeId?: string
  onClose: () => void
  onCompleted: (entry: DiaryEntry) => void
}

function clampDuration(config: DiarySessionDurationConfig, value: number): number {
  const stepped =
    config.min + Math.round((value - config.min) / config.step) * config.step
  return Math.min(config.max, Math.max(config.min, stepped))
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds)
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

function modeDuration(
  session: DiarySessionDetail,
  mode: DiarySessionMode
): DiarySessionDurationConfig | null {
  return mode.durationMinutes ?? session.durationMinutes
}

export function SessionRunner({
  date,
  session,
  initialModeId,
  onClose,
  onCompleted
}: SessionRunnerProps): React.JSX.Element {
  const needsChooser = session.modes.length > 1 && !initialModeId
  const [modeId, setModeId] = useState<string | null>(
    initialModeId ?? (session.modes.length === 1 ? session.modes[0]?.id ?? null : null)
  )
  const mode = useMemo(
    () => session.modes.find((item) => item.id === modeId) ?? null,
    [modeId, session.modes]
  )

  if (needsChooser && !mode) {
    return (
      <RunnerShell title={session.title} onClose={onClose}>
        <p className="text-sm text-muted-foreground">Choose how to run this session.</p>
        <div className="mt-4 flex flex-col gap-2">
          {session.modes.map((item) => (
            <Button
              key={item.id}
              type="button"
              variant="secondary"
              className="w-full justify-start"
              onClick={() => setModeId(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      </RunnerShell>
    )
  }

  if (!mode) {
    return (
      <RunnerShell title={session.title} onClose={onClose}>
        <p className="text-sm text-muted-foreground">No modes available for this session.</p>
      </RunnerShell>
    )
  }

  if (mode.kind === 'timer') {
    return (
      <TimerRunner
        date={date}
        session={session}
        mode={mode}
        onClose={onClose}
        onCompleted={onCompleted}
        onBack={needsChooser ? () => setModeId(null) : undefined}
      />
    )
  }

  if (mode.kind === 'guided') {
    return (
      <GuidedRunner
        date={date}
        session={session}
        mode={mode}
        onClose={onClose}
        onCompleted={onCompleted}
        onBack={needsChooser ? () => setModeId(null) : undefined}
      />
    )
  }

  return (
    <VideoRunner
      date={date}
      session={session}
      mode={mode}
      onClose={onClose}
      onCompleted={onCompleted}
      onBack={needsChooser ? () => setModeId(null) : undefined}
    />
  )
}

function RunnerShell({
  title,
  subtitle,
  onClose,
  onBack,
  children
}: {
  title: string
  subtitle?: string
  onClose: () => void
  onBack?: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/70 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-lg border border-border bg-card shadow-lg"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold">{title}</p>
            {subtitle ? (
              <p className="mt-0.5 text-[11px] text-muted-foreground">{subtitle}</p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {onBack ? (
              <Button type="button" size="sm" variant="ghost" onClick={onBack}>
                Back
              </Button>
            ) : null}
            <Button type="button" size="sm" variant="ghost" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
        <div className="overflow-auto px-5 py-5">{children}</div>
      </div>
    </div>
  )
}

function TimerRunner({
  date,
  session,
  mode,
  onClose,
  onCompleted,
  onBack
}: {
  date: string
  session: DiarySessionDetail
  mode: DiarySessionMode
  onClose: () => void
  onCompleted: (entry: DiaryEntry) => void
  onBack?: () => void
}): React.JSX.Element {
  const config = modeDuration(session, mode) ?? {
    default: 15,
    min: 10,
    max: 20,
    step: 5
  }
  const [minutes, setMinutes] = useState(config.default)
  const [phase, setPhase] = useState<'setup' | 'running' | 'done'>('setup')
  const [remaining, setRemaining] = useState(config.default * 60)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (phase !== 'running') return
    if (remaining <= 0) {
      setPhase('done')
      return
    }
    const timer = window.setInterval(() => {
      setRemaining((prev) => prev - 1)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [phase, remaining])

  async function complete(): Promise<void> {
    setSaving(true)
    setError(null)
    try {
      const entry = await window.etudes.sessionsComplete({
        date,
        sessionId: session.id,
        modeId: mode.id,
        minutes,
        modeLabel: mode.label
      })
      onCompleted(entry)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not log session')
    } finally {
      setSaving(false)
    }
  }

  return (
    <RunnerShell
      title={session.title}
      subtitle={mode.label}
      onClose={onClose}
      onBack={phase === 'setup' ? onBack : undefined}
    >
      {phase === 'setup' ? (
        <div className="space-y-5">
          <p className="text-sm text-muted-foreground">
            Pick a duration, then start the countdown.
          </p>
          <div className="flex items-center justify-center gap-3">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={minutes <= config.min}
              onClick={() => setMinutes((prev) => clampDuration(config, prev - config.step))}
            >
              −{config.step}
            </Button>
            <div className="min-w-[5rem] text-center">
              <p className="font-mono text-3xl font-semibold tabular-nums">{minutes}</p>
              <p className="text-[11px] text-muted-foreground">minutes</p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={minutes >= config.max}
              onClick={() => setMinutes((prev) => clampDuration(config, prev + config.step))}
            >
              +{config.step}
            </Button>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                setRemaining(minutes * 60)
                setPhase('running')
              }}
            >
              Start
            </Button>
          </div>
        </div>
      ) : null}

      {phase === 'running' || phase === 'done' ? (
        <div className="space-y-5">
          <div className="py-6 text-center">
            <p
              className={cn(
                'font-mono text-5xl font-semibold tracking-tight tabular-nums',
                phase === 'done' && 'text-muted-foreground'
              )}
            >
              {formatCountdown(remaining)}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {phase === 'done' ? 'Time’s up — log when you’re ready.' : `${minutes} min session`}
            </p>
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void complete()} disabled={saving}>
              {saving ? 'Logging…' : 'Done'}
            </Button>
          </div>
        </div>
      ) : null}
    </RunnerShell>
  )
}

function GuidedRunner({
  date,
  session,
  mode,
  onClose,
  onCompleted,
  onBack
}: {
  date: string
  session: DiarySessionDetail
  mode: DiarySessionMode
  onClose: () => void
  onCompleted: (entry: DiaryEntry) => void
  onBack?: () => void
}): React.JSX.Element {
  const steps = session.stepsByMode[mode.id] ?? []
  const [index, setIndex] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const step = steps[index]
  const isLast = index >= steps.length - 1

  async function finish(partial: boolean): Promise<void> {
    if (partial) {
      const ok = window.confirm('Finish early and log a partial session?')
      if (!ok) return
    }
    setSaving(true)
    setError(null)
    try {
      const entry = await window.etudes.sessionsComplete({
        date,
        sessionId: session.id,
        modeId: mode.id,
        modeLabel: mode.label,
        partial
      })
      onCompleted(entry)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not log session')
    } finally {
      setSaving(false)
    }
  }

  if (steps.length === 0) {
    return (
      <RunnerShell title={session.title} subtitle={mode.label} onClose={onClose} onBack={onBack}>
        <p className="text-sm text-muted-foreground">
          No guided steps found. Add a steps file next to the session YAML.
        </p>
      </RunnerShell>
    )
  }

  return (
    <RunnerShell
      title={session.title}
      subtitle={`${mode.label} · step ${index + 1} of ${steps.length}`}
      onClose={onClose}
      onBack={index === 0 ? onBack : undefined}
    >
      <div className="space-y-5">
        <div>
          <h3 className="text-lg font-semibold">{step.title}</h3>
          {step.body ? (
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
              {step.body}
            </p>
          ) : null}
        </div>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            disabled={index === 0 || saving}
            onClick={() => setIndex((prev) => Math.max(0, prev - 1))}
          >
            Back
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            {!isLast ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={saving}
                  onClick={() => void finish(true)}
                >
                  Finish early
                </Button>
                <Button type="button" onClick={() => setIndex((prev) => prev + 1)}>
                  Next
                </Button>
              </>
            ) : (
              <Button type="button" disabled={saving} onClick={() => void finish(false)}>
                {saving ? 'Logging…' : 'Done'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </RunnerShell>
  )
}

function VideoRunner({
  date,
  session,
  mode,
  onClose,
  onCompleted,
  onBack
}: {
  date: string
  session: DiarySessionDetail
  mode: DiarySessionMode
  onClose: () => void
  onCompleted: (entry: DiaryEntry) => void
  onBack?: () => void
}): React.JSX.Element {
  const [opened, setOpened] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const url = mode.url?.trim() ?? ''

  async function openVideo(): Promise<void> {
    setError(null)
    if (!url) {
      setError('No video URL configured for this mode.')
      return
    }
    const ok = await window.etudes.openExternal(url)
    if (!ok) {
      setError('Could not open the video link.')
      return
    }
    setOpened(true)
  }

  async function complete(): Promise<void> {
    setSaving(true)
    setError(null)
    try {
      const entry = await window.etudes.sessionsComplete({
        date,
        sessionId: session.id,
        modeId: mode.id,
        modeLabel: mode.label
      })
      onCompleted(entry)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not log session')
    } finally {
      setSaving(false)
    }
  }

  return (
    <RunnerShell title={session.title} subtitle={mode.label} onClose={onClose} onBack={onBack}>
      <div className="space-y-5">
        <p className="text-sm leading-relaxed text-muted-foreground">
          Opens in your system browser. Come back here and mark complete when you’re done.
        </p>
        {url ? (
          <p className="truncate font-mono text-[11px] text-muted-foreground" title={url}>
            {url}
          </p>
        ) : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="button" variant="secondary" onClick={() => void openVideo()}>
            {opened ? 'Open again' : 'Open video'}
          </Button>
          <Button type="button" disabled={saving} onClick={() => void complete()}>
            {saving ? 'Logging…' : 'Mark complete'}
          </Button>
        </div>
      </div>
    </RunnerShell>
  )
}
