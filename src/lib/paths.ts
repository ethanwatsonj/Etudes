/** Shared path helpers — types/docs only in renderer; real FS lives in main. */

export function diaryRelativePath(date: string): string {
  const [y, m] = date.split('-')
  return `diary/entries/${y}/${m}/${date}.md`
}

export function diarySessionsDir(): string {
  return 'diary/sessions'
}

export function diarySessionRelativePath(id: string): string {
  return `diary/sessions/${id}.yaml`
}

export function caloriesRelativePath(date: string): string {
  const [y, m] = date.split('-')
  return `calories/logs/${y}/${m}/${date}.jsonl`
}

export function tagalogProfileRelativePath(): string {
  return 'tagalog/profile.yaml'
}

export function tagalogProgressRelativePath(): string {
  return 'tagalog/progress.jsonl'
}

export function tagalogVocabRelativePath(): string {
  return 'tagalog/vocab/cards.jsonl'
}

export function tagalogResourcesDir(): string {
  return 'tagalog/resources'
}

export function tagalogReadingDir(): string {
  return 'tagalog/reading'
}

export function tagalogSessionsDir(): string {
  return 'tagalog/sessions'
}

export function tagalogSessionRelativePath(date: string): string {
  const [y, m] = date.split('-')
  return `tagalog/sessions/${y}/${m}/${date}.md`
}

export const SUGGESTED_DATA_ROOT =
  '~/Library/Mobile Documents/com~apple~CloudDocs/Etudes/'
