import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { todayISODate } from '@/lib/utils'
import type { CalorieDayLog, MealSlot } from '@/types/calories'

export function CaloriesView(): React.JSX.Element {
  const [date, setDate] = useState(todayISODate())
  const [log, setLog] = useState<CalorieDayLog | null>(null)
  const [name, setName] = useState('')
  const [kcal, setKcal] = useState('')
  const [meal, setMeal] = useState<MealSlot>(null)
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(async (day: string) => {
    const next = await window.etudes.caloriesGetDay(day)
    setLog(next)
  }, [])

  useEffect(() => {
    void refresh(date)
  }, [date, refresh])

  useEffect(() => {
    return window.etudes.onDataChanged((payload) => {
      if (payload.kind === 'calories') void refresh(date)
    })
  }, [date, refresh])

  async function addEntry(): Promise<void> {
    const parsed = Number(kcal)
    if (!name.trim() || !Number.isFinite(parsed) || parsed < 0) return
    setBusy(true)
    try {
      const next = await window.etudes.caloriesAdd(date, {
        name: name.trim(),
        kcal: parsed,
        meal
      })
      setLog(next)
      setName('')
      setKcal('')
      setMeal(null)
    } finally {
      setBusy(false)
    }
  }

  async function remove(id: string): Promise<void> {
    const next = await window.etudes.caloriesDelete(date, id)
    setLog(next)
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 p-4 md:gap-6 md:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Calories</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            JSONL daily log — append-friendly.
          </p>
        </div>
        <Input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="h-11 w-full text-base sm:w-44 md:h-9 md:text-[13px]"
        />
      </div>

      <div className="rounded-md border border-border bg-card p-4">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Daily total</p>
        <p className="mt-1 text-3xl font-semibold tabular-nums">{log?.totalKcal ?? 0}</p>
        <p className="text-sm text-muted-foreground">kcal</p>
      </div>

      <form
        className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_96px_120px_auto]"
        onSubmit={(e) => {
          e.preventDefault()
          void addEntry()
        }}
      >
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Food"
          className="h-11 text-base md:h-9 md:text-[13px]"
          required
        />
        <Input
          type="number"
          min={0}
          step={1}
          value={kcal}
          onChange={(e) => setKcal(e.target.value)}
          placeholder="kcal"
          className="h-11 text-base md:h-9 md:text-[13px]"
          required
        />
        <select
          className="h-11 rounded-md border border-input bg-card px-2 text-base app-no-drag md:h-9 md:text-sm"
          value={meal ?? ''}
          onChange={(e) => setMeal((e.target.value || null) as MealSlot)}
        >
          <option value="">Meal</option>
          <option value="breakfast">Breakfast</option>
          <option value="lunch">Lunch</option>
          <option value="dinner">Dinner</option>
          <option value="snack">Snack</option>
        </select>
        <Button type="submit" className="min-h-11 md:min-h-10" disabled={busy}>
          Add
        </Button>
      </form>

      <ul className="divide-y divide-border rounded-md border border-border bg-card">
        {(log?.entries.length ?? 0) === 0 ? (
          <li className="px-4 py-6 text-sm text-muted-foreground">No entries for this day.</li>
        ) : (
          log!.entries.map((entry) => (
            <li
              key={entry.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{entry.name}</p>
                <p className="text-xs text-muted-foreground">
                  {entry.meal ?? '—'} · {new Date(entry.at).toLocaleTimeString()}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="tabular-nums">{entry.kcal}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="min-h-10 md:min-h-8"
                  onClick={() => void remove(entry.id)}
                >
                  Remove
                </Button>
              </div>
            </li>
          ))
        )}
      </ul>
    </div>
  )
}
