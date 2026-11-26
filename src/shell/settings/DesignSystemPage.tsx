import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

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

/** Tailwind / shadcn / Linear-aligned scale on Geist (Google Fonts). */
const TYPE_SCALE: {
  name: string
  token: string
  className: string
  size: string
  leading: string
  weight: number
  note?: string
}[] = [
  {
    name: 'xs',
    token: '--grabbit-type-xs',
    className: 'text-xs',
    size: '0.75rem',
    leading: '1rem',
    weight: 400
  },
  {
    name: 'sm',
    token: '--grabbit-type-sm',
    className: 'text-sm',
    size: '0.875rem',
    leading: '1.25rem',
    weight: 400
  },
  {
    name: 'base',
    token: '--grabbit-type-base',
    className: 'text-base',
    size: '1rem',
    leading: '1.5rem',
    weight: 400
  },
  {
    name: 'body-md',
    token: '--grabbit-type-body-md',
    className: 'text-body-md font-body-md leading-body-md',
    size: '1rem',
    leading: '1.5rem',
    weight: 400,
    note: 'Semantic body — Accomplishments titles, default copy'
  },
  {
    name: 'lg',
    token: '--grabbit-type-lg',
    className: 'text-lg',
    size: '1.125rem',
    leading: '1.75rem',
    weight: 400
  },
  {
    name: 'xl',
    token: '--grabbit-type-xl',
    className: 'text-xl',
    size: '1.25rem',
    leading: '1.75rem',
    weight: 500
  },
  {
    name: '2xl',
    token: '--grabbit-type-2xl',
    className: 'text-2xl',
    size: '1.5rem',
    leading: '2rem',
    weight: 500
  }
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
    <div className="flex w-full min-w-0 flex-col gap-10">
      <header className="min-w-0 space-y-1">
        <h2 className="text-xl font-medium leading-xl">Design System</h2>
        <p className="text-sm text-muted-foreground">
          Geist via Google Fonts · Tailwind / shadcn type scale · Grabbit color tokens
        </p>
      </header>

      <SinkSection title="Typeface" description="Geist Sans for UI; Geist Mono for code.">
        <div className="space-y-4 rounded-lg border border-border bg-card p-5">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Geist Sans</p>
            <p className="mt-1 text-2xl font-normal leading-2xl" style={{ fontFamily: 'var(--grabbit-font-sans)' }}>
              The quick brown fox jumps over the lazy dog
            </p>
          </div>
          <div className="border-t border-border pt-4">
            <p className="text-xs font-medium text-muted-foreground">Geist Mono</p>
            <p
              className="mt-1 text-sm leading-sm text-muted-foreground"
              style={{ fontFamily: 'var(--grabbit-font-mono)' }}
            >
              0123456789 ABCDEF abcdef — font-mono
            </p>
          </div>
        </div>
      </SinkSection>

      <SinkSection
        title="Type scale"
        description="Modern rem scale with matched leading. body-md is 16 / 24 @ 400."
      >
        <div className="overflow-hidden rounded-lg border border-border">
          <div className="grid grid-cols-[5.5rem_4.5rem_3.5rem_3rem_1fr] gap-3 border-b border-border bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground">
            <span>Name</span>
            <span>Size</span>
            <span>Lead</span>
            <span>Wt</span>
            <span>Sample</span>
          </div>
          <ul className="divide-y divide-border">
            {TYPE_SCALE.map((row) => (
              <li
                key={row.name}
                className={cn(
                  'grid grid-cols-[5.5rem_4.5rem_3.5rem_3rem_1fr] items-center gap-3 px-4 py-3',
                  row.name === 'body-md' && 'bg-[#8ECCFA]/10'
                )}
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs text-foreground" title={row.token}>
                    {row.name}
                  </p>
                  {row.note ? (
                    <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{row.note}</p>
                  ) : null}
                </div>
                <span className="font-mono text-xs text-muted-foreground">{row.size}</span>
                <span className="font-mono text-xs text-muted-foreground">{row.leading}</span>
                <span className="font-mono text-xs text-muted-foreground">{row.weight}</span>
                <p className={cn('min-w-0 text-foreground', row.className)} style={{ fontWeight: row.weight }}>
                  Designing calm tools
                </p>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-muted-foreground">
          Aliases: caption→xs · label/button→sm · body/body-md→base · title→lg
        </p>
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

      <SinkSection
        title="Spacing"
        description="4pt grid via --grabbit-space-* (not Tailwind --spacing-md — that collapses max-w-md)."
      >
        <div className="flex flex-wrap items-end gap-4">
          {SPACES.map((space) => (
            <div key={space.name} className="flex flex-col items-center gap-2">
              <div
                className="rounded-sm bg-primary"
                style={{ width: `var(${space.varName})`, height: `var(${space.varName})` }}
              />
              <span className="font-mono text-xs text-muted-foreground">{space.name}</span>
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
              <span className="font-mono text-xs text-muted-foreground">{radius.name}</span>
            </div>
          ))}
        </div>
      </SinkSection>

      <SinkSection title="Buttons" description="shadcn Button variants.">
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

      <SinkSection title="Fields" description="Input and Textarea — font-normal on Geist.">
        <div className="w-full min-w-0 max-w-md space-y-3">
          <Input placeholder="Text input" className="w-full min-w-0" />
          <Input
            type="password"
            placeholder="Password"
            defaultValue="secret-demo"
            className="w-full min-w-0"
          />
          <Textarea placeholder="Multiline notes…" rows={3} className="w-full min-w-0" />
        </div>
      </SinkSection>

      <SinkSection title="Token reference" description="Type + font stacks.">
        <div className="overflow-x-auto rounded-lg border border-border bg-card p-4">
          <pre className="font-mono text-xs leading-relaxed text-foreground">
            {`--grabbit-font-sans: 'Geist', …   /* Google Fonts */
--grabbit-type-base / leading-base   /* 1rem / 1.5rem */
--grabbit-type-body-md               /* = base @ 400 */
--grabbit-space-*                    /* use CSS vars — do NOT map to --spacing-md */
max-w-md → --container-md (28rem)    /* never spacing-md (12px) */`}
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
    <section className="w-full min-w-0 space-y-3">
      <div className="min-w-0 space-y-0.5">
        <h3 className="text-sm font-medium leading-sm">{title}</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="w-full min-w-0">{children}</div>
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
