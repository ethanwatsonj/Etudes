import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

const NEUTRALS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const
const BLUES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const

const STATUS = [
  { name: 'tomato', varName: '--grabbit-tomato' },
  { name: 'tangerine', varName: '--grabbit-tangerine' },
  { name: 'gold', varName: '--grabbit-gold' },
  { name: 'sage', varName: '--grabbit-sage' },
  { name: 'peacock', varName: '--grabbit-peacock' },
  { name: 'grape', varName: '--grabbit-grape' },
  { name: 'flamingo', varName: '--grabbit-flamingo' }
] as const

const TYPE_SAMPLES: {
  name: string
  size: string
  weight: number
  lineHeight?: string | number
}[] = [
  { name: 'Caption', size: 'var(--grabbit-type-caption)', weight: 500 },
  { name: 'Label', size: 'var(--grabbit-type-label)', weight: 500 },
  { name: 'Button', size: 'var(--grabbit-type-button)', weight: 600 },
  { name: 'Body', size: 'var(--grabbit-type-body)', weight: 500 },
  {
    name: 'Body md',
    size: 'var(--grabbit-type-body-md)',
    weight: 400,
    lineHeight: 'var(--grabbit-leading-body-md)'
  },
  { name: 'Title', size: 'var(--grabbit-type-title)', weight: 600 }
]

const SPACES = [
  { name: 'xs', varName: '--grabbit-space-xs' },
  { name: 'sm', varName: '--grabbit-space-sm' },
  { name: 'md', varName: '--grabbit-space-md' },
  { name: 'lg', varName: '--grabbit-space-lg' },
  { name: 'xl', varName: '--grabbit-space-xl' },
  { name: 'xxl', varName: '--grabbit-space-xxl' }
] as const

const RADII = [
  { name: 'sm', varName: '--grabbit-radius-sm' },
  { name: 'md', varName: '--grabbit-radius-md' },
  { name: 'lg', varName: '--grabbit-radius-lg' }
] as const

const SEMANTIC = [
  { name: 'bg', varName: '--etudes-bg' },
  { name: 'surface', varName: '--etudes-surface' },
  { name: 'sidebar', varName: '--etudes-sidebar' },
  { name: 'fg', varName: '--etudes-fg' },
  { name: 'muted', varName: '--etudes-muted' },
  { name: 'muted-bg', varName: '--etudes-muted-bg' },
  { name: 'border', varName: '--etudes-border' },
  { name: 'field', varName: '--etudes-field' },
  { name: 'accent', varName: '--etudes-accent' },
  { name: 'accent-fg', varName: '--etudes-accent-fg' },
  { name: 'danger', varName: '--etudes-danger' }
] as const

