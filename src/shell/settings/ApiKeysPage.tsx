import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { isElectron } from '@/lib/platform'
import { SECRET_SLOT_META, type SecretSlotId, type SecretStatus } from '@/types/secrets'
import type { AiAvailability } from '@/types/ai'

export function ApiKeysPage(): React.JSX.Element {
  const electron = isElectron()
  const [statuses, setStatuses] = useState<SecretStatus[]>([])
  const [ai, setAi] = useState<AiAvailability | null>(null)
  const [drafts, setDrafts] = useState<Partial<Record<SecretSlotId, string>>>({})
  const [busy, setBusy] = useState<SecretSlotId | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const [nextStatuses, nextAi] = await Promise.all([
      window.etudes.secretsList(),
      window.etudes.aiStatus()
    ])
    setStatuses(nextStatuses)
    setAi(nextAi)
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  async function save(id: SecretSlotId): Promise<void> {
    const value = drafts[id] ?? ''
    setBusy(id)
    setMessage(null)
    try {
      const result = await window.etudes.secretsSet(id, value)
      if (!result.ok) {
        setMessage(result.reason)
        return
      }
      setDrafts((prev) => ({ ...prev, [id]: '' }))
      setMessage('Saved securely.')
      await refresh()
    } finally {
      setBusy(null)
    }
  }

  async function clear(id: SecretSlotId): Promise<void> {
    setBusy(id)
    setMessage(null)
    try {
      const result = await window.etudes.secretsDelete(id)
      if (!result.ok) {
        setMessage(result.reason)
        return
      }
      setDrafts((prev) => ({ ...prev, [id]: '' }))
      setMessage('Cleared.')
      await refresh()
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h2 className="text-xl font-semibold tracking-tight">API keys</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Stored locally via {electron ? 'Electron safeStorage' : 'browser localStorage mock'} — never
          in the data-root folder. Voice / STT keys come later.
        </p>
      </header>

      <div className="min-w-0 space-y-3 rounded-md border border-border bg-card p-4">
        {SECRET_SLOT_META.map((slot) => {
          const status = statuses.find((item) => item.id === slot.id)
          const configured = status?.configured ?? false
          return (
            <div key={slot.id} className="space-y-2 border-t border-border pt-3 first:border-t-0 first:pt-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-medium">{slot.label}</p>
                <p className="text-xs text-muted-foreground">
                  {configured ? 'Configured' : 'Not set'}
                </p>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground md:text-xs">
                {slot.description}
              </p>
              <Input
                type="password"
                autoComplete="off"
                spellCheck={false}
                placeholder={configured ? '••••••••  (enter new value to replace)' : 'Paste API key'}
                value={drafts[slot.id] ?? ''}
                onChange={(e) =>
                  setDrafts((prev) => ({ ...prev, [slot.id]: e.target.value }))
                }
                className="min-h-11 font-mono text-sm md:min-h-10 md:text-xs"
              />
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <Button
                  className="min-h-11 w-full sm:w-auto md:min-h-10"
                  disabled={busy === slot.id || !(drafts[slot.id] ?? '').trim()}
                  onClick={() => void save(slot.id)}
                >
                  Save key
                </Button>
                <Button
                  variant="outline"
                  className="min-h-11 w-full sm:w-auto md:min-h-10"
                  disabled={busy === slot.id || !configured}
                  onClick={() => void clear(slot.id)}
                >
                  Clear
                </Button>
              </div>
            </div>
          )
        })}
        {ai ? (
          <p className="border-t border-border pt-3 text-sm leading-relaxed text-muted-foreground md:text-xs">
            AI hooks: {ai.providerReady ? 'ready' : 'stubbed'}
            {ai.reason ? ` — ${ai.reason}` : ''}
          </p>
        ) : null}
        {message ? (
          <p className="text-sm text-muted-foreground md:text-xs" role="status">
            {message}
          </p>
        ) : null}
      </div>
    </div>
  )
}
