import { useCallback, useEffect, useId, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Ellipsis, Flame, Images, Languages, Settings, Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { isElectron } from '@/lib/platform'
import { SECRET_SLOT_META, type SecretSlotId, type SecretStatus } from '@/types/secrets'
import type { AiAvailability } from '@/types/ai'

export type ShellModule = 'diary' | 'calories' | 'tagalog' | 'media' | 'settings'

interface ShellProps {
  module: ShellModule
  onNavigate: (module: ShellModule) => void
  children: React.ReactNode
}

type SpaceItem = { id: ShellModule; label: string; Icon: LucideIcon }

/** Full desktop rail order (Interfere-style). */
const DESKTOP_PRIMARY: SpaceItem[] = [
  { id: 'diary', label: 'Accomplishments', Icon: Trophy },
  { id: 'calories', label: 'Calories', Icon: Flame },
  { id: 'tagalog', label: 'Tagalog', Icon: Languages },
  { id: 'media', label: 'Media', Icon: Images }
]

const SETTINGS_NAV: SpaceItem = { id: 'settings', label: 'Settings', Icon: Settings }

/** Phone: keep ≤4 tabs — primary spaces + More overflow. */
const MOBILE_PRIMARY: SpaceItem[] = [
  { id: 'diary', label: 'Accomplishments', Icon: Trophy },
  { id: 'calories', label: 'Calories', Icon: Flame }
]

/** Overflow destinations opened from More (sheet). */
const MOBILE_MORE: SpaceItem[] = [
  { id: 'tagalog', label: 'Tagalog', Icon: Languages },
  { id: 'media', label: 'Media', Icon: Images },
  SETTINGS_NAV
]

/** Narrow Interfere-style spaces rail (~52px) on desktop. */
const RAIL_WIDTH_DESKTOP = 52

export function Shell({ module, onNavigate, children }: ShellProps): React.JSX.Element {
  const [moreOpen, setMoreOpen] = useState(false)
  const sheetTitleId = useId()
  const moreActive = MOBILE_MORE.some((item) => item.id === module)

  useEffect(() => {
    if (!moreOpen) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setMoreOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [moreOpen])

  function go(next: ShellModule): void {
    setMoreOpen(false)
    onNavigate(next)
  }

  return (
    <div className="flex h-full flex-col bg-background text-foreground md:flex-row">
      <aside
        className={cn(
          'flex shrink-0 border-border bg-secondary',
          // Narrow: bottom tab bar (safe-area for notched phones)
          'order-last border-t pb-[env(safe-area-inset-bottom)]',
          // Desktop: left rail
          'md:order-none md:border-t-0 md:border-r md:pb-0'
        )}
        style={{ ['--rail-w' as string]: `${RAIL_WIDTH_DESKTOP}px` }}
        aria-label="Spaces"
      >
        {/*
          Normal macOS titlebar owns window chrome (real traffic lights).
          No hiddenInset padding, no app-region drag, no custom light UI.
        */}

        {/* Desktop: full vertical icon rail (unchanged). */}
        <nav
          className={cn(
            'hidden w-[var(--rail-w)] flex-1 flex-col items-center justify-start gap-1 px-1.5 py-2 md:flex'
          )}
        >
          {DESKTOP_PRIMARY.map((item) => (
            <SpaceButton
              key={item.id}
              label={item.label}
              Icon={item.Icon}
              active={module === item.id}
              onClick={() => go(item.id)}
              layout="rail"
            />
          ))}
          <div className="flex-1" aria-hidden />
          <SpaceButton
            label={SETTINGS_NAV.label}
            Icon={SETTINGS_NAV.Icon}
            active={module === SETTINGS_NAV.id}
            onClick={() => go(SETTINGS_NAV.id)}
            layout="rail"
          />
        </nav>

        {/* Mobile: ≤4 tabs — Accomplishments, Calories, More. */}
        <nav
          className={cn(
            'flex w-full items-stretch justify-around gap-0.5 px-1 pt-1 md:hidden'
          )}
        >
          {MOBILE_PRIMARY.map((item) => (
            <SpaceButton
              key={item.id}
              label={item.label}
              Icon={item.Icon}
              active={module === item.id}
              onClick={() => go(item.id)}
              layout="tab"
            />
          ))}
          <SpaceButton
            label="More"
            Icon={Ellipsis}
            active={moreActive || moreOpen}
            onClick={() => setMoreOpen(true)}
            layout="tab"
            ariaExpanded={moreOpen}
            ariaHasPopup="dialog"
          />
        </nav>
      </aside>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-auto">{children}</div>
      </main>

      {moreOpen ? (
        <MoreSheet
          titleId={sheetTitleId}
          activeModule={module}
          items={MOBILE_MORE}
          onClose={() => setMoreOpen(false)}
          onSelect={go}
        />
      ) : null}
    </div>
  )
}

interface SpaceButtonProps {
  label: string
  Icon: LucideIcon
  active: boolean
  onClick: () => void
  layout: 'tab' | 'rail'
  ariaExpanded?: boolean
  ariaHasPopup?: 'dialog'
}

function SpaceButton({
  label,
  Icon,
  active,
  onClick,
  layout,
  ariaExpanded,
  ariaHasPopup
}: SpaceButtonProps): React.JSX.Element {
  const tab = layout === 'tab'
  return (
    <div
      className={cn(
        'group relative flex justify-center',
        tab ? 'min-w-0 flex-1' : 'w-full flex-none'
      )}
    >
      <button
        type="button"
        aria-label={label}
        aria-current={active && ariaExpanded === undefined ? 'page' : undefined}
        aria-expanded={ariaExpanded}
        aria-haspopup={ariaHasPopup}
        title={label}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md transition-colors',
          tab
            ? 'min-h-11 w-full max-w-20 py-1.5'
            : 'size-9 max-w-none py-0',
          active
            ? 'bg-muted text-foreground'
            : 'bg-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground'
        )}
        onClick={onClick}
      >
        <Icon className={cn(tab ? 'size-5' : 'size-[18px]')} strokeWidth={1.75} aria-hidden />
        {tab ? (
          <span className="max-w-full truncate px-0.5 text-[10px] font-medium leading-none">
            {label === 'Accomplishments' ? 'Days' : label}
          </span>
        ) : null}
      </button>
      {!tab ? (
        <span
          role="tooltip"
          className={cn(
            'pointer-events-none absolute left-full top-1/2 z-50 ml-2 -translate-y-1/2',
            'whitespace-nowrap rounded-md border border-border bg-card px-2 py-1',
            'text-[11px] font-medium text-foreground shadow-sm',
            'opacity-0 transition-opacity duration-100',
            'group-hover:opacity-100'
          )}
        >
          {label}
        </span>
      ) : null}
    </div>
  )
}

