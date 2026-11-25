import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { isElectron, TRAFFIC_LIGHT_PAD_LEFT } from '@/lib/platform'

export type ShellModule = 'diary' | 'calories' | 'tagalog' | 'settings'

interface ShellProps {
  module: ShellModule
  onNavigate: (module: ShellModule) => void
  dataRoot: string
  children: React.ReactNode
}

const NAV: { id: ShellModule; label: string }[] = [
  { id: 'diary', label: 'Accomplishments' },
  { id: 'calories', label: 'Calories' },
  { id: 'tagalog', label: 'Tagalog' },
  { id: 'settings', label: 'Settings' }
]

export function Shell({ module, onNavigate, dataRoot, children }: ShellProps): React.JSX.Element {
  const electron = isElectron()

  return (
    <div className="flex h-full bg-background text-foreground">
      <aside className="flex w-52 shrink-0 flex-col border-r border-border bg-secondary">
        {/* Electron-only drag/traffic-light strip — no brand label; collapsed on web */}
        {electron ? (
          <div
            className="app-drag h-10 shrink-0"
            style={{ paddingLeft: TRAFFIC_LIGHT_PAD_LEFT }}
            aria-hidden
          />
        ) : null}
        <nav className="flex flex-1 flex-col gap-1 p-2">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={cn(
                'app-no-drag cursor-pointer rounded-md px-3 py-2 text-left text-sm transition-colors',
                module === item.id
                  ? 'bg-muted text-foreground'
                  : 'bg-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground'
              )}
              onClick={() => onNavigate(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="border-t border-border p-3">
          <p className="truncate font-mono text-[10px] text-muted-foreground" title={dataRoot}>
            {dataRoot}
          </p>
        </div>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col">
        {/* Titlebar drag only in Electron; empty strip is wasted space in browser annotate */}
        {electron ? <div className="app-drag h-10 shrink-0 border-b border-border" aria-hidden /> : null}
        <div className="min-h-0 flex-1 overflow-auto">{children}</div>
      </main>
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
