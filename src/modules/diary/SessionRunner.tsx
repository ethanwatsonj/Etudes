import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  ExternalLink,
  ListOrdered,
  Pause,
  Play,
  Timer
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { DiaryEntry } from '@/types/diary'
import type {
  DiarySessionDetail,
  DiarySessionDurationConfig,
  DiarySessionKind,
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

function kindLabel(kind: DiarySessionKind): string {
  if (kind === 'timer') return 'Timer'
  if (kind === 'guided') return 'Guided'
  return 'Video'
}

function KindIcon({
  kind,
  className
}: {
  kind: DiarySessionKind
  className?: string
}): React.JSX.Element {
  const props = { className: cn('size-4 shrink-0', className), strokeWidth: 1.75, 'aria-hidden': true as const }
  if (kind === 'timer') return <Timer {...props} />
  if (kind === 'guided') return <ListOrdered {...props} />
  return <ExternalLink {...props} />
}

/** Soft end chime via Web Audio — no asset file required. */
function playSoftChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55)
    gain.connect(ctx.destination)

    for (const [offset, freq] of [
      [0, 660],
      [0.12, 880]
    ] as const) {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = freq
      osc.connect(gain)
      osc.start(now + offset)
      osc.stop(now + offset + 0.4)
    }
    window.setTimeout(() => void ctx.close(), 800)
  } catch {
    // Ignore — chime is optional.
  }
}