interface MoreSheetProps {
  titleId: string
  activeModule: ShellModule
  items: SpaceItem[]
  onClose: () => void
  onSelect: (module: ShellModule) => void
}

/** Light bottom sheet — Slack/Deel-style overflow list (mobile only). */
function MoreSheet({
  titleId,
  activeModule,
  items,
  onClose,
  onSelect
}: MoreSheetProps): React.JSX.Element {
  return (
    <div className="fixed inset-0 z-50 md:hidden" role="presentation">
      <button
        type="button"
        aria-label="Dismiss"
        className="absolute inset-0 cursor-pointer bg-foreground/25"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'absolute inset-x-0 bottom-0 flex max-h-[78%] flex-col',
          'rounded-t-xl border border-border bg-card shadow-lg',
          'pb-[env(safe-area-inset-bottom)]'
        )}
      >
        <div className="flex flex-col items-center pt-2.5">
          <div className="h-1 w-9 rounded-full bg-border" aria-hidden />
          <div className="flex w-full items-center justify-between px-4 pb-2 pt-3">
            <h2 id={titleId} className="text-sm font-semibold tracking-tight text-foreground">
              More spaces
            </h2>
            <button
              type="button"
              className="cursor-pointer rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>
        <ul className="min-h-0 flex-1 overflow-auto px-2 pb-3">
          {items.map((item) => {
            const active = activeModule === item.id
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors',
                    active
                      ? 'bg-muted text-foreground'
                      : 'text-foreground hover:bg-muted/50'
                  )}
                  onClick={() => onSelect(item.id)}
                >
                  <span
                    className={cn(
                      'flex size-9 shrink-0 items-center justify-center rounded-md',
                      active ? 'bg-background text-foreground' : 'bg-secondary text-muted-foreground'
                    )}
                  >
                                    <item.Icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{item.label}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

interface SettingsViewProps {
  dataRoot: string
  schemaVersion: number | null
  onChangeRoot: () => void
}

export function SettingsView({
  dataRoot,
  schemaVersion,
  onChangeRoot
}: SettingsViewProps): React.JSX.Element {
  const electron = isElectron()

  return (
    // Block layout (not nested flex row): avoids flex-shrink + break-* collapsing to ~1ch.
    <div className="box-border w-full max-w-2xl px-4 py-6 md:px-8 md:py-8">
      <div className="flex flex-col gap-5 md:gap-6">
        <div>
          <h2 className="text-xl font-semibold tracking-tight md:text-xl">Settings</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Data root, schema, and local API keys.
          </p>
        </div>
        <div className="min-w-0 space-y-3 rounded-md border border-border bg-card p-4">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Data root</p>
          <p className="break-all font-mono text-sm leading-relaxed md:text-xs" title={dataRoot}>
            {dataRoot}
          </p>
          <p className="text-sm text-muted-foreground">
            Schema version: {schemaVersion ?? '—'}
          </p>
          {!electron ? (
            <p className="text-sm leading-relaxed text-muted-foreground md:text-xs">
              Browser annotate shell — mock storage in localStorage, not real files.
            </p>
          ) : null}
          <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap">
            <Button
              variant="outline"
              className="min-h-11 w-full sm:w-auto md:min-h-10"
              onClick={onChangeRoot}
              disabled={!electron}
            >
              Change folder…
            </Button>
            {electron ? (
              <Button
                variant="secondary"
                className="min-h-11 w-full sm:w-auto md:min-h-10"
                onClick={() => void window.etudes.openDataRoot()}
              >
                Open in Finder
              </Button>
            ) : null}
          </div>
        </div>
        <SecretsSettings />
      </div>
    </div>
  )
}

function SecretsSettings(): React.JSX.Element {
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
    <div className="min-w-0 space-y-3 rounded-md border border-border bg-card p-4">
      <div>
        <p className="text-xs uppercase tracking-wide text-muted-foreground">API keys</p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Stored locally via {electron ? 'Electron safeStorage' : 'browser localStorage mock'} — never
          in the data-root folder. Voice / STT keys come later.
        </p>
      </div>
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
  )
}
