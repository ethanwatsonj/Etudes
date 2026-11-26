import {
  caloriesRelativePath,
  diaryRelativePath,
  diarySessionRelativePath,
  mediaDir,
  tagalogResourcesDir
} from '@/lib/paths'
import { BROWSER_MOCK_FLAG } from '@/lib/platform'
import { todayISODate } from '@/lib/utils'
import type { DataChangeKind, EtudesApi, EtudesMeta, EtudesPrefs } from '@/lib/ipc'
import type { DiaryEntry, DiaryListItem, DiaryUpsertInput } from '@/types/diary'
import type {
  DiarySessionCompleteInput,
  DiarySessionDetail,
  DiarySessionStep,
  DiarySessionTemplate
} from '@/types/diary-sessions'
import type {
  CalorieDayLog,
  CalorieDayTotal,
  CalorieEntry,
  CalorieGoals,
  CalorieGoalsInput,
  CalorieQuickAdd,
  CalorieUpdateInput,
  SavedFood,
  WeightEntry
} from '@/types/calories'
import type {
  TagalogProfile,
  TagalogProgressEvent,
  TagalogReading,
  TagalogResource,
  TagalogResourceInput,
  TagalogVocabCard
} from '@/types/tagalog'
import type {
  MediaBrowseInput,
  MediaBrowseResult,
  MediaEntry,
  MediaFilter,
  MediaItem,
  MediaOrganizeSuggestion,
  MediaRootInfo
} from '@/types/media'
import { heuristicMediaOrganizeEntry } from '@/lib/media-organize'
import {
  CONNECTION_PROVIDERS,
  type ConnectionActionResult,
  type ConnectionProviderId,
  type ConnectionStatus
} from '@/types/connections'
import { SECRET_SLOTS, type SecretSlotId, type SecretStatus } from '@/types/secrets'

const STORAGE_KEY = 'etudes.web.v1'
const SECRETS_STORAGE_KEY = 'etudes.web.secrets.v1'
const CONNECTIONS_STORAGE_KEY = 'etudes.web.connections.v1'
export const BROWSER_DATA_ROOT = 'browser://etudes-data'

interface BrowserSecretEntry {
  /** Browser mock only — plaintext in localStorage; Electron uses safeStorage */
  value: string
  updatedAt: string
}

type BrowserSecretsStore = Partial<Record<SecretSlotId, BrowserSecretEntry>>

interface BrowserConnectionRecord {
  connected: boolean
  stub: boolean
  accountLabel: string | null
  connectedAt: string | null
}

type BrowserConnectionsStore = Partial<Record<ConnectionProviderId, BrowserConnectionRecord>>

interface BrowserCalorieExtras {
  goals: CalorieGoals
  foods: SavedFood[]
  weights: WeightEntry[]
}

interface BrowserStore {
  prefs: EtudesPrefs
  meta: EtudesMeta | null
  diary: Record<string, DiaryEntry>
  calories: Record<string, CalorieDayLog>
  calorieExtras: BrowserCalorieExtras
  sessions: Record<string, DiarySessionDetail>
  tagalog: {
    profile: TagalogProfile
    resources: Record<string, TagalogResource>
    cards: TagalogVocabCard[]
    reading: Record<string, TagalogReading>
    progress: TagalogProgressEvent[]
  }
  media: MediaItem[]
  /** Mock iCloud Drive tree for Media browser. */
  icloud: MediaEntry[]
}

function nowIso(): string {
  return new Date().toISOString()
}

function emptyMeta(): EtudesMeta {
  return {
    schemaVersion: 1,
    app: 'etudes',
    createdAt: nowIso(),
    lastOpenedAt: nowIso()
  }
}

function defaultProfile(): TagalogProfile {
  return {
    schemaVersion: 1,
    language: 'tl',
    displayName: 'Tagalog',
    level: {
      cefr: 'A1',
      selfLabel: 'beginner'
    },
    goals: ['Say grocery phrases out loud', 'Hear and repeat everyday asks'],
    focus: ['listening', 'speaking'],
    prefs: {
      dailyMinutesTarget: 15,
      romanization: true,
      voiceWhenAvailable: true
    },
    updatedAt: nowIso()
  }
}

function emptyTagalog(): BrowserStore['tagalog'] {
  return {
    profile: defaultProfile(),
    resources: {},
    cards: [],
    reading: {},
    progress: []
  }
}

const YOGA_STEPS: DiarySessionStep[] = [
  {
    title: 'Arrive',
    body: 'Sit or stand. Three breaths. Soften the jaw.'
  },
  {
    title: 'Cat–cow',
    body: 'Slow rounds; match breath to movement. ~2 min.'
  },
  {
    title: 'Down dog → walk to forward fold',
    body: 'Pedal the feet. Hang heavy. ~2 min.'
  },
  {
    title: 'Close',
    body: 'One pose of your choice. Thank yourself. Done.'
  }
]

