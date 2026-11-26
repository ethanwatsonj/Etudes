import { useEffect, useState } from 'react'
import { Check, Eye, RotateCcw, Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { Lesson, LessonItem } from '@/modules/tagalog/lessons'
import { isSpeechAvailable, speakTagalog, stopSpeaking } from '@/modules/tagalog/tts'

interface SpeakDrillProps {
  lesson: Lesson
  onExit: () => void
  onProgress: (item: LessonItem, result: 'said' | 'again') => void
}

export function SpeakDrill({ lesson, onExit, onProgress }: SpeakDrillProps): React.JSX.Element {
  const [index, setIndex] = useState(0)
  const [peek, setPeek] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [saidCount, setSaidCount] = useState(0)
  const speechOk = isSpeechAvailable()

  const item = lesson.items[index]
  const done = index >= lesson.items.length
  const total = lesson.items.length

  useEffect(() => {
    return () => stopSpeaking()
  }, [])

  useEffect(() => {
    setPeek(false)
    if (!item) return
    let cancelled = false
    const play = async (): Promise<void> => {
      setPlaying(true)
      await speakTagalog(item.tl)
      if (!cancelled) setPlaying(false)
    }
    void play()
    return () => {
      cancelled = true
      stopSpeaking()
    }
  }, [item?.id])

  const replay = async (): Promise<void> => {
    if (!item) return
    setPlaying(true)
    await speakTagalog(item.tl)
    setPlaying(false)
  }

  const markSaid = (): void => {
    if (!item) return
    onProgress(item, 'said')
    setSaidCount((n) => n + 1)
    setIndex((i) => i + 1)
  }

  const markAgain = (): void => {
    if (!item) return
    onProgress(item, 'again')
    void replay()
  }

  if (done) {
    return (
      <div className="flex w-full min-w-0 flex-col items-center gap-6 py-10 text-center">
        <p className="text-2xl font-semibold tracking-tight">Done</p>
        <p className="text-sm text-muted-foreground">
          {saidCount} of {total} said aloud
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button
            className="h-11 cursor-pointer rounded-lg px-5"
            onClick={() => {
              setIndex(0)
              setSaidCount(0)
            }}
          >
            Replay lesson
          </Button>
          <Button variant="outline" className="h-11 cursor-pointer rounded-lg px-5" onClick={onExit}>
            Lessons
          </Button>
        </div>
      </div>
    )
  }

  if (!item) return <p className="text-sm text-muted-foreground">Empty lesson.</p>

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-lg flex-col gap-6">
      <div className="flex min-w-0 items-center justify-between gap-3">
        <button
          type="button"
          className="min-w-0 cursor-pointer truncate text-left text-sm text-muted-foreground hover:text-foreground"
          onClick={onExit}
        >
          ← {lesson.title}
        </button>
        <p className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
          {index + 1}/{total}
        </p>
      </div>

      <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-[#8ECCFA] transition-[width] duration-300"
          style={{ width: `${(index / total) * 100}%` }}
        />
      </div>

      <p className="text-center text-sm text-muted-foreground">Listen, then say it</p>

      <button
        type="button"
        aria-label={playing ? 'Playing' : 'Play phrase'}
        disabled={!speechOk || playing}
        className={cn(
          'mx-auto flex size-24 shrink-0 cursor-pointer items-center justify-center rounded-full',
          'bg-[#8ECCFA]/25 text-foreground ring-1 ring-[#8ECCFA]/40 transition-colors',
          'hover:bg-[#8ECCFA]/35 disabled:cursor-not-allowed disabled:opacity-60'
        )}
        onClick={() => void replay()}
      >
        <Volume2 className={cn('size-9', playing && 'animate-pulse')} strokeWidth={1.5} aria-hidden />
      </button>

      {!speechOk ? (
        <p className="text-center text-xs text-destructive">Speech not available on this device.</p>
      ) : null}

      {/* Phrase stays quiet until peek — audio is the primary channel. */}
      <div className="min-h-[4.5rem] w-full min-w-0 text-center">
        {peek ? (
          <div className="space-y-1.5">
            <p className="text-balance text-2xl font-medium tracking-tight">{item.tl}</p>
            <p className="text-balance text-sm text-muted-foreground">{item.en}</p>
          </div>
        ) : (
          <button
            type="button"
            className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
            onClick={() => setPeek(true)}
          >
            <Eye className="size-3.5" strokeWidth={1.75} aria-hidden />
            Peek
          </button>
        )}
      </div>

      <div className="flex w-full min-w-0 flex-col gap-2 sm:flex-row">
        <Button
          className="h-12 min-w-0 flex-1 cursor-pointer gap-2 whitespace-nowrap rounded-xl text-[15px]"
          onClick={markSaid}
        >
          <Check className="size-4 shrink-0" strokeWidth={2} aria-hidden />
          I said it
        </Button>
        <Button
          variant="secondary"
          className="h-12 min-w-0 flex-1 cursor-pointer gap-2 whitespace-nowrap rounded-xl text-[15px]"
          onClick={markAgain}
          disabled={playing}
        >
          <RotateCcw className="size-3.5 shrink-0" strokeWidth={2} aria-hidden />
          Again
        </Button>
      </div>
    </div>
  )
}
