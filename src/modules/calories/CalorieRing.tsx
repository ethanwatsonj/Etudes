import { cn } from '@/lib/utils'
import { RING_OVER, ringColor } from './calorie-helpers'

export function CalorieRing({
  consumed,
  goal,
  className
}: {
  consumed: number
  goal: number
  className?: string
}): React.JSX.Element {
  const raw = goal > 0 ? consumed / goal : 0
  const clamped = Math.min(raw, 1)
  const over = consumed > goal
  const overlap = over ? Math.min(raw - 1, 1) : 0
  const color = ringColor(consumed, goal)
  const size = 220
  const stroke = 14
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r

  return (
    <div className={cn('relative mx-auto aspect-square w-full max-w-[280px]', className)}>
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeOpacity={0.1}
          strokeWidth={stroke}
          className="text-foreground"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - (over ? 1 : clamped))}
          className="transition-[stroke-dashoffset] duration-500 ease-in-out"
        />
        {over ? (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={RING_OVER}
            strokeOpacity={0.55}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - overlap)}
            className="transition-[stroke-dashoffset] duration-500 ease-in-out"
          />
        ) : null}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex rotate-0 flex-col items-center justify-center text-center">
        <p
          className={cn(
            'text-3xl font-bold tabular-nums tracking-tight',
            over ? 'text-[color:var(--calorie-over,#FF4242)]' : 'text-foreground'
          )}
          style={over ? { color: RING_OVER } : undefined}
        >
          {consumed}
        </p>
        <p className="text-sm text-muted-foreground">of {goal} cal</p>
        {over ? (
          <p className="mt-0.5 text-sm font-medium" style={{ color: RING_OVER }}>
            +{consumed - goal} over
          </p>
        ) : null}
      </div>
    </div>
  )
}
