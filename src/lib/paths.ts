/** Shared path helpers — types/docs only in renderer; real FS lives in main. */

export function diaryRelativePath(date: string): string {
  const [y, m] = date.split('-')
  return `diary/entries/${y}/${m}/${date}.md`
}

export function caloriesRelativePath(date: string): string {
  const [y, m] = date.split('-')
  return `calories/logs/${y}/${m}/${date}.jsonl`
}

export const SUGGESTED_DATA_ROOT =
  '~/Library/Mobile Documents/com~apple~CloudDocs/Etudes/'
