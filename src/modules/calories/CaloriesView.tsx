import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronDown, Copy, Crosshair, Mic, Pencil, Plus, Trash2, Utensils } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn, todayISODate } from '@/lib/utils'
import type {
  CalorieDayLog,
  CalorieDayTotal,
  CalorieEntry,
  CalorieGoals,
  CalorieGoalsInput,
  SavedFood,
  WeightEntry
} from '@/types/calories'
import { AddFoodPanel } from './AddFoodPanel'
import { CalorieRing } from './CalorieRing'
import {
  CALORIE_ACCENT,
  endOfMonth,
  formatDayLabel,
  last7DaysEnding,
  shiftISODate,
  startOfMonth,
  totalsMap
} from './calorie-helpers'
import { DatePickerPanel } from './DatePickerPanel'
import { GoalsPanel } from './GoalsPanel'
import { WeeklyChart } from './WeeklyChart'

type Sheet = 'none' | 'add' | 'goals' | 'edit' | 'date'

export function CaloriesView(): React.JSX.Element {
  const [date, setDate] = useState(todayISODate())
  const [monthAnchor, setMonthAnchor] = useState(startOfMonth(todayISODate()))
  const [log, setLog] = useState<CalorieDayLog | null>(null)
  const [goals, setGoals] = useState<CalorieGoals | null>(null)
  const [foods, setFoods] = useState<SavedFood[]>([])
  const [weights, setWeights] = useState<WeightEntry[]>([])
  const [weekTotals, setWeekTotals] = useState<CalorieDayTotal[]>([])
  const [monthTotals, setMonthTotals] = useState<CalorieDayTotal[]>([])
  const [showsWeekly, setShowsWeekly] = useState(false)
  const [sheet, setSheet] = useState<Sheet>('none')
  const [editing, setEditing] = useState<CalorieEntry | null>(null)
  const [editName, setEditName] = useState('')
  const [editKcal, setEditKcal] = useState('')

  const refreshDay = useCallback(async (day: string) => {
    const next = await window.etudes.caloriesGetDay(day)
    setLog(next)
  }, [])

  const refreshMeta = useCallback(async () => {
    const [g, f, w] = await Promise.all([
      window.etudes.caloriesGetGoals(),
      window.etudes.caloriesListFoods(),
      window.etudes.caloriesListWeights()
    ])
    setGoals(g)
    setFoods(f)
    setWeights(w)
  }, [])

  const refreshWeek = useCallback(async (day: string) => {
    const days = last7DaysEnding(day)
    const totals = await window.etudes.caloriesListDayTotals(days[0], days[days.length - 1])
    setWeekTotals(totals)
  }, [])

  const refreshMonth = useCallback(async (anchor: string) => {
    const totals = await window.etudes.caloriesListDayTotals(
      startOfMonth(anchor),
      endOfMonth(anchor)
    )
    setMonthTotals(totals)
  }, [])

  useEffect(() => {
    void refreshDay(date)
    void refreshWeek(date)
  }, [date, refreshDay, refreshWeek])

  useEffect(() => {
    void refreshMeta()
  }, [refreshMeta])

  useEffect(() => {
    void refreshMonth(monthAnchor)
  }, [monthAnchor, refreshMonth])

  useEffect(() => {
    return window.etudes.onDataChanged((payload) => {
      if (payload.kind !== 'calories') return
      void refreshDay(date)
      void refreshWeek(date)
      void refreshMonth(monthAnchor)
      void refreshMeta()
    })
  }, [date, monthAnchor, refreshDay, refreshMeta, refreshMonth, refreshWeek])

  const goal = goals?.dailyGoal ?? 1900
  const consumed = log?.totalKcal ?? 0
  const weekDays = last7DaysEnding(date)
  const weekMap = useMemo(() => totalsMap(weekTotals), [weekTotals])
  const monthMap = useMemo(() => totalsMap(monthTotals), [monthTotals])

  async function addFood(name: string, kcal: number): Promise<void> {
    const next = await window.etudes.caloriesAdd(date, { name, kcal })
    setLog(next)
    void refreshWeek(date)
    void refreshMonth(monthAnchor)
  }

  async function removeEntry(id: string): Promise<void> {
    const next = await window.etudes.caloriesDelete(date, id)
    setLog(next)
    void refreshWeek(date)
    void refreshMonth(monthAnchor)
  }

  async function copyEntry(entry: CalorieEntry): Promise<void> {
    await addFood(entry.name, entry.kcal)
  }

  async function saveEdit(): Promise<void> {
    if (!editing) return
    const parsed = Number(editKcal)
    if (!editName.trim() || !Number.isFinite(parsed) || parsed <= 0) return
    const next = await window.etudes.caloriesUpdate(date, editing.id, {
      name: editName.trim(),
      kcal: Math.round(parsed)
    })
    setLog(next)
    setSheet('none')
    setEditing(null)
    void refreshWeek(date)
    void refreshMonth(monthAnchor)
  }

  async function saveGoals(input: CalorieGoalsInput): Promise<void> {
    const next = await window.etudes.caloriesSaveGoals(input)
    setGoals(next)
    const w = await window.etudes.caloriesListWeights()
    setWeights(w)
  }

  return (
    <div className="relative mx-auto flex h-full w-full max-w-2xl flex-col">
      <div className="flex-1 overflow-y-auto px-4 pb-28 pt-4 md:px-8 md:pt-6">
        <div className="relative z-30 mb-4">
          <div className="flex h-10 items-center gap-1">
            <div className="flex min-w-0 flex-1 items-center gap-0.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-xs"
                onClick={() => setDate(shiftISODate(date, -1))}
              >
                Prev
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-xs"
                onClick={() => setDate(todayISODate())}
              >
                Today
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-xs"
                onClick={() => setDate(shiftISODate(date, 1))}
              >
                Next
              </Button>
            </div>

            <button
              type="button"
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[15px] font-semibold hover:bg-muted"
              onClick={() => {
                setMonthAnchor(startOfMonth(date))
                setSheet((s) => (s === 'date' ? 'none' : 'date'))
              }}
            >
              {formatDayLabel(date)}
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 transition-transform',
                  sheet === 'date' && 'rotate-180'
                )}
              />
            </button>

            <div className="flex flex-1 justify-end">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-9 w-9 rounded-full p-0"
                aria-label="Goals"
                onClick={() => setSheet('goals')}
              >
                <Crosshair className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {sheet === 'date' ? (
            <>
              <button
                type="button"
                className="fixed inset-0 z-20 cursor-default"
                aria-label="Dismiss calendar"
                onClick={() => setSheet('none')}
              />
              <div className="absolute left-0 right-0 top-full z-30 mt-2">
                <DatePickerPanel
                  selected={date}
                  monthAnchor={monthAnchor}
                  totals={monthMap}
                  goal={goal}
                  onSelect={(next) => {
                    setDate(next)
                    setMonthAnchor(startOfMonth(next))
                  }}
                  onMonthChange={setMonthAnchor}
                  onClose={() => setSheet('none')}
                />
              </div>
            </>
          ) : null}
        </div>

        <button
          type="button"
          className="mb-5 flex h-[348px] w-full cursor-pointer flex-col rounded-2xl border border-border bg-card/60 p-4 text-left transition-colors hover:bg-card"
          onClick={() => setShowsWeekly((v) => !v)}
          aria-label={showsWeekly ? 'Show daily ring' : 'Show weekly chart'}
        >
          <div className="flex min-h-0 flex-1 items-center justify-center">
            {showsWeekly ? (
              <WeeklyChart days={weekDays} totals={weekMap} goal={goal} className="min-h-0" />
            ) : (
              <CalorieRing consumed={consumed} goal={goal} />
            )}
          </div>
          <p className="mt-2 shrink-0 text-center text-[11px] text-muted-foreground">
            Tap to {showsWeekly ? 'show ring' : 'show week'}
          </p>
        </button>

        <div className="mb-3">
          <p className="text-sm font-medium text-muted-foreground">Food log</p>
        </div>

        {(log?.entries.length ?? 0) === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-muted-foreground">
            <Utensils className="h-7 w-7 opacity-40" />
            <p className="text-sm">No food logged</p>
          </div>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {log!.entries.map((entry) => (
              <li key={entry.id} className="flex items-center gap-2 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium">{entry.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {new Date(entry.at).toLocaleTimeString([], {
                      hour: 'numeric',
                      minute: '2-digit'
                    })}
                  </p>
                </div>
                <span className="text-[15px] tabular-nums text-muted-foreground">
                  {entry.kcal} cal
                </span>
                <div className="flex items-center">
                  <IconAction
                    label="Edit"
                    onClick={() => {
                      setEditing(entry)
                      setEditName(entry.name)
                      setEditKcal(String(entry.kcal))
                      setSheet('edit')
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </IconAction>
                  <IconAction label="Copy" onClick={() => void copyEntry(entry)}>
                    <Copy className="h-3.5 w-3.5" />
                  </IconAction>
                  <IconAction label="Delete" onClick={() => void removeEntry(entry.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </IconAction>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-end gap-2.5 bg-gradient-to-t from-background via-background/90 to-transparent px-5 pb-5 pt-12">
        <button
          type="button"
          disabled
          title="Voice entry later"
          className="pointer-events-auto flex h-12 w-12 cursor-not-allowed items-center justify-center rounded-full border border-border bg-card text-muted-foreground opacity-60 shadow-sm"
          aria-label="Voice entry (coming later)"
        >
          <Mic className="h-5 w-5" />
        </button>
        <button
          type="button"
          className="pointer-events-auto flex h-12 w-12 cursor-pointer items-center justify-center rounded-full text-white shadow-md"
          style={{ backgroundColor: CALORIE_ACCENT }}
          aria-label="Add food"
          onClick={() => setSheet('add')}
        >
          <Plus className="h-5 w-5" strokeWidth={2.5} />
        </button>
      </div>

      {sheet === 'add' || sheet === 'goals' || sheet === 'edit' ? (
        <div className="absolute inset-0 z-20 flex flex-col bg-background/80 backdrop-blur-[2px]">
          <button
            type="button"
            className="min-h-8 flex-1 cursor-pointer"
            aria-label="Dismiss"
            onClick={() => {
              setSheet('none')
              setEditing(null)
            }}
          />
          <div className="max-h-[88%] overflow-hidden rounded-t-2xl border border-border bg-background shadow-lg">
            {sheet === 'add' ? (
              <AddFoodPanel
                date={date}
                foods={foods}
                onAdd={addFood}
                onUpsertFood={async (name, kcal) => {
                  const next = await window.etudes.caloriesUpsertFood({ name, kcal })
                  setFoods(next)
                }}
                onDeleteFood={async (id) => {
                  const next = await window.etudes.caloriesDeleteFood(id)
                  setFoods(next)
                }}
                onClose={() => setSheet('none')}
              />
            ) : null}
            {sheet === 'goals' && goals ? (
              <GoalsPanel
                goals={goals}
                weekTotals={weekTotals}
                weights={weights}
                anchorDate={date}
                onSave={saveGoals}
                onClose={() => setSheet('none')}
              />
            ) : null}
            {sheet === 'edit' && editing ? (
              <div className="space-y-4 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Edit food</h3>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setSheet('none')}>
                    Cancel
                  </Button>
                </div>
                <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
                <Input
                  type="number"
                  min={1}
                  value={editKcal}
                  onChange={(e) => setEditKcal(e.target.value)}
                />
                <Button type="button" className="w-full" onClick={() => void saveEdit()}>
                  Save
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}

function IconAction({
  label,
  onClick,
  children
}: {
  label: string
  onClick: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      {children}
    </button>
  )
}
