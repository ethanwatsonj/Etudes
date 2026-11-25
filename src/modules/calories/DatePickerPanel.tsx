import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn, todayISODate } from '@/lib/utils'
import {
  endOfMonth,
  formatMonthLabel,
  monthGrid,
  RING_GOOD,
  RING_OVER,
  RING_WARNING,
  shiftMonth,
  startOfMonth
} from './calorie-helpers'

export function DatePickerPanel({
  selected,
  monthAnchor,
  totals,
  goal,
  onSelect,
  onMonthChange,
  onClose
}: {
  selected: string
  monthAnchor: string
  totals: Record<string, number>
  goal: number
  onSelect: (date: string) => void
  onMonthChange: (anchor: string) => void
  onClose: () => void
}): React.JSX.Element {
  const cells = monthGrid(monthAnchor)
  const today = todayISODate()
  const monthLabel = formatMonthLabel(startOfMonth(monthAnchor))

  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-9 w-9 p-0"
          aria-label="Previous month"
          onClick={() => onMonthChange(shiftMonth(monthAnchor, -1))}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <p className="text-sm font-semibold">{monthLabel}</p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-9 w-9 p-0"
          aria-label="Next month"
          onClick={() => onMonthChange(shiftMonth(monthAnchor, 1))}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[11px] text-muted-foreground">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <span key={`${d}-${i}`}>{d}</span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((date, i) => {
          if (!date) return <div key={`empty-${i}`} />
          const value = totals[date] ?? 0
          const selectedDay = date === selected
          const isToday = date === today
          let dot: string | null = null
          if (value > 0 && goal > 0) {
            const ratio = value / goal
            if (value > goal) dot = RING_OVER
            else if (ratio > 0.75) dot = RING_WARNING
            else dot = RING_GOOD
          } else if (value > 0) {
            dot = RING_GOOD
          }
          return (
            <button
              key={date}
              type="button"
              onClick={() => {
                onSelect(date)
                onClose()
              }}
              className={cn(
                'flex h-10 cursor-pointer flex-col items-center justify-center rounded-lg text-sm tabular-nums transition-colors',
                selectedDay
                  ? 'bg-primary/20 font-semibold text-foreground'
                  : 'hover:bg-muted',
                isToday && !selectedDay && 'ring-1 ring-border'
              )}
            >
              <span>{Number(date.slice(-2))}</span>
              <span
                className="mt-0.5 h-1 w-1 rounded-full"
                style={{ backgroundColor: dot ?? 'transparent' }}
              />
            </button>
          )
        })}
      </div>

      <p className="mt-3 text-center text-[11px] text-muted-foreground">
        Showing {startOfMonth(monthAnchor)} → {endOfMonth(monthAnchor)}
      </p>
    </div>
  )
}
