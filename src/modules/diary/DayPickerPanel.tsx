import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn, todayISODate } from '@/lib/utils'
import {
  dayOfMonth,
  endOfMonth,
  formatMonthLabel,
  monthGrid,
  shiftMonth,
  startOfMonth
} from './day-helpers'

export function DayPickerPanel({
  selected,
  monthAnchor,
  entryDates,
  onSelect,
  onMonthChange,
  onClose
}: {
  selected: string
  monthAnchor: string
  entryDates: Set<string>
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
          className="h-9 w-9 cursor-pointer p-0"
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
          className="h-9 w-9 cursor-pointer p-0"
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
          const selectedDay = date === selected
          const isToday = date === today
          const hasEntry = entryDates.has(date)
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
              <span>{dayOfMonth(date)}</span>
              <span
                className={cn(
                  'mt-0.5 h-1 w-1 rounded-full',
                  hasEntry ? 'bg-foreground/70' : 'bg-transparent'
                )}
              />
            </button>
          )
        })}
      </div>

      <p className="mt-3 text-center text-[11px] text-muted-foreground">
        {startOfMonth(monthAnchor)} → {endOfMonth(monthAnchor)}
      </p>
    </div>
  )
}