/** Tiny SVG placeholders so the browse UI has something to preview in annotate. */
function svgDataUrl(label: string, fill: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240"><rect width="320" height="240" fill="${fill}"/><text x="160" y="125" text-anchor="middle" fill="#1a1a1a" font-family="system-ui,sans-serif" font-size="18">${label}</text></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

const BROWSER_ICLOUD_ROOT = 'browser://iCloud Drive'

function seedMedia(): MediaItem[] {
  const now = nowIso()
  return [
    {
      path: 'media/images/annotate-sky.svg',
      name: 'annotate-sky.svg',
      kind: 'image',
      size: 420,
      mtime: now,
      url: svgDataUrl('Sky', '#8ECCFA')
    },
    {
      path: 'media/images/annotate-stone.svg',
      name: 'annotate-stone.svg',
      kind: 'image',
      size: 380,
      mtime: now,
      url: svgDataUrl('Stone', '#D4D0C8')
    },
    // Intentionally messy — wrong folder + noisy name — so Suggest organize is demoable on web.
    {
      path: 'media/music/IMG_9082 messy shot.PNG',
      name: 'IMG_9082 messy shot.PNG',
      kind: 'image',
      size: 510,
      mtime: now,
      url: svgDataUrl('Messy', '#C8D9E8')
    },
    {
      path: 'media/music/annotate-tone.mp3',
      name: 'annotate-tone.mp3',
      kind: 'audio',
      size: 12000,
      mtime: now,
      url: ''
    },
    {
      path: 'media/videos/annotate-clip.mp4',
      name: 'annotate-clip.mp4',
      kind: 'video',
      size: 48000,
      mtime: now,
      url: ''
    }
  ]
}

/** Mock iCloud tree for Vercel / browser annotate — includes cloud-only placeholders. */
function seedICloudEntries(): MediaEntry[] {
  const now = nowIso()
  return [
    {
      path: '0_Inbox',
      name: '0_Inbox',
      kind: 'folder',
      size: 0,
      mtime: now,
      cloud: 'local'
    },
    {
      path: 'Photos',
      name: 'Photos',
      kind: 'folder',
      size: 0,
      mtime: now,
      cloud: 'local'
    },
    {
      path: 'Music',
      name: 'Music',
      kind: 'folder',
      size: 0,
      mtime: now,
      cloud: 'cloud'
    },
    {
      path: 'hero-local.png',
      name: 'hero-local.png',
      kind: 'image',
      size: 420,
      mtime: now,
      cloud: 'local',
      url: svgDataUrl('Local', '#8ECCFA')
    },
    {
      path: 'archive-cloud.jpg',
      name: 'archive-cloud.jpg',
      kind: 'image',
      size: 890_000,
      mtime: now,
      cloud: 'cloud'
    },
    {
      path: '0_Inbox/snap.png',
      name: 'snap.png',
      kind: 'image',
      size: 380,
      mtime: now,
      cloud: 'local',
      url: svgDataUrl('Snap', '#D4D0C8')
    },
    {
      // Noisy camera dump in inbox — Suggest rename/organize demo.
      path: '0_Inbox/IMG_9082 messy shot.PNG',
      name: 'IMG_9082 messy shot.PNG',
      kind: 'image',
      size: 640,
      mtime: now,
      cloud: 'local',
      url: svgDataUrl('Messy', '#E8C8C8')
    },
    {
      path: '0_Inbox/voice-memo.m4a',
      name: 'voice-memo.m4a',
      kind: 'audio',
      size: 12_000,
      mtime: now,
      cloud: 'cloud'
    },
    {
      path: '0_Inbox/clip.mp4',
      name: 'clip.mp4',
      kind: 'video',
      size: 48_000,
      mtime: now,
      cloud: 'local',
      url: ''
    },
    {
      path: 'Photos/trip',
      name: 'trip',
      kind: 'folder',
      size: 0,
      mtime: now,
      cloud: 'local'
    },
    {
      path: 'Photos/trip/beach.png',
      name: 'beach.png',
      kind: 'image',
      size: 510,
      mtime: now,
      cloud: 'cloud'
    },
    {
      path: 'Music/demo-tone.mp3',
      name: 'demo-tone.mp3',
      kind: 'audio',
      size: 18_000,
      mtime: now,
      cloud: 'cloud'
    }
  ]
}

function parentDir(path: string): string {
  const idx = path.lastIndexOf('/')
  return idx < 0 ? '' : path.slice(0, idx)
}

function browseMockICloud(
  tree: MediaEntry[],
  rootLabel: string,
  input: MediaBrowseInput = {}
): MediaBrowseResult {
  const filter = input.filter ?? 'all'
  const query = (input.query ?? '').trim().toLowerCase()
  const relativePath = (input.path ?? '').replace(/^\/+|\/+$/g, '')

  const breadcrumbs: { name: string; path: string }[] = [{ name: 'iCloud Drive', path: '' }]
  if (relativePath) {
    const parts = relativePath.split('/')
    let acc = ''
    for (const part of parts) {
      acc = acc ? `${acc}/${part}` : part
      breadcrumbs.push({ name: part, path: acc })
    }
  }

  // Typed filters: flat list under the scoped folder (and nested), no folders.
  if (filter !== 'all') {
    const flat = tree
      .filter((entry) => entry.kind === filter)
      .filter((entry) => {
        if (!relativePath) return true
        return entry.path === relativePath || entry.path.startsWith(`${relativePath}/`)
      })
      .filter((entry) => !query || entry.name.toLowerCase().includes(query))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
    return {
      root: rootLabel,
      relativePath,
      breadcrumbs,
      entries: flat.map((e) => ({ ...e }))
    }
  }

  const entries = tree
    .filter((entry) => parentDir(entry.path) === relativePath)
    .filter((entry) => {
      if (entry.kind === 'folder') {
        return !query || entry.name.toLowerCase().includes(query)
      }
      return !query || entry.name.toLowerCase().includes(query)
    })
    .sort((a, b) => {
      if (a.kind === 'folder' && b.kind !== 'folder') return -1
      if (a.kind !== 'folder' && b.kind === 'folder') return 1
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
    })

  return {
    root: rootLabel,
    relativePath,
    breadcrumbs,
    entries: entries.map((e) => ({ ...e }))
  }
}

function seedSessions(): Record<string, DiarySessionDetail> {
  const cleanup: DiarySessionDetail = {
    schemaVersion: 1,
    id: 'cleanup',
    title: 'Cleanup',
    emoji: null,
    kind: 'timer',
    modes: [{ id: 'default', kind: 'timer', label: 'Timed tidy' }],
    durationMinutes: { default: 15, min: 10, max: 20, step: 5 },
    completion: {
      accomplishmentText: 'Cleanup ({minutes} min)',
      tags: ['home']
    },
    enabled: true,
    updatedAt: '2026-11-25T09:00:00-05:00',
    path: diarySessionRelativePath('cleanup'),
    stepsByMode: {}
  }

  const yoga: DiarySessionDetail = {
    schemaVersion: 1,
    id: 'yoga',
    title: 'Yoga',
    emoji: null,
    kind: 'guided',
    modes: [
      {
        id: 'guided',
        kind: 'guided',
        label: 'Guided in-app',
        stepsFile: 'yoga.steps.md'
      },
      {
        id: 'adrienne',
        kind: 'video',
        label: 'Yoga with Adrienne',
        url: 'https://www.youtube.com/watch?v=v7AYKMP6rOE'
      }
    ],
    durationMinutes: null,
    completion: {
      accomplishmentText: 'Yoga — {modeLabel}',
      tags: ['movement']
    },
    enabled: true,
    updatedAt: '2026-11-25T09:00:00-05:00',
    path: diarySessionRelativePath('yoga'),
    stepsByMode: { guided: YOGA_STEPS }
  }

  return { yoga, cleanup }
}

function seedStore(): BrowserStore {
  const today = todayISODate()
  const createdAt = nowIso()
  const sample: DiaryEntry = {
    path: diaryRelativePath(today),
    date: today,
    body: 'Browser annotate shell — edits stay in memory / localStorage until you clear site data.',
    frontmatter: {
      id: `d_${today}`,
      date: today,
      title: 'Today (web preview)',
      tags: ['annotate'],
      mood: null,
      accomplishments: [
        { id: 'a_sample', text: 'Sketch UI in the browser annotate shell' }
      ],
      createdAt,
      updatedAt: createdAt
    }
  }

  const sampleResource: TagalogResource = {
    path: `${tagalogResourcesDir()}/res_sample_open_lessons.md`,
    filename: 'res_sample_open_lessons.md',
    frontmatter: {
      id: 'res_sample_open_lessons',
      title: 'Sample open lesson index',
      url: 'https://example.org/tagalog/',
      license: 'unknown',
      kind: 'course',
      level: 'A1',
      tags: ['beginner', 'annotate'],
      addedAt: today,
      lastCheckedAt: null
    },
    body: 'Browser mock resource — replace with real free materials under the data root.\n'
  }

  return {
    prefs: { dataRoot: BROWSER_DATA_ROOT, icloudRoot: null },
    meta: emptyMeta(),
    diary: { [today]: sample },
    calories: {},
    calorieExtras: defaultCalorieExtras(),
    sessions: seedSessions(),
    tagalog: {
      ...emptyTagalog(),
      resources: { [sampleResource.frontmatter.id]: sampleResource }
    },
    media: seedMedia(),
    icloud: seedICloudEntries()
  }
}

function loadStore(): BrowserStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return seedStore()
    const parsed = JSON.parse(raw) as BrowserStore
    if (!parsed?.prefs || !parsed.diary || !parsed.calories) return seedStore()
    if (!parsed.tagalog) {
      parsed.tagalog = emptyTagalog()
    }
    if (!parsed.sessions || Object.keys(parsed.sessions).length === 0) {
      parsed.sessions = seedSessions()
    }
    if (!parsed.media || parsed.media.length === 0) {
      parsed.media = seedMedia()
    } else {
      // Ensure organize demo file exists for try notes (wrong folder + noisy name).
      const demoPath = 'media/music/IMG_9082 messy shot.PNG'
      if (!parsed.media.some((m) => m.path === demoPath)) {
        const demo = seedMedia().find((m) => m.path === demoPath)
        if (demo) parsed.media.push(demo)
      }
    }
    if (!parsed.icloud || parsed.icloud.length === 0) {
      parsed.icloud = seedICloudEntries()
    }
    if (parsed.prefs && parsed.prefs.icloudRoot === undefined) {
      parsed.prefs = { ...parsed.prefs, icloudRoot: null }
    }
    if (!parsed.calorieExtras) {
      parsed.calorieExtras = defaultCalorieExtras()
    }
    return parsed
  } catch {
    return seedStore()
  }
}

