import { Check, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn, todayISODate } from '@/lib/utils'
import {
  dayOfMonth,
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
  onMonthChange
}: {
  selected: string
  monthAnchor: string
  entryDates: Set<string>
  onSelect: (date: string) => void
  onMonthChange: (anchor: string) => void
}): React.JSX.Element {
  const cells = monthGrid(monthAnchor)
  const today = todayISODate()
  const monthLabel = formatMonthLabel(startOfMonth(monthAnchor))

  return (
    <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-[0_8px_24px_rgba(0,0,0,0.06)]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-9 w-9 cursor-pointer rounded-full p-0"
          aria-label="Previous month"
          onClick={() => onMonthChange(shiftMonth(monthAnchor, -1))}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <p className="text-sm font-semibold tracking-tight">{monthLabel}</p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-9 w-9 cursor-pointer rounded-full p-0"
          aria-label="Next month"
          onClick={() => onMonthChange(shiftMonth(monthAnchor, 1))}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <div className="mb-1.5 grid grid-cols-7 gap-1 text-center text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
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
              onClick={() => onSelect(date)}
              className={cn(
                'flex h-10 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl text-sm tabular-nums transition-colors',
                selectedDay
                  ? 'bg-[#8ECCFA]/20 font-semibold text-foreground'
                  : 'hover:bg-muted/80',
                isToday && !selectedDay && 'ring-1 ring-border/80'
              )}
            >
              <span>{dayOfMonth(date)}</span>
              <span
                className={cn(
                  'flex size-2.5 items-center justify-center rounded-full',
                  hasEntry
                    ? selectedDay
                      ? 'bg-[#8ECCFA] text-[#12212c]'
                      : 'bg-foreground/15 text-foreground/65'
                    : 'bg-transparent'
                )}
                aria-hidden
              >
                {hasEntry ? <Check className="size-1.5" strokeWidth={3} /> : null}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
