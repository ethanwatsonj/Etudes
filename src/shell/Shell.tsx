import type { LucideIcon } from 'lucide-react'
import { Flame, Images, Languages, Settings, Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { isElectron } from '@/lib/platform'

export type ShellModule = 'diary' | 'calories' | 'tagalog' | 'media' | 'settings'

interface ShellProps {
  module: ShellModule
  onNavigate: (module: ShellModule) => void
  children: React.ReactNode
}

const PRIMARY_NAV: { id: Exclude<ShellModule, 'settings'>; label: string; Icon: LucideIcon }[] = [
  { id: 'diary', label: 'Accomplishments', Icon: Trophy },
  { id: 'calories', label: 'Calories', Icon: Flame },
  { id: 'tagalog', label: 'Tagalog', Icon: Languages },
  { id: 'media', label: 'Media', Icon: Images }
]

const SETTINGS_NAV = { id: 'settings' as const, label: 'Settings', Icon: Settings }

/** Narrow Interfere-style spaces rail (~52px) on desktop. */
const RAIL_WIDTH_DESKTOP = 52

export function Shell({ module, onNavigate, children }: ShellProps): React.JSX.Element {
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
        <nav
          className={cn(
            'flex w-full items-stretch',
            // Mobile: evenly spaced horizontal tabs
            'justify-around gap-0.5 px-1 pt-1',
            // Desktop: vertical icon column
            'md:w-[var(--rail-w)] md:flex-1 md:flex-col md:items-center md:justify-start md:gap-1 md:px-1.5 md:py-2'
          )}
        >
          {PRIMARY_NAV.map((item) => (
            <SpaceButton
              key={item.id}
              label={item.label}
              Icon={item.Icon}
              active={module === item.id}
              onClick={() => onNavigate(item.id)}
            />
          ))}
          <div className="hidden flex-1 md:block" aria-hidden />
          <SpaceButton
            label={SETTINGS_NAV.label}
            Icon={SETTINGS_NAV.Icon}
            active={module === SETTINGS_NAV.id}
            onClick={() => onNavigate(SETTINGS_NAV.id)}
          />
        </nav>
      </aside>
      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-auto">{children}</div>
      </main>
    </div>
  )
}

interface SpaceButtonProps {
  label: string
  Icon: LucideIcon
  active: boolean
  onClick: () => void
}

function SpaceButton({ label, Icon, active, onClick }: SpaceButtonProps): React.JSX.Element {
  return (
    <div className="group relative flex min-w-0 flex-1 justify-center md:w-full md:flex-none">
      <button
        type="button"
        aria-label={label}
        aria-current={active ? 'page' : undefined}
        title={label}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md transition-colors',
          // ≥44px touch target on phone; compact on desktop rail
          'min-h-11 w-full max-w-16 py-1.5 md:size-9 md:max-w-none md:py-0',
          active
            ? 'bg-muted text-foreground'
            : 'bg-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground'
        )}
        onClick={onClick}
      >
        <Icon className="size-5 md:size-[18px]" strokeWidth={1.75} aria-hidden />
        <span className="max-w-full truncate px-0.5 text-[10px] font-medium leading-none md:hidden">
          {label === 'Accomplishments' ? 'Days' : label}
        </span>
      </button>
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute left-full top-1/2 z-50 ml-2 -translate-y-1/2',
          'whitespace-nowrap rounded-md border border-border bg-card px-2 py-1',
          'text-[11px] font-medium text-foreground shadow-sm',
          'opacity-0 transition-opacity duration-100',
          'group-hover:opacity-100',
          // Tooltips only make sense beside the desktop rail
          'hidden md:block'
        )}
      >
        {label}
      </span>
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
            Data root and schema only for v1.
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
      </div>
    </div>
  )
}