function saveStore(store: BrowserStore): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
}

function loadSecrets(): BrowserSecretsStore {
  try {
    const raw = localStorage.getItem(SECRETS_STORAGE_KEY)
    if (!raw) return {}
    return JSON.parse(raw) as BrowserSecretsStore
  } catch {
    return {}
  }
}

function saveSecrets(secrets: BrowserSecretsStore): void {
  localStorage.setItem(SECRETS_STORAGE_KEY, JSON.stringify(secrets))
}

function loadConnections(): BrowserConnectionsStore {
  try {
    const raw = localStorage.getItem(CONNECTIONS_STORAGE_KEY)
    if (!raw) return {}
    return JSON.parse(raw) as BrowserConnectionsStore
  } catch {
    return {}
  }
}

function saveConnections(connections: BrowserConnectionsStore): void {
  localStorage.setItem(CONNECTIONS_STORAGE_KEY, JSON.stringify(connections))
}

function isBrowserGoogleOauthConfigured(): boolean {
  const id = import.meta.env.VITE_ETUDES_GOOGLE_CLIENT_ID
  return typeof id === 'string' && id.trim().length > 0
}

function browserOauthConfigured(id: ConnectionProviderId): boolean {
  if (id === 'google') return isBrowserGoogleOauthConfigured()
  return false
}

