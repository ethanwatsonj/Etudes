import { useMemo, useState } from 'react'
import { Coffee, Droplet, GlassWater, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import type { SavedFood } from '@/types/calories'
import { CALORIE_ACCENT } from './calorie-helpers'

export function AddFoodPanel({
  date,
  foods,
  onAdd,
  onUpsertFood,
  onDeleteFood,
  onClose
}: {
  date: string
  foods: SavedFood[]
  onAdd: (name: string, kcal: number) => Promise<void>
  onUpsertFood: (name: string, kcal: number) => Promise<void>
  onDeleteFood: (id: string) => Promise<void>
  onClose: () => void
}): React.JSX.Element {
  const [name, setName] = useState('')
  const [kcal, setKcal] = useState('')
  const [saveToMyFoods, setSaveToMyFoods] = useState(false)
  const [milk, setMilk] = useState(true)
  const [sweet, setSweet] = useState(false)
  const [busy, setBusy] = useState(false)

  const trimmed = name.trim()
  const parsed = Number(kcal)
  const valid = trimmed.length > 0 && Number.isFinite(parsed) && parsed > 0
  const alreadySaved = foods.some((f) => f.name.toLowerCase() === trimmed.toLowerCase())

  const coffeeKcal = (milk ? 100 : 5) + (sweet ? 50 : 0)
  const coffeeName = useMemo(() => {
    const parts = ['Coffee']
    if (milk) parts.push('Milk')
    if (sweet) parts.push('Sweet')
    return parts.length === 1 ? 'Black Coffee' : parts.join(' + ')
  }, [milk, sweet])

  async function submitCustom(): Promise<void> {
    if (!valid) return
    setBusy(true)
    try {
      await onAdd(trimmed, Math.round(parsed))
      if (saveToMyFoods && !alreadySaved) {
        await onUpsertFood(trimmed, Math.round(parsed))
      }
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
        <h3 className="text-sm font-semibold">Add Food</h3>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={!valid || busy}
          className="font-semibold"
          style={{ color: valid ? CALORIE_ACCENT : undefined }}
          onClick={() => void submitCustom()}
        >
          Add
        </Button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        <section className="space-y-2">
          <p className="px-1 text-sm font-medium text-muted-foreground">Quick Add</p>
          <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/40 p-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-[10px] text-white"
              style={{ backgroundColor: CALORIE_ACCENT }}
              title="Coffee"
            >
              <Coffee className="h-4 w-4" />
            </div>
            <ToggleChip
              active={milk}
              label="Milk"
              onClick={() => setMilk((v) => !v)}
              icon={<GlassWater className="h-4 w-4" />}
            />
            <ToggleChip
              active={sweet}
              label="Sweet"
              onClick={() => setSweet((v) => !v)}
              icon={<Droplet className="h-4 w-4" />}
            />
            <span className="ml-auto text-sm tabular-nums text-muted-foreground">
              {coffeeKcal} cal
            </span>
            <button
              type="button"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] text-white"
              style={{ backgroundColor: CALORIE_ACCENT }}
              aria-label={`Add ${coffeeName}`}
              onClick={() => {
                void (async () => {
                  setBusy(true)
                  try {
                    await onAdd(coffeeName, coffeeKcal)
                    onClose()
                  } finally {
                    setBusy(false)
                  }
                })()
              }}
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
            </button>
          </div>
        </section>

        {foods.length > 0 ? (
          <section className="space-y-2">
            <p className="px-1 text-sm font-medium text-muted-foreground">My Foods</p>
            <ul className="overflow-hidden rounded-xl border border-border bg-card">
              {foods.map((food, idx) => (
                <li
                  key={food.id}
                  className={cn(
                    'flex items-center gap-2 px-3 py-2.5',
                    idx > 0 && 'border-t border-border'
                  )}
                >
                  <button
                    type="button"
                    className="min-w-0 flex-1 cursor-pointer text-left"
                    onClick={() => {
                      setName(food.name)
                      setKcal(String(food.kcal))
                    }}
                  >
                    <span className="block truncate text-sm font-medium">{food.name}</span>
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {food.kcal} cal
                    </span>
                  </button>
                  <button
                    type="button"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
                    aria-label={`Remove ${food.name} from My Foods`}
                    onClick={() => void onDeleteFood(food.id)}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <p className="text-sm font-medium text-muted-foreground">Custom</p>
            <span className="text-xs tabular-nums text-muted-foreground">{date}</span>
          </div>
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex items-center gap-2 px-3 py-2.5">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Food name"
                className="h-10 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
              />
              <div className="h-5 w-px bg-border" />
              <Input
                type="number"
                min={1}
                value={kcal}
                onChange={(e) => setKcal(e.target.value)}
                placeholder="Cal"
                className="h-10 w-20 border-0 bg-transparent px-0 text-right shadow-none focus-visible:ring-0"
              />
            </div>
            <div className="flex items-center justify-between border-t border-border px-3 py-2.5">
              <span
                className={cn(
                  'text-sm',
                  alreadySaved ? 'text-muted-foreground/50' : 'text-foreground'
                )}
              >
                Save to My Foods
              </span>
              <input
                type="checkbox"
                className="h-4 w-4 cursor-pointer accent-[color:var(--primary)]"
                checked={saveToMyFoods && !alreadySaved}
                disabled={alreadySaved}
                onChange={(e) => setSaveToMyFoods(e.target.checked)}
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

function ToggleChip({
  active,
  onClick,
  icon,
  label
}: {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  label: string
}): React.JSX.Element {
  return (
    <button
      type="button"
      title={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] transition-colors',
        active ? 'text-white' : 'border border-border bg-card text-muted-foreground'
      )}
      style={active ? { backgroundColor: CALORIE_ACCENT } : undefined}
    >
      {icon}
    </button>
  )
}
