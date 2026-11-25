# Etudes

Personal productivity desktop app for macOS (Electron). Modules: accomplishment diary, calorie tracker, Tagalog learning stubs, and an iCloud Drive media browser (images / music / videos). Module data lives under a folder you choose (typically iCloud Drive / Etudes); Media browses the whole Drive.

## Stack

Electron + Vite + React + TypeScript + Tailwind CSS v4 + thin shadcn-style primitives. Design tokens in `src/styles/tokens.css` are **placeholders Ethan owns** — replace them; do not invent brand personality in PRs.

Shared UI lives under `src/`. A thin platform adapter (`src/lib/platform.ts` + `src/lib/platform/`) uses real preload IPC in Electron and an in-memory / localStorage mock in the browser so diary and shell screens stay usable for Cursor annotate.

## How to run (macOS)

### Electron (real files)

```bash
cd ~/Documents/GitHub/Etudes
npm install
npm run dev
```

Opens the Electron window and serves the renderer (typically **http://localhost:5173/**). Use this path for real data-root / Finder / filesystem work.

**Hot reload:** renderer uses Vite HMR (UI updates on save). Main/preload rebuild and **restart Electron** automatically (`electron-vite dev --watch`). After a `git pull` that only touches `src/`, you should see HMR without restarting. After pulls that change `electron/` (or if the window looks new but IPC errors), restart once:

```bash
# Ctrl+C the running dev server, then:
cd ~/Documents/GitHub/Etudes && git pull && npm run dev
```

### Browser annotate shell (no Electron)

```bash
cd ~/Documents/GitHub/Etudes
npm install
npm run dev:web
```

Then open **http://localhost:5173/** in a browser (or point Cursor annotate at that URL). Same React UI; storage is mocked in memory + `localStorage` (`browser://etudes-data`).

**Port note:** `dev` and `dev:web` both default to **5173**. If Electron `npm run dev` is already running, stop it before `npm run dev:web` (or pass a free port, e.g. `npm run dev:web -- --port 5174`). Restart whichever process was holding 5173 so annotate hits the web shell.

Other scripts:

```bash
npm run typecheck
npm run build          # Electron main + preload + renderer
npm run build:web      # browser bundle → out/web
```

## Data root

On first launch in Electron, pick a folder (suggested: `~/Library/Mobile Documents/com~apple~CloudDocs/Etudes/`). The chosen absolute path is stored only in Electron `userData/prefs.json`. Content lives on disk as:

```text
{dataRoot}/
├── .etudes/meta.json
├── diary/
│   ├── entries/YYYY/MM/YYYY-MM-DD.md
│   └── sessions/          # Cleanup / Yoga templates (YAML + guided MD)
├── calories/
│   ├── logs/YYYY/MM/YYYY-MM-DD.jsonl
│   ├── foods.json
│   ├── goals.json
│   └── weights.jsonl
├── tagalog/
│   ├── profile.yaml
│   ├── progress.jsonl
│   ├── vocab/cards.jsonl
│   ├── resources/*.md
│   ├── reading/*.md
│   └── sessions/YYYY/MM/YYYY-MM-DD.md
└── media/
    ├── images/
    ├── music/
    └── videos/
```

- Diary: Markdown with YAML frontmatter (`title`, `accomplishments[]`, notes body); session launchers under `diary/sessions/` log back into the day  
- Calories: JSONL day logs + goals/foods/weights — iPhone calorie-tracker parity (ring, calendar, quick add, My Foods, goals); voice entry later  
- Tagalog: profile + resources + practice stubs (reading / flashcards / conversation); tutor hooks call the shared AI port (still stubbed until a provider adapter lands)
- Media: folder browser over iCloud Drive (`~/Library/Mobile Documents/com~apple~CloudDocs` by default; override in Settings). Lists placeholders without force-downloading; Local / Cloud badges; download-on-preview. Filters: All / Images / Music / Videos + name filter (`/` to focus). Electron only for real FS — web/Vercel uses a mock tree
- Secrets: Electron `safeStorage` under `userData/secrets/` (never the data root); Settings → API keys stub for `ai.default`
- Connections: Settings → Connections (above API keys); Google first (Calendar/Drive later). Local stub connect until `ETUDES_GOOGLE_CLIENT_ID` / `VITE_ETUDES_GOOGLE_CLIENT_ID` + real OAuth land
- AI: provider-agnostic `AiPort` + IPC (`ai:status` / `ai:complete`) — no vendor SDKs yet

## Try Media (iCloud)

```bash
cd ~/Documents/GitHub/Etudes && git pull && npm run dev
```

Open **Media** — browse folders, filter Images/Music/Videos, hit `/` to filter by name. Cloud-only files show a Cloud badge; **Download & preview** materializes that file only. Settings → iCloud Drive to override the root.

Web: https://etudes-ebon.vercel.app (or `npm run build:web`) — mock iCloud tree only; use Electron for real Drive.

## Intentionally deferred

Agent chat UI, voice / STT (Deepgram or otherwise), real vendor AI adapters, real Google OAuth, brand fill-in, App Store packaging.

## Docs

Project context and foundation plan live in the Etudes Cursor Project store (`docs/project-context.md`, `docs/app-foundation-plan.md`).
