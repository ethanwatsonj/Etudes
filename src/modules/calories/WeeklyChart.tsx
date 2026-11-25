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
        'grid h-full w-full grid-cols-7 items-stretch gap-2 px-1 py-1',
        className
      )}
    >
      {days.map((date) => {
        const value = totals[date] ?? 0
        const height = Math.max(6, Math.round((value / max) * 100))
        const over = goal > 0 && value > goal
        return (
          <div key={date} className="flex min-h-0 min-w-0 flex-col items-center gap-1">
            <span className="shrink-0 text-[10px] font-medium tabular-nums text-muted-foreground">
              {value > 0 ? value : '—'}
            </span>
            <div className="relative flex min-h-0 w-full flex-1 items-end justify-center">
              <div
                className="w-full max-w-11 rounded-md transition-[height] duration-300"
                style={{
                  height: `${height}%`,
                  backgroundColor: over ? RING_OVER : RING_GOOD,
                  opacity: value === 0 ? 0.28 : 1
                }}
              />
              {goal > 0 ? (
                <div
                  className="pointer-events-none absolute inset-x-0 border-t border-dashed border-foreground/25"
                  style={{ bottom: `${Math.round((goal / max) * 100)}%` }}
                />
              ) : null}
            </div>
            <span className="shrink-0 text-[10px] font-medium text-muted-foreground">
              {weekdayShort(date)}
            </span>
          </div>
        )
      })}
    </div>
  )
}
