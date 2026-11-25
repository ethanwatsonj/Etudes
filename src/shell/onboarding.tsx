import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { SUGGESTED_DATA_ROOT } from '@/lib/paths'

interface OnboardingProps {
  onReady: (dataRoot: string) => void
}

export function Onboarding({ onReady }: OnboardingProps): React.JSX.Element {
  const [suggested, setSuggested] = useState<string>(SUGGESTED_DATA_ROOT)
  const [path, setPath] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void window.etudes.getSuggestedDataRoot().then(setSuggested)
  }, [])

  async function chooseFolder(): Promise<void> {
    setError(null)
    const picked = await window.etudes.pickDataRoot()
    if (picked) setPath(picked)
  }

  async function continueWithPath(target: string): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      await window.etudes.prefsSetDataRoot(target)
      const ensured = await window.etudes.ensureDataRoot()
      if (!ensured.ok) {
        setError(ensured.reason)
        return
      }
      onReady(ensured.dataRoot)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to set data root')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="app-drag h-10 shrink-0" />
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-6 px-8 pb-16">
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">Etudes</p>
          <h1 className="text-3xl font-semibold tracking-tight">Choose your data folder</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Diary and calorie files live here as plain Markdown and JSONL. Prefer an iCloud Drive
            folder so devices stay in sync without a custom server.
          </p>
        </div>

        <div className="space-y-3 rounded-md border border-border bg-card p-4">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Suggested</p>
          <p className="break-all font-mono text-xs text-foreground">{suggested}</p>
          <Button variant="secondary" disabled={busy} onClick={() => continueWithPath(suggested)}>
            Use suggested iCloud path
          </Button>
        </div>

        <div className="space-y-3">
          <Button variant="outline" disabled={busy} onClick={chooseFolder}>
            Choose folder…
          </Button>
          {path ? (
            <div className="space-y-3">
              <p className="break-all font-mono text-xs text-muted-foreground">{path}</p>
              <Button disabled={busy} onClick={() => continueWithPath(path)}>
                Continue
              </Button>
            </div>
          ) : null}
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>
      </div>
    </div>
  )
}
