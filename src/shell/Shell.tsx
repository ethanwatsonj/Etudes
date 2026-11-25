import { useEffect, useId, useRef, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Check, ChevronDown, Flame, Images, Languages, Settings, Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { isElectron } from '@/lib/platform'

export type ShellModule = 'diary' | 'calories' | 'tagalog' | 'media' | 'settings'
export { SettingsView } from '@/shell/settings/SettingsView'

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

/** Phone space switcher: all destinations in one PostHog-style menu. */
const MOBILE_SPACES: SpaceItem[] = [
  { id: 'diary', label: 'Days', Icon: Trophy },
  { id: 'calories', label: 'Calories', Icon: Flame },
  { id: 'tagalog', label: 'Tagalog', Icon: Languages },
  { id: 'media', label: 'Media', Icon: Images },
  SETTINGS_NAV
]

/** Narrow Interfere-style spaces rail (~52px) on desktop. */
const RAIL_WIDTH_DESKTOP = 52

export function Shell({ module, onNavigate, children }: ShellProps): React.JSX.Element {
  const electron = isElectron()

  function go(next: ShellModule): void {
    onNavigate(next)
  }

  return (
    <div className="flex h-full flex-col bg-background text-foreground md:flex-row">
      {/* Desktop: left icon rail only. Hidden on narrow. */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-border bg-secondary md:flex',
          // Electron: unused rail chrome is draggable; buttons use app-no-drag.
          electron && 'app-drag'
        )}
        style={{ ['--rail-w' as string]: `${RAIL_WIDTH_DESKTOP}px` }}
        aria-label="Spaces"
      >
        {/*
          hiddenInset: no native titlebar strip. Traffic lights overlay the
          top of this rail — pad icons below them. Drag only unused rail gaps.
        */}
        <nav
          className={cn(
            'flex w-[var(--rail-w)] flex-1 flex-col items-center justify-start gap-1 px-1.5 pb-2',
            // Clear traffic lights when Electron uses hiddenInset.
            electron ? 'pt-11' : 'pt-2'
          )}
        >
          {DESKTOP_PRIMARY.map((item) => (
            <SpaceButton
              key={item.id}
              label={item.label}
              Icon={item.Icon}
              active={module === item.id}
              onClick={() => go(item.id)}
            />
          ))}
          <div className="flex-1" aria-hidden />
          <SpaceButton
            label={SETTINGS_NAV.label}
            Icon={SETTINGS_NAV.Icon}
            active={module === SETTINGS_NAV.id}
            onClick={() => go(SETTINGS_NAV.id)}
          />
        </nav>
      </aside>

      {/*
        Cursor-style: no full-width top strip, no border-b under chrome.
        Content is flush to the top edge; narrow space switcher floats inset.
      */}
      <main className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <div
          className={cn(
            'pointer-events-none absolute left-0 top-0 z-40 md:hidden',
            'pl-1.5 pt-[max(0.25rem,env(safe-area-inset-top))]'
          )}
        >
          <div className="pointer-events-auto">
            <SpaceSwitcher module={module} onNavigate={go} />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-auto">{children}</div>
      </main>
    </div>
  )
}

interface SpaceSwitcherProps {
  module: ShellModule
  onNavigate: (module: ShellModule) => void
}

/** Compact top-left trigger + menu list (mobile only). */
function SpaceSwitcher({ module, onNavigate }: SpaceSwitcherProps): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const current = MOBILE_SPACES.find((item) => item.id === module) ?? MOBILE_SPACES[0]

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false)
    }
    const onPointer = (event: MouseEvent | TouchEvent): void => {
      const target = event.target as Node | null
      if (target && rootRef.current && !rootRef.current.contains(target)) {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mousedown', onPointer)
    window.addEventListener('touchstart', onPointer)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousedown', onPointer)
      window.removeEventListener('touchstart', onPointer)
    }
  }, [open])

  function select(next: ShellModule): void {
    setOpen(false)
    onNavigate(next)
  }

  return (
    <div ref={rootRef} className="relative min-w-0 app-no-drag">
      <button
        type="button"
        aria-label={`Space: ${current.label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        className={cn(
          'flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-2',
          'bg-background/90 text-left backdrop-blur-sm transition-colors',
          open
            ? 'bg-muted text-foreground'
            : 'text-foreground hover:bg-muted/80'
        )}
        onClick={() => setOpen((prev) => !prev)}
      >
        <current.Icon className="size-[18px] shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden />
        <span className="min-w-0 truncate text-sm font-medium">{current.label}</span>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform',
            open && 'rotate-180'
          )}
          strokeWidth={1.75}
          aria-hidden
        />
      </button>

      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label="Spaces"
          className={cn(
            'absolute left-0 top-full z-50 mt-1 min-w-[12.5rem] max-w-[min(18rem,calc(100vw-1rem))]',
            'rounded-md border border-border bg-card p-1 shadow-md'
          )}
        >
          <ul className="flex flex-col">
            {MOBILE_SPACES.map((item) => {
              const active = module === item.id
              return (
                <li key={item.id} role="none">
                  <button
                    type="button"
                    role="menuitem"
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors',
                      active
                        ? 'bg-muted text-foreground'
                        : 'text-foreground hover:bg-muted/50'
                    )}
                    onClick={() => select(item.id)}
                  >
                    <item.Icon
                      className={cn(
                        'size-[18px] shrink-0',
                        active ? 'text-foreground' : 'text-muted-foreground'
                      )}
                      strokeWidth={1.75}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{item.label}</span>
                    {active ? (
                      <Check className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden />
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      ) : null}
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
    <div className="group relative flex w-full flex-none justify-center">
      <button
        type="button"
        aria-label={label}
        aria-current={active ? 'page' : undefined}
        title={label}
        className={cn(
          'app-no-drag flex size-9 cursor-pointer flex-col items-center justify-center rounded-md transition-colors',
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
          'group-hover:opacity-100'
        )}
      >
        {label}
      </span>
    </div>
  )
}
