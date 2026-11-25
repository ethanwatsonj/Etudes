import type { LucideIcon } from 'lucide-react'
import { Flame, Languages, Settings, Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { isElectron } from '@/lib/platform'

/** Vertical clearance so rail icons sit below macOS traffic lights (hiddenInset). */
const TRAFFIC_LIGHT_PAD_TOP = 36

export type ShellModule = 'diary' | 'calories' | 'tagalog' | 'settings'

interface ShellProps {
  module: ShellModule
  onNavigate: (module: ShellModule) => void
  children: React.ReactNode
}

const PRIMARY_NAV: { id: Exclude<ShellModule, 'settings'>; label: string; Icon: LucideIcon }[] = [
  { id: 'diary', label: 'Accomplishments', Icon: Trophy },
  { id: 'calories', label: 'Calories', Icon: Flame },
  { id: 'tagalog', label: 'Tagalog', Icon: Languages }
]

const SETTINGS_NAV = { id: 'settings' as const, label: 'Settings', Icon: Settings }

/** Narrow Interfere-style spaces rail (~52px). */
const RAIL_WIDTH = 52

export function Shell({ module, onNavigate, children }: ShellProps): React.JSX.Element {
  const electron = isElectron()

  return (
    <div className="flex h-full bg-background text-foreground">
      <aside
        className={cn(
          'flex shrink-0 flex-col border-r border-border bg-secondary',
          electron && 'app-drag'
        )}
        style={{ width: RAIL_WIDTH }}
        aria-label="Spaces"
      >
        {/*
          Traffic-light clearance is top padding on the rail itself (drag chrome),
          not a separate empty title strip. Web: no drag / no inset waste.
        */}
        <nav
          className="flex flex-1 flex-col items-center gap-1 px-1.5 pb-2"
          style={{ paddingTop: electron ? TRAFFIC_LIGHT_PAD_TOP : 8 }}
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
          <div className="flex-1" aria-hidden />
          <SpaceButton
            label={SETTINGS_NAV.label}
            Icon={SETTINGS_NAV.Icon}
            active={module === SETTINGS_NAV.id}
            onClick={() => onNavigate(SETTINGS_NAV.id)}
          />
        </nav>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col">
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
    <div className="group relative flex w-full justify-center">
      <button
        type="button"
        aria-label={label}
        aria-current={active ? 'page' : undefined}
        title={label}
        className={cn(
          'app-no-drag peer flex size-9 cursor-pointer items-center justify-center rounded-md transition-colors',
          active
            ? 'bg-muted text-foreground'
            : 'bg-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground'
        )}
        onClick={onClick}
      >
        <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
      </button>
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute left-full top-1/2 z-50 ml-2 -translate-y-1/2',
          'whitespace-nowrap rounded-md border border-border bg-card px-2 py-1',
          'text-[11px] font-medium text-foreground shadow-sm',
          'opacity-0 transition-opacity duration-100',
          'group-hover:opacity-100 peer-focus-visible:opacity-100'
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
    <div className="box-border w-full max-w-2xl px-8 py-8">
      <div className="flex flex-col gap-6">
        <div>
          <h2 className="text-xl font-semibold">Settings</h2>
          <p className="mt-1 text-sm text-muted-foreground">Data root and schema only for v1.</p>
        </div>
        <div className="min-w-0 space-y-2 rounded-md border border-border bg-card p-4">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Data root</p>
          <p className="truncate font-mono text-xs" title={dataRoot}>
            {dataRoot}
          </p>
          <p className="text-sm text-muted-foreground">
            Schema version: {schemaVersion ?? '—'}
          </p>
          {!electron ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              Browser annotate shell — mock storage in localStorage, not real files.
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2 pt-2">
            <Button variant="outline" onClick={onChangeRoot} disabled={!electron}>
              Change folder…
            </Button>
            {electron ? (
              <Button variant="secondary" onClick={() => void window.etudes.openDataRoot()}>
                Open in Finder
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}
