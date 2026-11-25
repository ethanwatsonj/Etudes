import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { isElectron } from '@/lib/platform'

interface GeneralPageProps {
  dataRoot: string
  schemaVersion: number | null
  onChangeRoot: () => void
}

export function GeneralPage({
  dataRoot,
  schemaVersion,
  onChangeRoot
}: GeneralPageProps): React.JSX.Element {
  const electron = isElectron()

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h2 className="text-xl font-semibold tracking-tight">General</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Data root, iCloud media folder, and local schema.
        </p>
      </header>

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

      <ICloudRootSettings />
    </div>
  )
}

function ICloudRootSettings(): React.JSX.Element {
  const electron = isElectron()
  const [root, setRoot] = useState<string>('')
  const [defaultRoot, setDefaultRoot] = useState<string>('')
  const [configured, setConfigured] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const info = await window.etudes.mediaRoot()
    setRoot(info.root)
    setDefaultRoot(info.defaultRoot)
    setConfigured(info.configured)
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  async function changeRoot(): Promise<void> {
    setMessage(null)
    const picked = await window.etudes.pickICloudRoot()
    if (!picked) return
    await window.etudes.prefsSetICloudRoot(picked)
    await refresh()
    setMessage('Media browser root updated.')
  }

  async function useDefault(): Promise<void> {
    setMessage(null)
    await window.etudes.prefsSetICloudRoot(null)
    await refresh()
    setMessage('Using default iCloud Drive path.')
  }

  return (
    <div className="min-w-0 space-y-3 rounded-md border border-border bg-card p-4">
      <div>
        <p className="text-xs uppercase tracking-wide text-muted-foreground">iCloud Drive</p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Media browses this folder. Cloud-only files stay placeholders until you preview.
        </p>
      </div>
      <p className="break-all font-mono text-sm leading-relaxed md:text-xs" title={root}>
        {root || '—'}
      </p>
      {configured ? (
        <p className="text-xs text-muted-foreground">Custom root (default: {defaultRoot})</p>
      ) : (
        <p className="text-xs text-muted-foreground">Default CloudDocs path</p>
      )}
      {!electron ? (
        <p className="text-sm leading-relaxed text-muted-foreground md:text-xs">
          Browser annotate — mock tree only.
        </p>
      ) : null}
      <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap">
        <Button
          variant="outline"
          className="min-h-11 w-full sm:w-auto md:min-h-10"
          onClick={() => void changeRoot()}
          disabled={!electron}
        >
          Change folder…
        </Button>
        {electron && configured ? (
          <Button
            variant="secondary"
            className="min-h-11 w-full sm:w-auto md:min-h-10"
            onClick={() => void useDefault()}
          >
            Use default
          </Button>
        ) : null}
      </div>
      {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
    </div>
  )
}