function browserConnectionDetail(
  id: ConnectionProviderId,
  record: BrowserConnectionRecord | undefined
): string {
  const oauth = browserOauthConfigured(id)
  if (record?.connected) {
    if (!oauth) {
      return 'Local stub — not a real Google account. Set VITE_ETUDES_GOOGLE_CLIENT_ID to enable OAuth.'
    }
    return 'Local stub session — full Google OAuth flow not wired yet.'
  }
  if (!oauth) {
    return 'OAuth client not configured — Connect uses a local stub until VITE_ETUDES_GOOGLE_CLIENT_ID is set.'
  }
  return 'Ready for Google sign-in once the OAuth flow is wired.'
}

function toBrowserConnectionStatus(
  id: ConnectionProviderId,
  record: BrowserConnectionRecord | undefined
): ConnectionStatus {
  const connected = Boolean(record?.connected)
  return {
    id,
    connected,
    oauthConfigured: browserOauthConfigured(id),
    accountLabel: connected ? (record?.accountLabel ?? 'Google (stub)') : null,
    connectedAt: connected ? (record?.connectedAt ?? null) : null,
    detail: browserConnectionDetail(id, record)
  }
}

function emptyCalorieDay(date: string): CalorieDayLog {
  return {
    date,
    path: caloriesRelativePath(date),
    entries: [],
    totalKcal: 0
  }
}

function computeDailyGoal(maintenance: number, weeklyLossRate: number): number {
  return Math.max(maintenance - Math.round(weeklyLossRate * 500), 1000)
}

function defaultCalorieExtras(): BrowserCalorieExtras {
  const maintenance = 2400
  const weeklyLossRate = 1
  return {
    goals: {
      schemaVersion: 1,
      maintenanceCalories: maintenance,
      weeklyLossRate,
      dailyGoal: computeDailyGoal(maintenance, weeklyLossRate),
      currentWeight: 0,
      goalWeight: 0,
      updatedAt: nowIso()
    },
    foods: [],
    weights: []
  }
}

function ensureCalorieExtras(store: BrowserStore): BrowserCalorieExtras {
  if (!store.calorieExtras) {
    store.calorieExtras = defaultCalorieExtras()
  }
  return store.calorieExtras
}

function eachDateInclusive(start: string, end: string): string[] {
  const startMs = Date.parse(`${start}T00:00:00`)
  const endMs = Date.parse(`${end}T00:00:00`)
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs > endMs) return []
  const out: string[] = []
  const cursor = new Date(startMs)
  const last = new Date(endMs)
  while (cursor <= last) {
    const y = cursor.getFullYear()
    const m = String(cursor.getMonth() + 1).padStart(2, '0')
    const d = String(cursor.getDate()).padStart(2, '0')
    out.push(`${y}-${m}-${d}`)
    cursor.setDate(cursor.getDate() + 1)
  }
  return out
}

function toListItem(entry: DiaryEntry): DiaryListItem {
  return {
    date: entry.date,
    title: entry.frontmatter.title,
    path: entry.path,
    tags: entry.frontmatter.tags,
    accomplishmentCount: entry.frontmatter.accomplishments.filter(
      (item) => item.done !== false
    ).length
  }
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 48) || 'resource'
  )
}

/**
 * In-memory / localStorage EtudesApi for `npm run dev:web`.
 * Enough for diary + shell + tagalog annotate; not a real filesystem.
 */