export function SessionRunner({
  date,
  session,
  initialModeId,
  onClose,
  onCompleted
}: SessionRunnerProps): React.JSX.Element {
  const modes = Array.isArray(session?.modes) ? session.modes.filter(Boolean) : []
  const title = session?.title?.trim() || 'Session'
  const needsChooser = modes.length > 1 && !initialModeId
  const [modeId, setModeId] = useState<string | null>(
    initialModeId ?? (modes.length === 1 ? modes[0]?.id ?? null : null)
  )
  const mode = useMemo(
    () => modes.find((item) => item.id === modeId) ?? null,
    [modeId, modes]
  )

  if (needsChooser && !mode) {
    return (
      <RunnerShell title={title} onClose={onClose}>
        <p className="text-sm text-muted-foreground">Choose how to run this session.</p>
        <div className="mt-4 flex flex-col gap-2">
          {modes.map((item) => (
            <Button
              key={item.id}
              type="button"
              variant="secondary"
              className="h-auto w-full justify-start gap-3 px-3 py-3 text-left"
              onClick={() => setModeId(item.id)}
            >
              <KindIcon kind={item.kind} className="text-muted-foreground" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{item.label || item.id}</span>
                <span className="block text-[11px] font-normal text-muted-foreground">
                  {kindLabel(item.kind)}
                  {item.kind === 'video' && typeof item.url === 'string' && item.url.trim()
                    ? ' · opens in browser'
                    : null}
                  {item.kind === 'guided' ? ' · in-app steps' : null}
                  {item.kind === 'timer' ? ' · countdown' : null}
                </span>
              </span>
            </Button>
          ))}
        </div>
      </RunnerShell>
    )
  }

  if (!mode) {
    return (
      <RunnerShell title={title} onClose={onClose}>
        <p className="text-sm text-muted-foreground">
          {initialModeId
            ? 'That mode is missing from this session.'
            : 'No modes available for this session.'}
        </p>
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

  // video / unknown → open-external honor system (never embed)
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
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-background/75 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xl"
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

function ProgressTrack({ value }: { value: number }): React.JSX.Element {
  const clamped = Math.min(1, Math.max(0, value))
  return (
    <div
      className="h-1 w-full overflow-hidden rounded-full bg-muted"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
    >
      <div
        className="h-full rounded-full bg-foreground/70 transition-[width] duration-300 ease-out"
        style={{ width: `${clamped * 100}%` }}
      />
    </div>
  )
}

export interface SessionTimerPanelProps {
  date: string
  session: DiarySessionDetail
  mode: DiarySessionMode
  onClose: () => void
  onCompleted: (entry: DiaryEntry) => void
}

/** Simple timer in the Accomplishments detail pane (not a modal). */
export function SessionTimerPanel(props: SessionTimerPanelProps): React.JSX.Element {
  return <TimerRunner {...props} layout="panel" />
}

function TimerRunner({
  date,
  session,
  mode,
  onClose,
  onCompleted,
  onBack,
  layout = 'modal'
}: {
  date: string
  session: DiarySessionDetail
  mode: DiarySessionMode
  onClose: () => void
  onCompleted: (entry: DiaryEntry) => void
  onBack?: () => void
  layout?: 'modal' | 'panel'
}): React.JSX.Element {
  const config = modeDuration(session, mode) ?? {
    default: 15,
    min: 10,
    max: 20,
    step: 5
  }
  const [minutes, setMinutes] = useState(config.default)
  const [phase, setPhase] = useState<'setup' | 'running' | 'paused' | 'done'>('setup')
  const [remaining, setRemaining] = useState(config.default * 60)
  const [totalSeconds, setTotalSeconds] = useState(config.default * 60)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const chimedRef = useRef(false)

  useEffect(() => {
    if (phase !== 'running') return
    const timer = window.setInterval(() => {
      setRemaining((prev) => Math.max(0, prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [phase])

  useEffect(() => {
    if (phase === 'running' && remaining <= 0) {
      setPhase('done')
    }
  }, [phase, remaining])

  useEffect(() => {
    if (phase === 'done' && !chimedRef.current) {
      chimedRef.current = true
      playSoftChime()
    }
    if (phase === 'setup') chimedRef.current = false
  }, [phase])

  async function complete(partial = false): Promise<void> {
    setSaving(true)
    setError(null)
    try {
      const loggedMinutes =
        partial && totalSeconds > 0
          ? Math.max(1, Math.round((totalSeconds - remaining) / 60))
          : minutes
      const entry = await window.etudes.sessionsComplete({
        date,
        sessionId: session.id,
        modeId: mode.id,
        minutes: loggedMinutes,
        modeLabel: mode.label,
        partial: partial || undefined
      })
      onCompleted(entry)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not log session')
    } finally {
      setSaving(false)
    }
  }

  const progress =
    totalSeconds > 0 ? (totalSeconds - Math.max(0, remaining)) / totalSeconds : 0

  const body = (
    <>
      {phase === 'setup' ? (
        <div className="space-y-5">
          <p className="text-sm text-muted-foreground">
            Pick a duration, then start the countdown. Finishing logs to Done.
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
                const total = minutes * 60
                setTotalSeconds(total)
                setRemaining(total)
                chimedRef.current = false
                setPhase('running')
              }}
            >
              Start
            </Button>
          </div>
        </div>
      ) : null}

      {phase === 'running' || phase === 'paused' || phase === 'done' ? (
        <div className="space-y-5">
          <ProgressTrack value={phase === 'done' ? 1 : progress} />
          <div className="py-4 text-center">
            <p
              className={cn(
                'font-mono text-5xl font-semibold tabular-nums',
                phase === 'done' && 'text-muted-foreground',
                phase === 'paused' && 'opacity-70'
              )}
            >
              {formatCountdown(remaining)}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {phase === 'done'
                ? 'Time’s up — log to Done when you’re ready.'
                : phase === 'paused'
                  ? 'Paused'
                  : `${minutes} min session`}
            </p>
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {phase === 'done' ? (
              <>
                <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
                  Cancel
                </Button>
                <Button type="button" onClick={() => void complete(false)} disabled={saving}>
                  <Check className="size-4" strokeWidth={2} aria-hidden />
                  {saving ? 'Logging…' : 'Log to Done'}
                </Button>
              </>
            ) : (
              <>
                <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
                  Cancel
                </Button>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={saving}
                    onClick={() => setPhase(phase === 'paused' ? 'running' : 'paused')}
                  >
                    {phase === 'paused' ? (
                      <>
                        <Play className="size-4" strokeWidth={2} aria-hidden />
                        Resume
                      </>
                    ) : (
                      <>
                        <Pause className="size-4" strokeWidth={2} aria-hidden />
                        Pause
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={saving}
                    onClick={() => {
                      const ok = window.confirm('Finish early and log a partial session to Done?')
                      if (ok) void complete(true)
                    }}
                  >
                    Finish early
                  </Button>
                  <Button type="button" onClick={() => void complete(false)} disabled={saving}>
                    <Check className="size-4" strokeWidth={2} aria-hidden />
                    {saving ? 'Logging…' : 'Log to Done'}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  )

  if (layout === 'panel') {
    return (
      <div className="flex w-full min-w-0 flex-col gap-6">
        <div className="min-w-0">
          <p className="text-body-md font-body-md leading-body-md text-foreground">
            {session.title}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{mode.label || 'Timer'}</p>
        </div>
        {body}
      </div>
    )
  }

  return (
    <RunnerShell
      title={session.title}
      subtitle={mode.label}
      onClose={onClose}
      onBack={phase === 'setup' ? onBack : undefined}
    >
      {body}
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
  const steps = (session.stepsByMode ?? {})[mode.id] ?? []
  const [index, setIndex] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const step = steps[index]
  const isLast = index >= steps.length - 1

  async function finish(partial: boolean): Promise<void> {
    if (partial) {
      const ok = window.confirm('Finish early and log a partial session to Done?')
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
        <div className="flex items-center gap-1.5" aria-hidden>
          {steps.map((_, i) => (
            <span
              key={i}
              className={cn(
                'h-1 flex-1 rounded-full transition-colors',
                i < index ? 'bg-foreground/50' : i === index ? 'bg-foreground' : 'bg-muted'
              )}
            />
          ))}
        </div>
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
                <Check className="size-4" strokeWidth={2} aria-hidden />
                {saving ? 'Logging…' : 'Log to Done'}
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
  const url = typeof mode.url === 'string' ? mode.url.trim() : ''

  async function openVideo(): Promise<void> {
    setError(null)
    if (!url) {
      setError('No video URL configured for this mode.')
      return
    }
    try {
      const ok = await window.etudes.openExternal(url)
      if (!ok) {
        setError('Could not open the video link.')
        return
      }
      setOpened(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open the video link.')
    }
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
          Opens in your system browser. Come back here and log to Done when you’re finished.
        </p>
        {url ? (
          <p className="truncate font-mono text-[11px] text-muted-foreground" title={url}>
            {url}
          </p>
        ) : null}
        {opened ? (
          <p className="text-xs text-muted-foreground">Video opened — honor system until you log.</p>
        ) : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="button" variant="secondary" onClick={() => void openVideo()}>
            <ExternalLink className="size-4" strokeWidth={1.75} aria-hidden />
            {opened ? 'Open again' : 'Open video'}
          </Button>
          <Button type="button" disabled={saving} onClick={() => void complete()}>
            <Check className="size-4" strokeWidth={2} aria-hidden />
            {saving ? 'Logging…' : 'Log to Done'}
          </Button>
        </div>
      </div>
    </RunnerShell>
  )
}