export function DesignSystemPage(): React.JSX.Element {
  return (
    <div className="flex flex-col gap-8">
      <header>
        <h2 className="text-xl font-semibold tracking-tight">Design System</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Geist kitchen sink — Grabbit tokens, colors, type, controls.
        </p>
      </header>

      <SinkSection
        title="Typeface"
        description="Geist Sans for UI; Geist Mono for code. No other stacks."
      >
        <div className="space-y-3">
          <p className="text-2xl font-semibold tracking-tight" style={{ fontFamily: 'var(--grabbit-font-sans)' }}>
            Geist Sans — The quick brown fox jumps over the lazy dog
          </p>
          <p
            className="text-base font-medium tracking-tight text-muted-foreground"
            style={{ fontFamily: 'var(--grabbit-font-mono)' }}
          >
            Geist Mono — 0123456789 ABCDEF abcdef --font-mono
          </p>
        </div>
      </SinkSection>

      <SinkSection title="Type scale" description="--grabbit-type-* sizes on Geist.">
        <ul className="space-y-3">
          {TYPE_SAMPLES.map((sample) => (
            <li key={sample.name} className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-4">
              <span className="w-20 shrink-0 font-mono text-xs text-muted-foreground">{sample.name}</span>
              <span
                style={{
                  fontFamily: 'var(--grabbit-font-sans)',
                  fontSize: sample.size,
                  fontWeight: sample.weight,
                  lineHeight: sample.lineHeight ?? 1.35
                }}
              >
                Designing calm tools for everyday work
              </span>
            </li>
          ))}
        </ul>
      </SinkSection>

      <SinkSection title="Neutral" description="Palette.neutral[0…9]">
        <SwatchRow
          items={NEUTRALS.map((step) => ({
            label: String(step),
            style: { background: `var(--grabbit-neutral-${step})` }
          }))}
        />
      </SinkSection>

      <SinkSection title="Blue (primary)" description="Palette.blue — step 2 is brand sky.">
        <SwatchRow
          items={BLUES.map((step) => ({
            label: String(step),
            style: { background: `var(--grabbit-blue-${step})` }
          }))}
        />
      </SinkSection>

      <SinkSection title="Status accents" description="Palette status swatches.">
        <SwatchRow
          items={STATUS.map((swatch) => ({
            label: swatch.name,
            style: { background: `var(${swatch.varName})` }
          }))}
        />
      </SinkSection>

      <SinkSection title="Semantic" description="--etudes-* mapped into shadcn bridge.">
        <SwatchRow
          items={SEMANTIC.map((swatch) => ({
            label: swatch.name,
            style: { background: `var(${swatch.varName})` }
          }))}
        />
      </SinkSection>

      <SinkSection title="Spacing" description="4pt grid — --grabbit-space-*">
        <div className="flex flex-wrap items-end gap-4">
          {SPACES.map((space) => (
            <div key={space.name} className="flex flex-col items-center gap-2">
              <div
                className="rounded-sm bg-primary"
                style={{ width: `var(${space.varName})`, height: `var(${space.varName})` }}
              />
              <span className="font-mono text-[11px] text-muted-foreground">{space.name}</span>
            </div>
          ))}
        </div>
      </SinkSection>

      <SinkSection title="Radius" description="--grabbit-radius-sm / md / lg">
        <div className="flex flex-wrap gap-4">
          {RADII.map((radius) => (
            <div key={radius.name} className="flex flex-col items-center gap-2">
              <div
                className="size-14 border border-border bg-card"
                style={{ borderRadius: `var(${radius.varName})` }}
              />
              <span className="font-mono text-[11px] text-muted-foreground">{radius.name}</span>
            </div>
          ))}
        </div>
      </SinkSection>

      <SinkSection title="Buttons" description="shadcn Button variants · Geist 15px semibold.">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Button>Default</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button disabled>Disabled</Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm">Small</Button>
            <Button size="default">Default</Button>
            <Button size="lg">Large</Button>
          </div>
        </div>
      </SinkSection>

      <SinkSection title="Fields" description="Input and Textarea on Geist Mono placeholders.">
        <div className="max-w-md space-y-3">
          <Input placeholder="Text input" />
          <Input type="password" placeholder="Password" defaultValue="secret-demo" />
          <Textarea placeholder="Multiline notes…" rows={3} />
        </div>
      </SinkSection>

      <SinkSection title="Token reference" description="Raw CSS custom properties (Geist stacks).">
        <div className="overflow-x-auto rounded-md border border-border bg-card p-3">
          <pre
            className="text-xs leading-relaxed text-foreground"
            style={{ fontFamily: 'var(--grabbit-font-mono)' }}
          >
            {`--grabbit-font-sans: 'Geist', sans-serif;
--grabbit-font-mono: 'Geist Mono', monospace;
--grabbit-type-body-md / leading-body-md /* 16px / 400 / 1.5 */
--etudes-accent: var(--grabbit-blue-2); /* #8ECCFA */
--etudes-font-display: var(--grabbit-font-sans);`}
          </pre>
        </div>
      </SinkSection>
    </div>
  )
}

function SinkSection({
  title,
  description,
  children
}: {
  title: string
  description: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
        <p className="mt-0.5 text-sm text-muted-foreground md:text-xs">{description}</p>
      </div>
      {children}
    </section>
  )
}

function SwatchRow({
  items
}: {
  items: { label: string; style: React.CSSProperties }[]
}): React.JSX.Element {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <div key={item.label} className="flex w-[4.5rem] flex-col gap-1.5">
          <div
            className="aspect-square w-full rounded-md border border-border shadow-[inset_0_0_0_1px_rgba(0,0,0,0.04)]"
            style={item.style}
            title={item.label}
          />
          <span className="truncate font-mono text-[10px] text-muted-foreground">{item.label}</span>
        </div>
      ))}
    </div>
  )
}
