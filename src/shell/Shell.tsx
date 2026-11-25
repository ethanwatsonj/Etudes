import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

export type ShellModule = 'diary' | 'calories' | 'settings'

interface ShellProps {
  module: ShellModule
  onNavigate: (module: ShellModule) => void
  dataRoot: string
  children: React.ReactNode
}

const NAV: { id: ShellModule; label: string }[] = [
  { id: 'diary', label: 'Diary' },
  { id: 'calories', label: 'Calories' },
  { id: 'settings', label: 'Settings' }
]

export function Shell({ module, onNavigate, dataRoot, children }: ShellProps): React.JSX.Element {
  return (
    <div className="flex h-full bg-background text-foreground">
      <aside className="flex w-52 shrink-0 flex-col border-r border-border bg-secondary">
        <div className="app-drag flex h-12 items-end px-4 pb-2">
          <span className="app-no-drag text-[15px] font-semibold tracking-tight">Etudes</span>
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-2">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={cn(
                'app-no-drag rounded-md px-3 py-2 text-left text-sm transition-colors',
                module === item.id
                  ? 'bg-card text-foreground'
                  : 'text-muted-foreground hover:bg-card/70 hover:text-foreground'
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
        <div className="app-drag h-12 shrink-0 border-b border-border" />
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
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 p-8">
      <div>
        <h2 className="text-xl font-semibold">Settings</h2>
        <p className="mt-1 text-sm text-muted-foreground">Data root and schema only for v1.</p>
      </div>
      <div className="space-y-2 rounded-md border border-border bg-card p-4">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Data root</p>
        <p className="break-all font-mono text-xs">{dataRoot}</p>
        <p className="text-sm text-muted-foreground">
          Schema version: {schemaVersion ?? '—'}
        </p>
        <div className="flex gap-2 pt-2">
          <Button variant="outline" onClick={onChangeRoot}>
            Change folder…
          </Button>
          <Button variant="secondary" onClick={() => void window.etudes.openDataRoot()}>
            Open in Finder
          </Button>
        </div>
      </div>
    </div>
  )
}