export function createBrowserEtudesApi(): EtudesApi {
  let store = loadStore()
  const listeners = new Set<(payload: { kind: DataChangeKind }) => void>()

  function persist(): void {
    saveStore(store)
  }

  function emit(kind: DataChangeKind): void {
    listeners.forEach((cb) => cb({ kind }))
  }

  function touchMeta(): EtudesMeta {
    const base = store.meta ?? emptyMeta()
    store.meta = { ...base, lastOpenedAt: nowIso() }
    return store.meta
  }

  // Always start ready for annotate — never leave prefs without a data root.
  if (!store.prefs.dataRoot) {
    store.prefs = { dataRoot: BROWSER_DATA_ROOT, icloudRoot: store.prefs.icloudRoot ?? null }
    touchMeta()
    persist()
  }
  if (!store.icloud) store.icloud = seedICloudEntries()

  const api: EtudesApi & { [BROWSER_MOCK_FLAG]: true } = {
    [BROWSER_MOCK_FLAG]: true,

    prefsGet: async () => ({ ...store.prefs }),

    prefsSetDataRoot: async (path: string) => {
      store.prefs = { ...store.prefs, dataRoot: path }
      touchMeta()
      persist()
      emit('meta')
      return { ...store.prefs }
    },

    prefsSetICloudRoot: async (path: string | null) => {
      store.prefs = { ...store.prefs, icloudRoot: path }
      persist()
      emit('media')
      return { ...store.prefs }
    },

    pickDataRoot: async () => BROWSER_DATA_ROOT,

    pickICloudRoot: async () => BROWSER_ICLOUD_ROOT,

    getSuggestedDataRoot: async () => BROWSER_DATA_ROOT,

    ensureDataRoot: async () => {
      if (!store.prefs.dataRoot) {
        store.prefs = { ...store.prefs, dataRoot: BROWSER_DATA_ROOT }
      }
      if (!store.tagalog) store.tagalog = emptyTagalog()
      const meta = touchMeta()
      persist()
      return { ok: true as const, dataRoot: store.prefs.dataRoot!, meta }
    },

    openDataRoot: async () => {
      console.info('[etudes:web] openDataRoot is a no-op in the browser annotate shell')
      return false
    },

    getMeta: async () => store.meta,

    diaryList: async () =>
      Object.values(store.diary)
        .map(toListItem)
        .sort((a, b) => b.date.localeCompare(a.date)),

    diaryGet: async (date: string) => store.diary[date] ?? null,

    diaryUpsert: async (input: DiaryUpsertInput) => {
      const existing = store.diary[input.date]
      const createdAt = existing?.frontmatter.createdAt ?? nowIso()
      const updatedAt = nowIso()
      // Match Electron: omitting accomplishments keeps existing items.
      const accomplishments =
        input.accomplishments !== undefined
          ? input.accomplishments
          : (existing?.frontmatter.accomplishments ?? [])
      const entry: DiaryEntry = {
        path: diaryRelativePath(input.date),
        date: input.date,
        body: input.body,
        frontmatter: {
          id: existing?.frontmatter.id ?? `d_${input.date}`,
          date: input.date,
          title: input.title.trim(),
          tags: input.tags ?? existing?.frontmatter.tags ?? [],
          mood: existing?.frontmatter.mood ?? null,
          accomplishments,
          createdAt,
          updatedAt
        }
      }
      store.diary[input.date] = entry
      persist()
      emit('diary')
      return entry
    },

    sessionsList: async () => {
      if (!store.sessions) store.sessions = seedSessions()
      const order = ['yoga', 'cleanup']
      return Object.values(store.sessions)
        .filter((item) => item.enabled)
        .sort((a, b) => {
          const ai = order.indexOf(a.id)
          const bi = order.indexOf(b.id)
          const ar = ai === -1 ? Number.MAX_SAFE_INTEGER : ai
          const br = bi === -1 ? Number.MAX_SAFE_INTEGER : bi
          if (ar !== br) return ar - br
          return a.title.localeCompare(b.title)
        })
        .map((item): DiarySessionTemplate => {
          const { stepsByMode: _steps, ...template } = item
          return template
        })
    },

    sessionsGet: async (id: string) => {
      if (!store.sessions) store.sessions = seedSessions()
      return store.sessions[id] ?? null
    },

    sessionsComplete: async (input: DiarySessionCompleteInput) => {
      if (!store.sessions) store.sessions = seedSessions()
      const detail = store.sessions[input.sessionId]
      if (!detail) throw new Error(`Unknown session: ${input.sessionId}`)
      const mode =
        detail.modes.find((item) => item.id === input.modeId) ?? detail.modes[0]
      if (!mode) throw new Error(`Session ${input.sessionId} has no modes`)

      const modeLabel = input.modeLabel?.trim() || mode.label
      let text = detail.completion.accomplishmentText
        .split('{title}')
        .join(detail.title)
        .split('{modeLabel}')
        .join(modeLabel)
        .split('{minutes}')
        .join(input.minutes != null ? String(input.minutes) : '')
        .trim()
      if (input.partial) text = text ? `${text} (partial)` : `${detail.title} (partial)`
      if (!text) text = detail.title

      const existing = store.diary[input.date]
      const accomplishments = [...(existing?.frontmatter.accomplishments ?? [])]
      accomplishments.push({
        id: `a_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        text,
        done: true,
        source: 'session',
        sessionId: detail.id,
        modeId: mode.id,
        completedAt: nowIso()
      })
      const tags = Array.from(
        new Set([...(existing?.frontmatter.tags ?? []), ...(detail.completion.tags ?? [])])
      )
      const entry: DiaryEntry = {
        path: diaryRelativePath(input.date),
        date: input.date,
        body: existing?.body ?? '',
        frontmatter: {
          id: existing?.frontmatter.id ?? `d_${input.date}`,
          date: input.date,
          title: existing?.frontmatter.title ?? '',
          tags,
          mood: existing?.frontmatter.mood ?? null,
          accomplishments,
          createdAt: existing?.frontmatter.createdAt ?? nowIso(),
          updatedAt: nowIso()
        }
      }
      store.diary[input.date] = entry
      persist()
      emit('diary')
      return entry
    },

    openExternal: async (url: string) => {
      if (!/^https?:\/\//i.test(url.trim())) return false
      window.open(url.trim(), '_blank', 'noopener,noreferrer')
      return true
    },

    caloriesGetDay: async (date: string) => store.calories[date] ?? emptyCalorieDay(date),

    caloriesAdd: async (date: string, entry: CalorieQuickAdd) => {
      const day = store.calories[date] ?? emptyCalorieDay(date)
      const next: CalorieEntry = {
        id: `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        at: entry.at ?? nowIso(),
        name: entry.name,
        kcal: entry.kcal,
        meal: entry.meal ?? null,
        note: entry.note ?? null
      }
      const entries = [...day.entries, next]
      const updated: CalorieDayLog = {
        ...day,
        entries,
        totalKcal: entries.reduce((sum: number, item: CalorieEntry) => sum + item.kcal, 0)
      }
      store.calories[date] = updated
      persist()
      emit('calories')
      return updated
    },

    caloriesUpdate: async (date: string, id: string, input: CalorieUpdateInput) => {
      const day = store.calories[date] ?? emptyCalorieDay(date)
      const entries = day.entries.map((item) => {
        if (item.id !== id) return item
        return {
          ...item,
          name: input.name !== undefined ? input.name : item.name,
          kcal: input.kcal !== undefined ? input.kcal : item.kcal,
          meal: input.meal !== undefined ? input.meal : item.meal,
          note: input.note !== undefined ? input.note : item.note,
          at: input.at !== undefined ? input.at : item.at
        }
      })
      const updated: CalorieDayLog = {
        ...day,
        entries,
        totalKcal: entries.reduce((sum, item) => sum + item.kcal, 0)
      }
      store.calories[date] = updated
      persist()
      emit('calories')
      return updated
    },

    caloriesDelete: async (date: string, id: string) => {
      const day = store.calories[date] ?? emptyCalorieDay(date)
      const entries = day.entries.filter((item: CalorieEntry) => item.id !== id)
      const updated: CalorieDayLog = {
        ...day,
        entries,
        totalKcal: entries.reduce((sum: number, item: CalorieEntry) => sum + item.kcal, 0)
      }
      store.calories[date] = updated
      persist()
      emit('calories')
      return updated
    },

    caloriesListDayTotals: async (start: string, end: string) => {
      return eachDateInclusive(start, end).map((date): CalorieDayTotal => {
        const day = store.calories[date] ?? emptyCalorieDay(date)
        return { date, totalKcal: day.totalKcal, entryCount: day.entries.length }
      })
    },

    caloriesGetGoals: async () => {
      const extras = ensureCalorieExtras(store)
      return { ...extras.goals }
    },

    caloriesSaveGoals: async (input: CalorieGoalsInput) => {
      const extras = ensureCalorieExtras(store)
      const maintenance =
        input.maintenanceCalories !== undefined && input.maintenanceCalories > 0
          ? Math.round(input.maintenanceCalories)
          : extras.goals.maintenanceCalories
      const weeklyLossRate =
        input.weeklyLossRate !== undefined ? input.weeklyLossRate : extras.goals.weeklyLossRate
      const dailyGoal =
        input.dailyGoal !== undefined && input.dailyGoal > 0
          ? Math.round(input.dailyGoal)
          : computeDailyGoal(maintenance, weeklyLossRate)
      extras.goals = {
        schemaVersion: 1,
        maintenanceCalories: maintenance,
        weeklyLossRate,
        dailyGoal,
        currentWeight:
          input.currentWeight !== undefined && input.currentWeight > 0
            ? input.currentWeight
            : extras.goals.currentWeight,
        goalWeight:
          input.goalWeight !== undefined && input.goalWeight > 0
            ? input.goalWeight
            : extras.goals.goalWeight,
        updatedAt: nowIso()
      }
      if (input.currentWeight !== undefined && input.currentWeight > 0) {
        const today = todayISODate()
        const idx = extras.weights.findIndex((w) => w.date === today)
        if (idx >= 0) {
          extras.weights[idx] = {
            ...extras.weights[idx],
            weight: input.currentWeight,
            at: nowIso()
          }
        } else {
          extras.weights.push({
            id: `w_${Date.now().toString(36)}`,
            date: today,
            weight: input.currentWeight,
            at: nowIso()
          })
        }
      }
      persist()
      emit('calories')
      return { ...extras.goals }
    },

    caloriesListFoods: async () => {
      const extras = ensureCalorieExtras(store)
      return [...extras.foods].sort((a, b) => a.name.localeCompare(b.name))
    },

    caloriesUpsertFood: async (input: { name: string; kcal: number; id?: string }) => {
      const extras = ensureCalorieExtras(store)
      const name = input.name.trim()
      const kcal = Math.max(0, Math.round(input.kcal))
      if (!name || kcal <= 0) return [...extras.foods]
      const idx = extras.foods.findIndex(
        (f) =>
          (input.id && f.id === input.id) || f.name.toLowerCase() === name.toLowerCase()
      )
      if (idx >= 0) {
        extras.foods[idx] = { ...extras.foods[idx], name, kcal }
      } else {
        extras.foods.push({
          id: input.id ?? `sf_${Date.now().toString(36)}`,
          name,
          kcal
        })
      }
      persist()
      emit('calories')
      return [...extras.foods].sort((a, b) => a.name.localeCompare(b.name))
    },

    caloriesDeleteFood: async (id: string) => {
      const extras = ensureCalorieExtras(store)
      extras.foods = extras.foods.filter((f) => f.id !== id)
      persist()
      emit('calories')
      return [...extras.foods]
    },

    caloriesListWeights: async () => {
      const extras = ensureCalorieExtras(store)
      return [...extras.weights].sort((a, b) => a.date.localeCompare(b.date))
    },

    tagalogGetProfile: async () => {
      if (!store.tagalog) store.tagalog = emptyTagalog()
      return { ...store.tagalog.profile }
    },

    tagalogSaveProfile: async (input) => {
      if (!store.tagalog) store.tagalog = emptyTagalog()
      const current = store.tagalog.profile
      store.tagalog.profile = {
        ...current,
        ...input,
        schemaVersion: 1,
        language: 'tl',
        level: { ...current.level, ...(input.level ?? {}) },
        prefs: { ...current.prefs, ...(input.prefs ?? {}) },
        goals: input.goals ?? current.goals,
        focus: input.focus ?? current.focus,
        updatedAt: nowIso()
      }
      persist()
      emit('tagalog')
      return store.tagalog.profile
    },

    tagalogListResources: async () => {
      if (!store.tagalog) store.tagalog = emptyTagalog()
      return Object.values(store.tagalog.resources).sort((a, b) =>
        b.frontmatter.addedAt.localeCompare(a.frontmatter.addedAt)
      )
    },

    tagalogUpsertResource: async (input: TagalogResourceInput) => {
      if (!store.tagalog) store.tagalog = emptyTagalog()
      const id = input.id?.trim() || `res_${slugify(input.title)}`
      const existing = store.tagalog.resources[id]
      const resource: TagalogResource = {
        path: `${tagalogResourcesDir()}/${id}.md`,
        filename: `${id}.md`,
        frontmatter: {
          id,
          title: input.title.trim() || id,
          url: input.url.trim(),
          license: input.license ?? existing?.frontmatter.license ?? 'unknown',
          kind: input.kind ?? existing?.frontmatter.kind ?? 'other',
          level: input.level !== undefined ? input.level : (existing?.frontmatter.level ?? null),
          tags: input.tags ?? existing?.frontmatter.tags ?? [],
          addedAt: existing?.frontmatter.addedAt ?? todayISODate(),
          lastCheckedAt: existing?.frontmatter.lastCheckedAt ?? null
        },
        body: (input.notes ?? existing?.body ?? '') + (input.notes || existing?.body ? '\n' : '')
      }
      store.tagalog.resources[id] = resource
      persist()
      emit('tagalog')
      return resource
    },

    tagalogListCards: async () => {
      if (!store.tagalog) store.tagalog = emptyTagalog()
      return [...store.tagalog.cards]
    },

    tagalogListReading: async () => {
      if (!store.tagalog) store.tagalog = emptyTagalog()
      return Object.values(store.tagalog.reading).sort((a, b) =>
        a.frontmatter.title.localeCompare(b.frontmatter.title)
      )
    },

    tagalogListProgress: async (limit = 50) => {
      if (!store.tagalog) store.tagalog = emptyTagalog()
      return store.tagalog.progress.slice(-limit).reverse()
    },

    tagalogAppendProgress: async (event: TagalogProgressEvent) => {
      if (!store.tagalog) store.tagalog = emptyTagalog()
      store.tagalog.progress.push(event)
      persist()
      emit('tagalog')
      return event
    },

    mediaBrowse: async (input: MediaBrowseInput = {}) => {
      if (!store.icloud) store.icloud = seedICloudEntries()
      const rootLabel = store.prefs.icloudRoot?.trim() || BROWSER_ICLOUD_ROOT
      return browseMockICloud(store.icloud, rootLabel, input)
    },

    mediaRoot: async (): Promise<MediaRootInfo> => {
      const configured = Boolean(store.prefs.icloudRoot?.trim())
      return {
        root: store.prefs.icloudRoot?.trim() || BROWSER_ICLOUD_ROOT,
        defaultRoot: BROWSER_ICLOUD_ROOT,
        configured
      }
    },

    mediaEnsure: async (relativePath: string) => {
      if (!store.icloud) store.icloud = seedICloudEntries()
      const idx = store.icloud.findIndex((e) => e.path === relativePath)
      if (idx < 0) {
        return { ok: false, path: relativePath, cloud: 'unknown' as const, reason: 'Not found' }
      }
      const entry = store.icloud[idx]
      if (entry.kind === 'folder') {
        return { ok: false, path: relativePath, cloud: entry.cloud, reason: 'Not a file' }
      }
      const url =
        entry.url ||
        (entry.kind === 'image' ? svgDataUrl('Cloud', '#C8D9E8') : entry.url)
      store.icloud[idx] = {
        ...entry,
        cloud: 'local',
        url: url || entry.url
      }
      if (entry.kind === 'image' && !store.icloud[idx].url) {
        store.icloud[idx].url = svgDataUrl('Cloud', '#C8D9E8')
      }
      persist()
      emit('media')
      return {
        ok: true,
        path: relativePath,
        cloud: 'local',
        url: store.icloud[idx].url
      }
    },

    mediaList: async (filter: MediaFilter = 'all') => {
      if (!store.media) store.media = seedMedia()
      const items =
        filter === 'all' ? [...store.media] : store.media.filter((item) => item.kind === filter)
      return { rootRelative: mediaDir(), items }
    },

    mediaReveal: async () => {
      console.info('[etudes:web] mediaReveal is a no-op in the browser annotate shell')
      return false
    },

    mediaOrganizeSuggest: async (relativePath: string) => {
      if (!store.icloud) store.icloud = seedICloudEntries()
      const entry = store.icloud.find((m) => m.path === relativePath)
      if (!entry || entry.kind === 'folder') return null
      return heuristicMediaOrganizeEntry(
        entry,
        store.icloud.map((m) => m.path)
      )
    },

    mediaOrganizeApply: async (suggestion: MediaOrganizeSuggestion) => {
      if (!store.icloud) store.icloud = seedICloudEntries()
      if (!suggestion?.path || !suggestion?.suggestedPath) {
        return { ok: false as const, reason: 'Invalid suggestion' }
      }
      const from = suggestion.path.replace(/\\/g, '/').replace(/^\/+/, '')
      const to = suggestion.suggestedPath.replace(/\\/g, '/').replace(/^\/+/, '')
      if (!from || !to || from.includes('..') || to.includes('..')) {
        return { ok: false as const, reason: 'Invalid path' }
      }
      const idx = store.icloud.findIndex((m) => m.path === from)
      if (idx < 0) return { ok: false as const, reason: 'Source file not found' }
      if (from !== to && store.icloud.some((m) => m.path === to)) {
        return { ok: false as const, reason: 'Destination already exists — will not overwrite' }
      }
      // Rename/move only — never delete other entries.
      const name = to.includes('/') ? to.slice(to.lastIndexOf('/') + 1) : to
      store.icloud[idx] = { ...store.icloud[idx], path: to, name }
      persist()
      emit('media')
      return { ok: true as const, path: to }
    },

    mediaOrganizeDismiss: async () => true,

    secretsEncryption: async () => ({
      available: true,
      reason: 'Browser annotate mock — secrets stay in localStorage (not safeStorage)'
    }),

    secretsList: async () => {
      const secrets = loadSecrets()
      return SECRET_SLOTS.map((id): SecretStatus => {
        const entry = secrets[id]
        return {
          id,
          configured: Boolean(entry?.value),
          updatedAt: entry?.updatedAt ?? null
        }
      })
    },

    secretsSet: async (id, value) => {
      if (!SECRET_SLOTS.includes(id)) {
        return { ok: false as const, reason: `Unknown secret slot: ${id}` }
      }
      const trimmed = value.trim()
      if (!trimmed) return { ok: false as const, reason: 'Secret value is empty' }
      const secrets = loadSecrets()
      secrets[id] = { value: trimmed, updatedAt: nowIso() }
      saveSecrets(secrets)
      return { ok: true as const }
    },

    secretsDelete: async (id) => {
      if (!SECRET_SLOTS.includes(id)) {
        return { ok: false as const, reason: `Unknown secret slot: ${id}` }
      }
      const secrets = loadSecrets()
      delete secrets[id]
      saveSecrets(secrets)
      return { ok: true as const }
    },

    connectionsList: async () => {
      const connections = loadConnections()
      return CONNECTION_PROVIDERS.map((id) => toBrowserConnectionStatus(id, connections[id]))
    },

    connectionsConnect: async (id) => {
      if (!CONNECTION_PROVIDERS.includes(id)) {
        const status = toBrowserConnectionStatus(id, undefined)
        return {
          ok: false as const,
          reason: `Unknown connection provider: ${id}`,
          status
        } satisfies ConnectionActionResult
      }
      const oauth = browserOauthConfigured(id)
      const record: BrowserConnectionRecord = {
        connected: true,
        stub: true,
        accountLabel: oauth ? 'Google (stub)' : 'Google (stub — OAuth not configured)',
        connectedAt: nowIso()
      }
      const connections = loadConnections()
      connections[id] = record
      saveConnections(connections)
      return { ok: true as const, status: toBrowserConnectionStatus(id, record) }
    },

    connectionsDisconnect: async (id) => {
      if (!CONNECTION_PROVIDERS.includes(id)) {
        const status = toBrowserConnectionStatus(id, undefined)
        return {
          ok: false as const,
          reason: `Unknown connection provider: ${id}`,
          status
        } satisfies ConnectionActionResult
      }
      const connections = loadConnections()
      delete connections[id]
      saveConnections(connections)
      return { ok: true as const, status: toBrowserConnectionStatus(id, undefined) }
    },

    aiStatus: async () => {
      const secrets = loadSecrets()
      const hasKey = Boolean(secrets['ai.default']?.value)
      if (!hasKey) {
        return {
          hasKey: false,
          encryptionAvailable: true,
          providerReady: false,
          reason: 'Add an AI API key in Settings to enable AI hooks'
        }
      }
      return {
        hasKey: true,
        encryptionAvailable: true,
        providerReady: true,
        reason: null
      }
    },

    aiComplete: async () => {
      // Browser annotate shell keeps AI complete stubbed (no network). Electron uses Gemini.
      const secrets = loadSecrets()
      if (!secrets['ai.default']?.value) return null
      return null
    },

    onDataChanged: (cb) => {
      listeners.add(cb)
      return () => {
        listeners.delete(cb)
      }
    }
  }

  return api
}
