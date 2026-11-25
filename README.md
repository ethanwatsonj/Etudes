# Etudes

Personal productivity desktop app for macOS (Electron). V1 modules: accomplishment diary + calorie tracker. Data lives as editable files under a folder you choose (typically iCloud Drive).

## Stack

Electron + Vite + React + TypeScript + Tailwind CSS v4 + thin shadcn-style primitives. Design tokens in `src/styles/tokens.css` are **placeholders Ethan owns** — replace them; do not invent brand personality in PRs.

## How to run (macOS)

```bash
cd ~/Documents/GitHub/Etudes
npm install
npm run dev
```

Other scripts:

```bash
npm run typecheck
npm run build
```

## Data root

On first launch, pick a folder (suggested: `~/Library/Mobile Documents/com~apple~CloudDocs/Etudes/`). The chosen absolute path is stored only in Electron `userData/prefs.json`. Content lives on disk as:

```text
{dataRoot}/
├── .etudes/meta.json
├── diary/entries/YYYY/MM/YYYY-MM-DD.md
└── calories/logs/YYYY/MM/YYYY-MM-DD.jsonl
```

- Diary: Markdown with YAML frontmatter (`title`, `accomplishments[]`, notes body)  
- Calories: JSONL (one object per line) — stub UI only; full calorie work is later

## Intentionally out of v1 scaffold

Agent UI, secrets vault / Deepgram, media viewer, brand fill-in, App Store packaging.

## Docs

Project context and foundation plan live in the Etudes Cursor Project store (`docs/project-context.md`, `docs/app-foundation-plan.md`).
