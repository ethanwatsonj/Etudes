import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import type { CalorieDayTotal, CalorieGoals, CalorieGoalsInput, WeightEntry } from '@/types/calories'
import { CALORIE_ACCENT, RING_GOOD, last7DaysEnding } from './calorie-helpers'

const LOSS_RATES: { label: string; value: number }[] = [
  { label: '−0.5', value: 0.5 },
  { label: '−1 lb', value: 1 },
  { label: '−1.5', value: 1.5 },
  { label: '−2 lb', value: 2 }
]

function computeGoal(maintenance: number, rate: number): number {
  return Math.max(maintenance - Math.round(rate * 500), 1000)
}

export function GoalsPanel({
  goals,
  weekTotals,
  weights,
  anchorDate,
  onSave,
  onClose
}: {
  goals: CalorieGoals
  weekTotals: CalorieDayTotal[]
  weights: WeightEntry[]
  anchorDate: string
  onSave: (input: CalorieGoalsInput) => Promise<void>
  onClose: () => void
}): React.JSX.Element {
  const [maintenanceText, setMaintenanceText] = useState(String(goals.maintenanceCalories))
  const [lossRate, setLossRate] = useState(goals.weeklyLossRate)
  const [weightText, setWeightText] = useState(
    goals.currentWeight > 0 ? String(goals.currentWeight) : ''
  )
  const [goalWeightText, setGoalWeightText] = useState(
    goals.goalWeight > 0 ? String(goals.goalWeight) : ''
  )
  const [busy, setBusy] = useState(false)

  const maintenance = Number(maintenanceText) || 2400
  const computed = computeGoal(maintenance, lossRate)
  const days = last7DaysEnding(anchorDate)
  const totalMap = Object.fromEntries(weekTotals.map((t) => [t.date, t.totalKcal]))

  const weeklyAverage = useMemo(() => {
    const sum = days.reduce((acc, d) => acc + (totalMap[d] ?? 0), 0)
    return Math.round(sum / Math.max(days.length, 1))
  }, [days, totalMap])

  const daysOnTrack = days.filter((d) => {
    const cals = totalMap[d] ?? 0
    return cals > 0 && cals <= goals.dailyGoal
  }).length

  const latestWeight = weights[weights.length - 1]
  const hasWeight = goals.currentWeight > 0

  async function save(): Promise<void> {
    setBusy(true)
    try {
      await onSave({
        maintenanceCalories: maintenance,
        weeklyLossRate: lossRate,
        dailyGoal: computed,
        currentWeight: weightText ? Number(weightText) : undefined,
        goalWeight: goalWeightText ? Number(goalWeightText) : undefined
      })
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <h3 className="text-sm font-semibold">Goals</h3>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy}
          className="font-semibold"
          style={{ color: CALORIE_ACCENT }}
          onClick={() => void save()}
        >
          Save
        </Button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <div className="grid grid-cols-3 gap-2">
          <StatCard value={String(weeklyAverage)} label="avg/day" />
          <StatCard value={`${daysOnTrack}/7`} label="on track" />
          <StatCard
            value={hasWeight ? goals.currentWeight.toFixed(1) : String(Math.round(lossRate * 500))}
            label={hasWeight ? 'lbs' : 'deficit'}
          />
        </div>

        {hasWeight && goals.goalWeight > 0 ? (
          <div className="rounded-xl border border-border bg-card p-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold">Weekly Progress</p>
              <p className="text-[10px] text-muted-foreground">toward goal weight</p>
            </div>
            <div className="h-2 overflow-hidden rounded bg-muted">
              <div
                className="h-full rounded"
                style={{
                  width: `${Math.min(
                    100,
                    Math.max(
                      0,
                      ((weights[0]?.weight ?? goals.currentWeight) - goals.currentWeight) /
                        Math.max((weights[0]?.weight ?? goals.currentWeight) - goals.goalWeight, 1) *
                        100
                    )
                  )}%`,
                  backgroundColor: RING_GOOD
                }}
              />
            </div>
          </div>
        ) : null}

        <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-3 text-sm">
          <span>Daily calories (TDEE)</span>
          <Input
            type="number"
            min={1000}
            value={maintenanceText}
            onChange={(e) => setMaintenanceText(e.target.value)}
            className="h-9 w-24 text-right"
          />
        </label>

        <div className="space-y-2">
          <div className="rounded-xl border border-border bg-card px-3 py-3">
            <p className="mb-2 text-sm">Weekly goal</p>
            <div className="grid grid-cols-4 gap-1.5">
              {LOSS_RATES.map((rate) => (
                <button
                  key={rate.value}
                  type="button"
                  onClick={() => setLossRate(rate.value)}
                  className={cn(
                    'cursor-pointer rounded-md px-2 py-2 text-center text-xs font-medium transition-colors',
                    lossRate === rate.value
                      ? 'bg-primary/20 text-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  )}
                >
                  {rate.label}
                </button>
              ))}
            </div>
          </div>
          <p className="px-1 text-right text-xs tabular-nums text-muted-foreground">
            Daily goal <span className="font-medium text-foreground">{computed}</span> cal
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <label className="flex items-center justify-between gap-3 px-3 py-3 text-sm">
            <span>Current weight</span>
            <Input
              type="number"
              min={0}
              step={0.1}
              value={weightText}
              onChange={(e) => setWeightText(e.target.value)}
              placeholder="lbs"
              className="h-9 w-24 border-0 bg-transparent text-right shadow-none focus-visible:ring-0"
            />
          </label>
          <label className="flex items-center justify-between gap-3 border-t border-border px-3 py-3 text-sm">
            <span>Goal weight</span>
            <Input
              type="number"
              min={0}
              step={0.1}
              value={goalWeightText}
              onChange={(e) => setGoalWeightText(e.target.value)}
              placeholder="lbs"
              className="h-9 w-24 border-0 bg-transparent text-right shadow-none focus-visible:ring-0"
            />
          </label>
        </div>

        {latestWeight ? (
          <p className="px-1 text-xs text-muted-foreground">
            Last weigh-in: {latestWeight.weight.toFixed(1)} lbs · {latestWeight.date}
          </p>
        ) : null}
      </div>
    </div>
  )
}

function StatCard({ value, label }: { value: string; label: string }): React.JSX.Element {
  return (
    <div className="rounded-xl border border-border bg-card px-2 py-3 text-center">
      <p className="text-lg font-semibold tabular-nums tracking-tight">{value}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  )
}
