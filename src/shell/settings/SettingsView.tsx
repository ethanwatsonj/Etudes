import { useState } from 'react'
import { cn } from '@/lib/utils'
import { ConnectionsSettings } from '@/shell/ConnectionsSettings'
import { ApiKeysPage } from '@/shell/settings/ApiKeysPage'
import { DesignSystemPage } from '@/shell/settings/DesignSystemPage'
import { GeneralPage } from '@/shell/settings/GeneralPage'

export type SettingsSection = 'general' | 'connections' | 'api-keys' | 'design-system'

const SETTINGS_SECTIONS: { id: SettingsSection; label: string }[] = [
  { id: 'general', label: 'General' },
  { id: 'connections', label: 'Connections' },
  { id: 'api-keys', label: 'API keys' },
  { id: 'design-system', label: 'Design System' }
]

interface SettingsViewProps {
  dataRoot: string
  schemaVersion: number | null
  onChangeRoot: () => void
}

/** Settings workspace: icon rail (Shell) + text second sidenav + pane. No app top bar. */
export function SettingsView({
  dataRoot,
  schemaVersion,
  onChangeRoot
}: SettingsViewProps): React.JSX.Element {
  const [section, setSection] = useState<SettingsSection>('general')

  return (
    <div className="flex h-full min-h-0 w-full flex-col md:flex-row">
      {/* Desktop: text second sidenav (Canva / Plane settings pattern). */}
      <aside
        className="hidden w-48 shrink-0 border-r border-border bg-secondary md:flex md:flex-col"
        aria-label="Settings sections"
      >
        <div className="px-3 pb-2 pt-5">
          <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Settings
          </p>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 px-2 pb-4">
          {SETTINGS_SECTIONS.map((item) => {
            const active = section === item.id
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'min-h-9 cursor-pointer rounded-md px-2.5 text-left text-sm transition-colors',
                  active
                    ? 'bg-muted font-medium text-foreground'
                    : 'font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                )}
                onClick={() => setSection(item.id)}
              >
                {item.label}
              </button>
            )
          })}
        </nav>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Narrow: horizontal text tabs inside settings (not an app top bar). */}
        <div className="shrink-0 border-b border-border md:hidden">
          <nav
            className="flex gap-1 overflow-x-auto px-3 py-2 pt-[max(0.5rem,calc(env(safe-area-inset-top)+2.75rem))]"
            aria-label="Settings sections"
          >
            {SETTINGS_SECTIONS.map((item) => {
              const active = section === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'min-h-9 shrink-0 cursor-pointer rounded-md px-3 text-sm transition-colors',
                    active
                      ? 'bg-muted font-medium text-foreground'
                      : 'font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                  )}
                  onClick={() => setSection(item.id)}
                >
                  {item.label}
                </button>
              )
            })}
          </nav>
        </div>

        <div className="min-h-0 flex-1 overflow-auto">
          <div className="box-border w-full max-w-3xl px-4 py-6 md:px-8 md:py-8">
            {section === 'general' ? (
              <GeneralPage
                dataRoot={dataRoot}
                schemaVersion={schemaVersion}
                onChangeRoot={onChangeRoot}
              />
            ) : null}
            {section === 'connections' ? (
              <div className="flex flex-col gap-5">
                <header>
                  <h2 className="text-xl font-semibold tracking-tight">Connections</h2>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    Sign-in for calendar, drive, and shared identity.
                  </p>
                </header>
                <ConnectionsSettings />
              </div>
            ) : null}
            {section === 'api-keys' ? <ApiKeysPage /> : null}
            {section === 'design-system' ? <DesignSystemPage /> : null}
          </div>
        </div>
      </div>
    </div>
  )
}
