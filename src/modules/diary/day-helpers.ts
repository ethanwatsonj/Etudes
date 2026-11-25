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

export function weekdayNarrow(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Intl.DateTimeFormat(undefined, { weekday: 'narrow' }).format(new Date(y, m - 1, d))
}

export function weekdayShort(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(new Date(y, m - 1, d))
}

export function dayOfMonth(date: string): string {
  return String(Number(date.slice(-2)))
}

/** Sunday-start week containing `date` (YYYY-MM-DD) — seven ISO dates. */
export function weekContaining(date: string): string[] {
  const [y, m, d] = date.split('-').map(Number)
  const base = new Date(y, m - 1, d)
  const sunday = new Date(y, m - 1, d - base.getDay())
  const days: string[] = []
  for (let i = 0; i < 7; i++) {
    const next = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + i)
    const yy = next.getFullYear()
    const mm = String(next.getMonth() + 1).padStart(2, '0')
    const dd = String(next.getDate()).padStart(2, '0')
    days.push(`${yy}-${mm}-${dd}`)
  }
  return days
}
