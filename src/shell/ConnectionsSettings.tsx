import { useCallback, useEffect, useState } from 'react'
import { Link2, Unplug } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { isElectron } from '@/lib/platform'
import {
  CONNECTION_PROVIDER_META,
  type ConnectionProviderId,
  type ConnectionStatus
} from '@/types/connections'

export function ConnectionsSettings(): React.JSX.Element {
  const electron = isElectron()
  const [statuses, setStatuses] = useState<ConnectionStatus[]>([])
  const [busy, setBusy] = useState<ConnectionProviderId | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const next = await window.etudes.connectionsList()
    setStatuses(next)
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  async function connect(id: ConnectionProviderId): Promise<void> {
    setBusy(id)
    setMessage(null)
    try {
      const result = await window.etudes.connectionsConnect(id)
      setStatuses((prev) =>
        prev.map((item) => (item.id === result.status.id ? result.status : item))
      )
      if (!result.ok) {
        setMessage(result.reason)
        return
      }
      setMessage(
        result.status.oauthConfigured
          ? 'Connected (local stub) — full Google OAuth comes next.'
          : 'Connected (local stub) — OAuth client not configured yet.'
      )
      await refresh()
    } finally {
      setBusy(null)
    }
  }

  async function disconnect(id: ConnectionProviderId): Promise<void> {
    setBusy(id)
    setMessage(null)
    try {
      const result = await window.etudes.connectionsDisconnect(id)
      setStatuses((prev) =>
        prev.map((item) => (item.id === result.status.id ? result.status : item))
      )
      if (!result.ok) {
        setMessage(result.reason)
        return
      }
      setMessage('Disconnected.')
      await refresh()
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="min-w-0 space-y-3 rounded-md border border-border bg-card p-4">
      <div>
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Connections</p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Sign in for calendar, drive, and shared identity. Session state stays in{' '}
          {electron ? 'Electron userData' : 'browser localStorage'} — never the data-root folder.
        </p>
      </div>
      {CONNECTION_PROVIDER_META.map((provider) => {
        const status = statuses.find((item) => item.id === provider.id)
        const connected = status?.connected ?? false
        const oauthConfigured = status?.oauthConfigured ?? false
        return (
          <div
            key={provider.id}
            className="space-y-2 border-t border-border pt-3 first:border-t-0 first:pt-0"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-medium">{provider.label}</p>
              <p className="text-xs text-muted-foreground">
                {connected ? 'Connected' : 'Not connected'}
                {connected ? ' · stub' : ''}
              </p>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground md:text-xs">
              {provider.description}
            </p>
            {status?.accountLabel ? (
              <p className="text-sm text-foreground md:text-xs">{status.accountLabel}</p>
            ) : null}
            {status?.detail ? (
              <p className="text-sm leading-relaxed text-muted-foreground md:text-xs">
                {status.detail}
              </p>
            ) : null}
            <p className="text-xs text-muted-foreground">
              OAuth client: {oauthConfigured ? 'configured' : 'not configured'}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {connected ? (
                <Button
                  variant="outline"
                  className="min-h-11 w-full sm:w-auto md:min-h-10"
                  disabled={busy === provider.id}
                  onClick={() => void disconnect(provider.id)}
                >
                  <Unplug className="mr-2 size-4" aria-hidden />
                  Disconnect
                </Button>
              ) : (
                <Button
                  className="min-h-11 w-full sm:w-auto md:min-h-10"
                  disabled={busy === provider.id}
                  onClick={() => void connect(provider.id)}
                >
                  <Link2 className="mr-2 size-4" aria-hidden />
                  Connect
                </Button>
              )}
            </div>
          </div>
        )
      })}
      {message ? (
        <p className="border-t border-border pt-3 text-sm text-muted-foreground md:text-xs" role="status">
          {message}
        </p>
      ) : null}
    </div>
  )
}
