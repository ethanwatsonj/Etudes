/** Module-level flush hook so shell navigation can await dirty diary saves. */
type FlushFn = () => Promise<void>

let flushFn: FlushFn | null = null

export function registerDiaryFlush(fn: FlushFn | null): void {
  flushFn = fn
}

export async function flushDiaryIfNeeded(): Promise<void> {
  if (!flushFn) return
  await flushFn()
}
