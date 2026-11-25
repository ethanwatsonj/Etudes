import type { CalorieDayTotal } from '@/types/calories'

export const RING_GOOD = '#51CD55'
export const RING_WARNING = '#FF7842'
export const RING_OVER = '#FF4242'
/** iPhone calorie-tracker add CTA (scarlet). Module-local, not a global brand token. */
export const CALORIE_ACCENT = '#FF4900'

export function formatDayLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  if (!y || !m || !d) return date
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  }).format(new Date(y, m - 1, d))
}

export function formatMonthLabel(date: string): string {
  const [y, m] = date.split('-').map(Number)
  if (!y || !m) return date
  return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(
    new Date(y, m - 1, 1)
  )
}

export function shiftISODate(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const next = new Date(y, m - 1, d + days)
  const yy = next.getFullYear()
  const mm = String(next.getMonth() + 1).padStart(2, '0')
  const dd = String(next.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

export function startOfMonth(date: string): string {
  const [y, m] = date.split('-').map(Number)
  return `${y}-${String(m).padStart(2, '0')}-01`
}

export function endOfMonth(date: string): string {
  const [y, m] = date.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  return `${y}-${String(m).padStart(2, '0')}-${String(last).padStart(2, '0')}`
}

export function shiftMonth(date: string, delta: number): string {
  const [y, m] = date.split('-').map(Number)
  const next = new Date(y, m - 1 + delta, 1)
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-01`
}

/** Sunday-start calendar cells for a month containing `anchor` (YYYY-MM-DD). */
export function monthGrid(anchor: string): (string | null)[] {
  const [y, m] = anchor.split('-').map(Number)
  const first = new Date(y, m - 1, 1)
  const daysInMonth = new Date(y, m, 0).getDate()
  const startPad = first.getDay()
  const cells: (string | null)[] = []
  for (let i = 0; i < startPad; i++) cells.push(null)
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(`${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`)
  }
  while (cells.length % 7 !== 0) cells.push(null)
  return cells
}

export function last7DaysEnding(date: string): string[] {
  return Array.from({ length: 7 }, (_, i) => shiftISODate(date, i - 6))
}

export function totalsMap(totals: CalorieDayTotal[]): Record<string, number> {
  const map: Record<string, number> = {}
  for (const t of totals) map[t.date] = t.totalKcal
  return map
}

export function ringColor(consumed: number, goal: number): string {
  if (goal <= 0) return RING_GOOD
  const ratio = consumed / goal
  if (consumed > goal) return RING_OVER
  if (ratio > 0.75) return RING_WARNING
  return RING_GOOD
}

export function weekdayShort(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Intl.DateTimeFormat(undefined, { weekday: 'narrow' }).format(new Date(y, m - 1, d))
}
