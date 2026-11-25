import { useCallback, useEffect, useState } from 'react'
import { Onboarding } from '@/shell/onboarding'
import { SettingsView, Shell, type ShellModule } from '@/shell/Shell'
import { DiaryView } from '@/modules/diary/DiaryView'
import { CaloriesView } from '@/modules/calories/CaloriesView'
import { installPlatformApi } from '@/lib/platform/install'
import { TagalogView } from '@/modules/tagalog/TagalogView'

type BootState =
  | { status: 'loading' }
  | { status: 'needs-root' }
  | { status: 'ready'; dataRoot: string; schemaVersion: number | null }

export default function App(): React.JSX.Element {
  const [boot, setBoot] = useState<BootState>({ status: 'loading' })
  const [module, setModule] = useState<ShellModule>('diary')

  const refreshBoot = useCallback(async () => {
    try {
      // Idempotent: covers Cursor browser tabs where preload never runs.
      installPlatformApi()
      const prefs = await window.etudes.prefsGet()
      if (!prefs.dataRoot) {
        setBoot({ status: 'needs-root' })
        return
      }
      const ensured = await window.etudes.ensureDataRoot()
      if (!ensured.ok) {
        setBoot({ status: 'needs-root' })
        return
      }
      setBoot({
        status: 'ready',
        dataRoot: ensured.dataRoot,
        schemaVersion: ensured.meta.schemaVersion
      })
    } catch (err) {
      console.error('[etudes] boot failed', err)
      setBoot({ status: 'needs-root' })
    }
  }, [])

  useEffect(() => {
    void refreshBoot()
  }, [refreshBoot])

  async function changeRoot(): Promise<void> {
    const picked = await window.etudes.pickDataRoot()
    if (!picked) return
    await window.etudes.prefsSetDataRoot(picked)
    await refreshBoot()
  }

  if (boot.status === 'loading') {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    )
  }

  if (boot.status === 'needs-root') {
    return (
      <Onboarding
        onReady={(dataRoot) =>
          setBoot({ status: 'ready', dataRoot, schemaVersion: 1 })
        }
      />
    )
  }

  return (
    <Shell module={module} onNavigate={setModule} dataRoot={boot.dataRoot}>
      {module === 'diary' ? <DiaryView /> : null}
      {module === 'calories' ? <CaloriesView /> : null}
      {module === 'tagalog' ? <TagalogView /> : null}
      {module === 'settings' ? (
        <SettingsView
          dataRoot={boot.dataRoot}
          schemaVersion={boot.schemaVersion}
          onChangeRoot={() => void changeRoot()}
        />
      ) : null}
    </Shell>
  )
}
