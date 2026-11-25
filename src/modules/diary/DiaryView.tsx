import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { todayISODate } from '@/lib/utils'
import type { DiaryEntry, DiaryListItem } from '@/types/diary'

export function DiaryView(): React.JSX.Element {
  const [items, setItems] = useState<DiaryListItem[]>([])
  const [selected, setSelected] = useState<string>(todayISODate())
  const [entry, setEntry] = useState<DiaryEntry | null>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<string | null>(null)

  const refreshList = useCallback(async () => {
    const list = await window.etudes.diaryList()
    setItems(list)
  }, [])

  const loadEntry = useCallback(async (date: string) => {
    const found = await window.etudes.diaryGet(date)
    setEntry(found)
    setTitle(found?.frontmatter.title ?? '')
    setBody(found?.body ?? '')
    setStatus(null)
  }, [])

  useEffect(() => {
    void refreshList()
    void loadEntry(selected)
  }, [refreshList, loadEntry, selected])

  useEffect(() => {
    return window.etudes.onDataChanged((payload) => {
      if (payload.kind === 'diary') {
        void refreshList()
        void loadEntry(selected)
      }
    })
  }, [refreshList, loadEntry, selected])

  async function openToday(): Promise<void> {
    const today = todayISODate()
    setSelected(today)
    const existing = await window.etudes.diaryGet(today)
    if (!existing) {
      const created = await window.etudes.diaryUpsert(today, 'Today', '')
      setEntry(created)
      setTitle(created.frontmatter.title)
      setBody(created.body)
      await refreshList()
    }
  }

  async function save(): Promise<void> {
    setSaving(true)
    try {
      const saved = await window.etudes.diaryUpsert(selected, title, body, entry?.frontmatter.tags ?? [])
      setEntry(saved)
      setStatus('Saved')
      await refreshList()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex h-full min-h-0">
      <div className="flex w-56 shrink-0 flex-col border-r border-border">
        <div className="flex items-center justify-between gap-2 border-b border-border p-3">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Entries</p>
          <Button size="sm" variant="secondary" onClick={() => void openToday()}>
            Today
          </Button>
        </div>
        <ul className="flex-1 overflow-auto p-2">
          {items.length === 0 ? (
            <li className="px-2 py-3 text-xs text-muted-foreground">No entries yet.</li>
          ) : (
            items.map((item) => (
              <li key={item.date}>
                <button
                  type="button"
                  className={`w-full rounded-md px-2 py-2 text-left text-sm ${
                    selected === item.date ? 'bg-secondary' : 'hover:bg-secondary/70'
                  }`}
                  onClick={() => setSelected(item.date)}
                >
                  <span className="block font-medium">{item.title}</span>
                  <span className="block font-mono text-[11px] text-muted-foreground">{item.date}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3 p-6">
        <div className="flex items-center justify-between gap-3">
          <p className="font-mono text-xs text-muted-foreground">{selected}</p>
          <div className="flex items-center gap-2">
            {status ? <span className="text-xs text-muted-foreground">{status}</span> : null}
            <Button size="sm" disabled={saving} onClick={() => void save()}>
              Save
            </Button>
          </div>
        </div>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title"
          className="text-base font-medium"
        />
        <Textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="What did you accomplish?"
          className="min-h-[320px] flex-1 font-normal leading-relaxed"
        />
      </div>
    </div>
  )
}
