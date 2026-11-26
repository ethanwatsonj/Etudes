import { useCallback, useEffect, useState } from 'react'
import {
  CheckCircle2,
  CircleAlert,
  Link2,
  Loader2,
  RefreshCw,
  Shield,
  Unplug
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { isElectron } from '@/lib/platform'
import {
  CONNECTION_PROVIDER_META,
  type ConnectionProviderId,
  type ConnectionProviderMeta,
  type ConnectionStatus
} from '@/types/connections'

function formatConnectedAt(iso: string | null): string | null {
  if (!iso) return null
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date(iso))
  } catch {
    return iso.slice(0, 19)
  }
}

function statusTone(status: ConnectionStatus | undefined): {
  label: string
  className: string
} {
  if (status?.connected) {
    return {
      label: status.oauthConfigured ? 'Connected' : 'Connected · stub',
      className: 'bg-[#1a7a4c]/15 text-[#1a7a4c]'
    }
  }
  if (status && !status.oauthConfigured) {
    return {
      label: 'Setup needed',
      className: 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
    }
  }
  return {
    label: 'Not connected',
    className: 'bg-muted text-muted-foreground'
  }
}

function ProviderGlyph({ id }: { id: ConnectionProviderId }): React.JSX.Element {
  // Simple monogram tile — production platforms use brand marks; keep Etudes-neutral.
  const letter = id === 'google' ? 'G' : id.slice(0, 1).toUpperCase()
  return (
    <span
      className={cn(
        'flex size-11 shrink-0 items-center justify-center rounded-xl',
        'bg-[#8ECCFA]/25 text-[15px] font-semibold tracking-tight text-foreground',
        'ring-1 ring-[#8ECCFA]/35'
      )}
      aria-hidden
    >
      {letter}
    </span>
  )
}

