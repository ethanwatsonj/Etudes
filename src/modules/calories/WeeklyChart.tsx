import { cn } from '@/lib/utils'
import { RING_GOOD, RING_OVER, weekdayShort } from './calorie-helpers'

export function WeeklyChart({
  days,
  totals,
  goal,
  className
}: {
  days: string[]
  totals: Record<string, number>
  goal: number
  className?: string
}): React.JSX.Element {
  const max = Math.max(goal, ...days.map((d) => totals[d] ?? 0), 1)

  return (
    <div
      className={cn(
        'flex h-full min-h-[180px] w-full items-end justify-between gap-2 px-2 pb-1 pt-4',
        className
      )}
    >
      {days.map((date) => {
        const value = totals[date] ?? 0
        const height = Math.max(4, Math.round((value / max) * 100))
        const over = goal > 0 && value > goal
        return (
          <div key={date} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <span className="text-[11px] tabular-nums text-muted-foreground">
              {value > 0 ? value : '—'}
            </span>
            <div className="relative flex h-28 w-full max-w-8 items-end justify-center">
              <div
                className="w-full rounded-t-md transition-[height] duration-300"
                style={{
                  height: `${height}%`,
                  backgroundColor: over ? RING_OVER : RING_GOOD,
                  opacity: value === 0 ? 0.25 : 1
                }}
              />
              {goal > 0 ? (
                <div
                  className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-foreground/25"
                  style={{ bottom: `${Math.round((goal / max) * 100)}%` }}
                />
              ) : null}
            </div>
            <span className="text-[11px] text-muted-foreground">{weekdayShort(date)}</span>
          </div>
        )
      })}
    </div>
  )
}
