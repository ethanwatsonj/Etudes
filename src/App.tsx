import { useCallback, useEffect, useState } from 'react'
import { Onboarding } from '@/shell/onboarding'
import { SettingsView, Shell, type ShellModule } from '@/shell/Shell'
import { DiaryView } from '@/modules/diary/DiaryView'
import { flushDiaryIfNeeded } from '@/modules/diary/diary-flush'
import { CaloriesView } from '@/modules/calories/CaloriesView'
import { TagalogView } from '@/modules/tagalog/TagalogView'
import { MediaView } from '@/modules/media/MediaView'
import { isElectron } from '@/lib/platform'
import { BROWSER_DATA_ROOT } from '@/lib/platform/browser-api'
import { installPlatformApi } from '@/lib/platform/install'

type BootState =
  | { status: 'loading' }
  | { status: 'needs-root' }
  | { status: 'ready'; dataRoot: string; schemaVersion: number | null }

/** Web annotate: paint immediately with mock root (no Loading… gate). */
function initialBoot(): BootState {
  installPlatformApi()
  if (!isElectron()) {
    return { status: 'ready', dataRoot: BROWSER_DATA_ROOT, schemaVersion: 1 }
  }
  return { status: 'loading' }
}

export default function App(): React.JSX.Element {
  const [boot, setBoot] = useState<BootState>(initialBoot)
  const [module, setModule] = useState<ShellModule>('diary')

  const refreshBoot = useCallback(async () => {
    try {
      installPlatformApi()
      if (!window.etudes) {
        setBoot({ status: 'needs-root' })
        return
      }
      // Browser mock: keep UI ready; refresh schema/path from store.
      if (!isElectron()) {
        const ensured = await window.etudes.ensureDataRoot()
        if (ensured.ok) {
          setBoot({
            status: 'ready',
            dataRoot: ensured.dataRoot,
            schemaVersion: ensured.meta.schemaVersion
          })
        } else {
          setBoot({ status: 'ready', dataRoot: BROWSER_DATA_ROOT, schemaVersion: 1 })
        }
        return
      }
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
      if (!isElectron()) {
        setBoot({ status: 'ready', dataRoot: BROWSER_DATA_ROOT, schemaVersion: 1 })
        return
      }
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

  async function navigate(next: ShellModule): Promise<void> {
    if (module === 'diary' && next !== 'diary') {
      await flushDiaryIfNeeded()
    }
    setModule(next)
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
    <Shell module={module} onNavigate={(next) => void navigate(next)}>
      {module === 'diary' ? <DiaryView /> : null}
      {module === 'calories' ? <CaloriesView /> : null}
      {module === 'tagalog' ? <TagalogView /> : null}
      {module === 'media' ? <MediaView /> : null}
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