function ProviderCard({
  provider,
  status,
  busy,
  error,
  onConnect,
  onDisconnect
}: {
  provider: ConnectionProviderMeta
  status: ConnectionStatus | undefined
  busy: boolean
  error: string | null
  onConnect: () => void
  onDisconnect: () => void
}): React.JSX.Element {
  const connected = status?.connected ?? false
  const tone = statusTone(status)
  const connectedAt = formatConnectedAt(status?.connectedAt ?? null)

  return (
    <article
      className={cn(
        'w-full min-w-0 rounded-2xl border border-border bg-card',
        'px-4 py-4 md:px-5 md:py-5'
      )}
    >
      <div className="flex w-full min-w-0 items-start gap-3">
        <ProviderGlyph id={provider.id} />
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex w-full min-w-0 flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[15px] font-semibold tracking-tight">{provider.label}</h3>
                <span
                  className={cn(
                    'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium',
                    tone.className
                  )}
                >
                  {tone.label}
                </span>
              </div>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {provider.description}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {provider.uses.map((use) => (
              <span
                key={use}
                className="rounded-md bg-muted/70 px-2 py-0.5 text-[11px] text-muted-foreground"
              >
                {use}
              </span>
            ))}
          </div>

          <div className="space-y-2">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              <Shield className="size-3" strokeWidth={1.75} aria-hidden />
              Scopes
            </p>
            <ul className="grid w-full min-w-0 gap-1.5 sm:grid-cols-2">
              {provider.scopes.map((scope) => (
                <li
                  key={scope.id}
                  className="min-w-0 rounded-lg border border-border/70 bg-background/60 px-2.5 py-2"
                >
                  <p className="truncate text-[13px] font-medium">{scope.label}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                    {scope.purpose}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          {connected ? (
            <div className="space-y-1 text-sm">
              {status?.accountLabel ? (
                <p className="min-w-0 truncate">
                  <span className="text-muted-foreground">Account · </span>
                  {status.accountLabel}
                </p>
              ) : null}
              {connectedAt ? (
                <p className="text-[12px] text-muted-foreground">Connected {connectedAt}</p>
              ) : null}
            </div>
          ) : null}

          {status?.detail ? (
            <p className="flex gap-2 text-[13px] leading-relaxed text-muted-foreground">
              {status.oauthConfigured || connected ? (
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-[#1a7a4c]" aria-hidden />
              ) : (
                <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-amber-600" aria-hidden />
              )}
              <span className="min-w-0">{status.detail}</span>
            </p>
          ) : null}

          {provider.docsHint ? (
            <p className="font-mono text-[11px] leading-relaxed text-muted-foreground">
              {provider.docsHint}
            </p>
          ) : null}

          {error ? (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-[13px] text-destructive" role="alert">
              {error}
            </p>
          ) : null}

          <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap">
            {connected ? (
              <Button
                variant="outline"
                className="h-10 min-w-0 cursor-pointer gap-2 sm:w-auto"
                disabled={busy}
                onClick={onDisconnect}
              >
                {busy ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Unplug className="size-4" aria-hidden />
                )}
                Disconnect
              </Button>
            ) : (
              <Button
                className="h-10 min-w-0 cursor-pointer gap-2 sm:w-auto"
                disabled={busy}
                onClick={onConnect}
              >
                {busy ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Link2 className="size-4" aria-hidden />
                )}
                Connect
              </Button>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}

export function ConnectionsSettings(): React.JSX.Element {
  const electron = isElectron()
  const [statuses, setStatuses] = useState<ConnectionStatus[]>([])
  const [busy, setBusy] = useState<ConnectionProviderId | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [errors, setErrors] = useState<Partial<Record<ConnectionProviderId, string>>>({})

  const refresh = useCallback(async () => {
    const next = await window.etudes.connectionsList()
    setStatuses(next)
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  async function refreshAll(): Promise<void> {
    setRefreshing(true)
    setMessage(null)
    try {
      await refresh()
      setMessage('Status refreshed.')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not refresh')
    } finally {
      setRefreshing(false)
    }
  }

  async function connect(id: ConnectionProviderId): Promise<void> {
    setBusy(id)
    setMessage(null)
    setErrors((prev) => ({ ...prev, [id]: undefined }))
    try {
      const result = await window.etudes.connectionsConnect(id)
      setStatuses((prev) =>
        prev.map((item) => (item.id === result.status.id ? result.status : item))
      )
      if (!result.ok) {
        setErrors((prev) => ({ ...prev, [id]: result.reason }))
        return
      }
      setMessage(
        result.status.oauthConfigured
          ? 'Connected (local stub) — full Google OAuth comes next.'
          : 'Connected (local stub) — configure OAuth client when you are ready for real sign-in.'
      )
      await refresh()
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        [id]: err instanceof Error ? err.message : 'Connect failed'
      }))
    } finally {
      setBusy(null)
    }
  }

  async function disconnect(id: ConnectionProviderId): Promise<void> {
    setBusy(id)
    setMessage(null)
    setErrors((prev) => ({ ...prev, [id]: undefined }))
    try {
      const result = await window.etudes.connectionsDisconnect(id)
      setStatuses((prev) =>
        prev.map((item) => (item.id === result.status.id ? result.status : item))
      )
      if (!result.ok) {
        setErrors((prev) => ({ ...prev, [id]: result.reason }))
        return
      }
      setMessage('Disconnected.')
      await refresh()
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        [id]: err instanceof Error ? err.message : 'Disconnect failed'
      }))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <div className="flex w-full min-w-0 flex-wrap items-start justify-between gap-3">
        <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
          Agent-style connections — status, scopes, and connect/disconnect. Session state stays in{' '}
          {electron ? 'Electron userData' : 'browser localStorage'}, never the data-root folder.
          Tokens are never sent to the renderer.
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-9 shrink-0 cursor-pointer gap-1.5"
          disabled={refreshing || busy !== null}
          onClick={() => void refreshAll()}
        >
          <RefreshCw className={cn('size-3.5', refreshing && 'animate-spin')} aria-hidden />
          Refresh
        </Button>
      </div>

      <div className="flex w-full min-w-0 flex-col gap-3">
        {CONNECTION_PROVIDER_META.map((provider) => {
          const status = statuses.find((item) => item.id === provider.id)
          return (
            <ProviderCard
              key={provider.id}
              provider={provider}
              status={status}
              busy={busy === provider.id}
              error={errors[provider.id] ?? null}
              onConnect={() => void connect(provider.id)}
              onDisconnect={() => void disconnect(provider.id)}
            />
          )
        })}
      </div>

      {message ? (
        <p className="text-sm text-muted-foreground" role="status">
          {message}
        </p>
      ) : null}
    </div>
  )
}
