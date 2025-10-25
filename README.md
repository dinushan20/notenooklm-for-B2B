# NotebookLM → B2B Chat Workspace (Interactive Prototype)

A nice low-clutter, three-pane chat workspace designed for enterprise workflows. Think NotebookLM's clarity, adapted for B2B teams: focus mode, source pinboard, inspector tabs, revision history with diffs, and a slash-command palette. The whole thing runs client-side—no backend, no secrets.

## Live Demo & Code

- **Live demo generated in ChatGPT**: https://chatgpt.com/canvas/shared/68fc7d1752788191a82d0a99177b2ccc
- **Repository**: https://github.com/dinushan20/notenooklm-for-B2B


## Quick start

```bash
# prerequisites: Node.js 20+ (Homebrew or Volta recommended)

npm install
npm run dev
# open the printed URL (e.g., http://localhost:5173)
```

## Build for production

```bash
npm run build
# static output in /dist
```

## What to try 

1. Tap **F** → Focus mode (hides sidebars; increases line-length).
2. Open **Settings** (gear in header) → switch Theme (Sky/Emerald/Violet) and Density (Comfortable/Compact).
3. **Pin a source** in the Context rail: drag text/URLs into the top area; flip between Pinned / All / Fresh.
4. Use the **Slash palette**: press ⌘/Ctrl+K or type `/` in the composer → navigate with ↑/↓, press Enter to insert `/brief`, `/sop`, `/jira`, or `/confluence`.
5. **Hover any message** → Copy or Like with instant toast feedback.
6. Open **Inspector** → Versions → step through Older/Newer and read green/red diffs.

## Feature overview

- **Three-pane layout**: left navigation · center chat · right "Inspector" (Citations | Actions | Versions | Metrics).
- **Focus mode (F)**: removes chrome for deep writing and review.
- **Source pinboard**: drag-attach PDFs/URLs, then filter answers to Pinned / All / Fresh.
- **Per-tenant theming**: pastel brand tokens mapped to CSS variables (`--accent-*`, `--surface-muted`, `--text-strong`).
- **Density control**: Comfortable / Compact (admins could set org defaults).
- **Message UX**: soft stripes, subtle pastels, hover actions (Copy/Like), "seen by" on hover.
- **Slash-command palette**: templates for repeatable outputs (`/brief`, `/sop`, `/jira`, `/confluence`) with keyboard nav.
- **Revision history with diff**: adds in green, removals in red; jump menu + step controls.
- **Error tolerance cues**: ribbon for grounding off or stale sources, with "Reground/Resync" actions.
- **Exports (stubbed)**: Word / Confluence / PDF menu—currently triggers toasts; easy to wire to generators later.

## Design principles

- **Explainable**: show context and citations without overwhelming.
- **Low cognitive load**: consistent spacing (20px between sections; 10px within lines), equalized 40px input controls.
- **Keyboard-first**: F for focus; ⌘/Ctrl+K to command; arrow keys in palette; Esc exits overlays.
- **Composable**: small React components, no global magic, easy to lift into a product.

## Tech stack

- React + TypeScript + Vite
- Tailwind CSS (with @tailwindcss/typography)
- lucide-react icons

No backend. No environment variables. Safe to host as static files.

## Project structure

```
.
├─ src/
│  ├─ App.tsx          # Main UI (prototype)
│  ├─ main.tsx         # React bootstrap
│  └─ index.css        # Tailwind entry (+ small prose tweak)
├─ index.html
├─ package.json
├─ tailwind.config.js
├─ postcss.config.js
├─ tsconfig.json
└─ vite.config.ts
```

## Theming & density

**Themes**: Sky / Emerald / Violet mapped to CSS variables for quick brand swaps:
- `--accent-50/100/200/400/600`, `--success-500`, `--surface-muted`, `--text-strong`

**Density presets**:
- **comfortable**: p-4, wider gaps, text-sm
- **compact**: tighter padding/gaps, text-[13px]

Switch live via Settings in the header.

## Accessibility & performance notes

- High contrast text on pastel backgrounds; accent stripes aid scanning.
- Hover popovers for citations in this prototype; production should add ARIA + keyboard triggers.
- No blocking modals—non-destructive toasts for quick feedback.
- No network calls; fast load. Icons are local package imports (no CDN).

## Deployment

### Vercel (recommended)

1. Push this repo to GitHub.
2. Vercel → New Project → Import → Framework: Vite.
3. Build command: `npm run build` · Output: `dist`.
4. Share the live URL.

### CodeSandbox (zero-install share)

1. Create a React + TS + Tailwind sandbox.
2. Paste `src/App.tsx`.
3. Add `lucide-react` in Dependencies.
4. Share the sandbox link.

## Troubleshooting

**Editor shows "Unknown at rule @tailwind"**  
That's VS Code's CSS linter. Install Tailwind CSS IntelliSense or ignore via:

```json
{ "css.lint.unknownAtRules": "ignore" }
```

**vite: command not found**  
`npm i -D vite @vitejs/plugin-react` then `npx vite` or `npm run dev`.

**Port in use**  
`npm run dev -- --port 5174`

**Node not found**  
Install via Volta (`volta install node@20`) or Homebrew (`brew install node`).

## AI assistance & provenance

I used ChatGPT (GPT-5 Thinking) as a pair-designer/developer to create this mockup:

- Interaction ideas (e.g., focus mode, slash palette, pinboard filters).
- UI refinements and atomic component patterns.
- Debugging (e.g., escaping `\\n` in diff strings; avoiding CDN icon imports).


