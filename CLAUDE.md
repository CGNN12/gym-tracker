# CLAUDE.md — Gym Tracker

Personal, offline-first **bodybuilding workout tracker**, built as an installable **PWA for Android**, used by a single person (the repo owner). There is **no backend**: all data lives on the phone in IndexedDB.

- Repo: `CGNN12/gym-tracker` (private). Live site: https://gym-tracker.cagannergis.workers.dev (auto-deployed from `main`).
- UI language: **English** (UI text, exercise names, code, identifiers, code comments).
- Talk to the user in **Turkish**. **Commit messages and PR titles/descriptions are written in Turkish.** Conventional-commit prefixes (`feat:`, `fix:`, `ci:`, `docs:`, `chore:`) stay in English.

---

## 1. Working agreement (read first — these are hard rules)

The user is a **junior developer** who reviews and merges every PR. These rules came from explicit user feedback:

1. **Never start writing code or changing files until the user explicitly says to start** ("başla", "onay", "yap"…). Answering your questions or agreeing with an idea is *not* approval. First propose a short plan (what, which files, why), then wait.
2. **Every task gets its own branch and its own PR. Never commit work directly to `main`.** Branch from an up-to-date `main` (`git switch main && git pull --ff-only`). Naming: `feat/…`, `fix/…`, `ci/…`, `docs/…`, `chore/…`.
3. **The user reviews and merges. You never merge, never enable auto-merge.** After opening a PR, stop and wait for "merge ettim".
4. **Keep PRs small and single-topic.** If a task is big, propose splitting it (e.g. "app shell" and "Exercises page" were two PRs).
5. **UI/design changes need design approval *before* the PR is opened.** Run the app, let the user try it **on their phone** (see §8), iterate on their feedback, and only commit/open the PR after they say it's good.
6. **Explain the *why*.** PR descriptions (Turkish) should include: what changed, a suggested file reading order, the non-obvious decisions and the reasoning, contrast/perf numbers where relevant, and exactly how it was tested (and what could *not* be tested). Be clear and friendly, not condescending.
7. **Report honestly.** If something failed or couldn't be verified, say so. If you find something unexpected (stray commits, unknown branches, uncommitted changes), stop and tell the user before acting on it.
8. **Deploys only ever come from `main` via CD.** Never run `wrangler deploy` by hand and don't re-add an `npm run deploy` script (it was removed on purpose after an accidental deploy from a feature branch).
9. **Never handle secrets.** The Cloudflare API token and account ID live only in GitHub repo secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`). Don't ask the user to paste them into chat or files. You may check that they exist with `gh secret list` (names only).

---

## 2. Tech stack

| Area | Choice | Notes |
| --- | --- | --- |
| Framework | React 19 + TypeScript 6 + Vite 8 | `npm create vite` react-ts template as base |
| UI library | **HeroUI v3** (`@heroui/react`, `@heroui/styles`) | NextUI was renamed HeroUI; **v3 is very different from v2** (see §6). No Provider needed |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) | Tokens come from HeroUI CSS variables, overridden in `src/theme.css` |
| Animation | **Motion** (`motion`, import from `motion/react`) | Shared tokens in `src/lib/motion.ts` |
| Data | Dexie 4 (IndexedDB) + `dexie-react-hooks` (`useLiveQuery`) | Offline-first, no server |
| Routing | React Router 7 — import from **`react-router`** (not `react-router-dom`) | `BrowserRouter` in `main.tsx` |
| Icons | `@gravity-ui/icons` | Same set HeroUI's docs use. Check a name exists: `ls node_modules/@gravity-ui/icons/<Name>.js` (e.g. there is no `Dumbbell`) |
| PWA | `vite-plugin-pwa` (autoUpdate SW, manifest) + `@vite-pwa/assets-generator` | Icons generated from `public/favicon.svg` |
| Hosting | Cloudflare Workers, static assets only (`wrangler.jsonc`, SPA fallback) | Deployed by CI |
| Lint | oxlint | Includes React hooks rules (e.g. flags `setState` in effects, reassigning vars during render) |
| Node | 22 (`.nvmrc`) | CI uses the same file |

---

## 3. Commands

```bash
npm run dev                  # dev server (http://localhost:5173)
npm run build                # tsc -b (type-check) + vite build → dist/
npm run preview              # serve the production build (http://localhost:4173)
npm run lint                 # oxlint
npm run generate-pwa-assets  # regenerate PWA icons from public/favicon.svg
```

Before every commit: `npm run build` **and** `npm run lint` must be clean (no warnings).

---

## 4. Project structure

```
src/
  main.tsx               BrowserRouter + MotionConfig(reducedMotion="user") + requestPersistentStorage()
  App.tsx                Routes: layout route <AppLayout> → /workouts /exercises /history /settings; "/" and "*" → /workouts
  navigation.ts          TABS (order drives page-transition direction) + tabIndexOf()
  index.css              imports: tailwindcss → @heroui/styles → theme.css → heroui-fixes.css (ORDER MATTERS)
  theme.css              black/white/green/blue theme (HeroUI variable overrides) + Tailwind `rest` color + placeholder fix
  heroui-fixes.css       targeted fixes for HeroUI bugs (currently: Drawer drag-dismiss exit animation)
  db/
    types.ts             Exercise, Workout, WorkoutExercise, Session, SetLog, MUSCLE_GROUPS, EQUIPMENT
    db.ts                Dexie schema v1, first-run seed, requestPersistentStorage()
    seedExercises.ts     105 English exercises with default rest times
  lib/
    motion.ts            spring.{snappy,smooth,bouncy}, fadeUp, stagger(), pressScale
    format.ts            formatDuration(sec) → "m:ss"
    useKeyboardOpen.ts   true while a text field is focused (≈ on-screen keyboard open)
  components/
    AppLayout.tsx        full-screen page area + floating BottomNav on top
    AnimatedOutlet.tsx   animated <Outlet/>: directional slide between tabs, FrozenOutlet
    BottomNav.tsx        floating pill tab bar, layoutId indicator, hides while keyboard is open
    Page.tsx             page shell: static title + staggered children
    EmptyState.tsx       icon + title + description placeholder
    ChipPicker.tsx       single-choice pill chips with sliding highlight; tone 'accent' | 'rest'; value may be null
    RestTimePicker.tsx   big blue m:ss readout, ±15s round buttons, preset chips (0–600s)
    ExerciseFormSheet.tsx HeroUI Drawer bottom sheet: create/edit exercise
  pages/
    WorkoutsPage.tsx     placeholder (next feature)
    ExercisesPage.tsx    exercise library: search, muscle filter, sectioned animated list, add/edit sheet
    HistoryPage.tsx      placeholder
    SettingsPage.tsx     placeholder
.github/workflows/ci.yml CI (lint+build) on PRs & main; CD (deploy) on push to main
wrangler.jsonc           static-assets Worker, not_found_handling = single-page-application
```

`.claude/` (e.g. `launch.json` for the preview tools) is **local only** — it is excluded via `.git/info/exclude`; don't commit it.

---

## 5. Data model & database rules (`src/db`)

```
Exercise  { id, name, muscleGroup, equipment, defaultRestSec, isCustom }
Workout   { id, name, exercises: [{ exerciseId, sets, restSec }], createdAt, updatedAt }   // template, e.g. "Push"
Session   { id, workoutId | null, workoutName, startedAt, finishedAt | null }            // a performed workout
SetLog    { id, sessionId, exerciseId, setIndex, weightKg, reps, completedAt }
```

- **Templates and performed sessions are separate.** Editing/deleting a `Workout` must never rewrite history.
- `Session.workoutName` is a **snapshot** of the template name for history.
- `WorkoutExercise.restSec` is per template slot; `Exercise.defaultRestSec` is only the initial value.
- **All timestamps are epoch milliseconds (`number`).** Live timers must be computed as `Date.now() - startedAt` (never by counting `setInterval` ticks — background tabs throttle timers).
- Schema string: first entry is the primary key (`++id` = auto-increment), the rest are indexes. `sessions.finishedAt` is **deliberately not indexed** (IndexedDB can't index `null`, so an index could never find the in-progress session).
- `[exerciseId+completedAt]` compound index exists for "what did I lift last time on this exercise?".
- **Schema changes: add `db.version(2).stores(...).upgrade(...)`. Never edit `version(1)`** — that would break existing data on the phone.
- `db.on('populate')` seeds exercises once, on first DB creation only.
- Seed exercises have `isCustom: false` and cannot be deleted (only edited); user-created ones have `isCustom: true`.
- Duplicate exercise names are rejected case-insensitively (see `ExerciseFormSheet`).
- Use `useLiveQuery` for reads in components (auto-updates on writes). `undefined` means "still loading".

---

## 6. Theme, colors & contrast (non-negotiable)

User requirement: **black background, bright white text, logo green accent; there must be no readability problems at all.** Colors are defined as HeroUI CSS variables in `src/theme.css` under `.dark, [data-theme="dark"]` (the app is always dark: `<html class="dark" data-theme="dark">`).

| Role | Value | Rule |
| --- | --- | --- |
| background / foreground | `#000000` / `#ffffff` | 21:1 |
| surface / overlay | `#121212` / `#1a1a1a` | white text ≥17:1 |
| muted (secondary text) | `#b3b3b3` | ≥8.3:1 everywhere |
| **accent = green (act / complete)** | `#22c55e` | **text on green is BLACK** (9.2:1); white would be 2.3:1 |
| accent-soft-foreground | `#4ade80` | green text on dark tints |
| **rest = blue (wait / rest / time)** | `oklch(0.6204 0.195 253.83)` ≈ `#0485f7` (HeroUI's original blue, kept exactly on purpose) | **text/icons on solid blue are BLACK** (5.7:1); blue text on dark uses `rest-soft-foreground` `#93c5fd` (≥9.6:1) |
| danger | `#dc2626` + white text (4.83:1, AA) | **User explicitly chose to keep this — don't re-raise it** |
| danger-soft-foreground | `#fca5a5` | ≥8.8:1 |
| fields | bg `#171717`, border `#737373` 1px, placeholder `#a3a3a3` (7.1:1) | |

- Tailwind utilities for the custom blue: `bg-rest`, `text-rest-foreground`, `bg-rest-soft`, `text-rest-soft-foreground` (registered with `@theme inline` at the bottom of `theme.css`).
- **Color meaning is consistent:** green = do/complete/primary action, blue = rest timers & durations. Don't use blue decoratively.
- Targets: body text **AAA ≥7:1**, never below **4.5:1**; UI boundaries/icons ≥3:1.
- **Measure, don't guess.** HeroUI "soft" variants are semi-transparent layers, so check the *rendered* colors in the browser (composite the backgrounds, then compute WCAG contrast). Put a contrast table in UI PRs.
- Known gotcha: Tailwind's default placeholder is "text color at 50%" (5.3:1). `theme.css` forces all `input/textarea::placeholder` to `--field-placeholder`.
- Browser/PWA chrome color is `#000000` (`index.html` theme-color, manifest theme/background).

---

## 7. Motion & UI guidelines

The user **loves smooth animation** — it's a first-class requirement in every UI PR — but it must stay **smooth on a mid-range Android phone**.

**Use the shared tokens** from `src/lib/motion.ts` (`spring.snappy` for small UI, `spring.smooth` for pages/sheets, `spring.bouncy` only for celebratory moments). `MotionConfig reducedMotion="user"` is set globally — keep respecting `prefers-reduced-motion`.

**Established patterns (reuse them):**
- Sliding selection highlight = one shared element with `layoutId` (BottomNav, ChipPicker). Use `useId()` for per-instance layoutIds.
- Page transitions: `AnimatedOutlet` slides pages horizontally in tab order (+48px from the right/left) and fades; each page is `absolute inset-0` with its own scroll. `FrozenOutlet` keeps a leaving page's content.
- Enter/exit of list items: `AnimatePresence` + variants; pass "should this animate?" via **`custom`** (it reaches already-exiting children too).
- Number/value changes: key the element by value and slide it (`RestTimePicker`).
- Micro-interactions: `whileTap={{ scale: pressScale }}` on chips/buttons; for long lists use CSS `active:scale-[0.98]` instead of a motion component per row.

**User taste decisions (don't undo):**
- **Bottom nav floats**: pill shape (`rounded-full`), 20px side margin, 20px + `env(safe-area-inset-bottom)` bottom margin; slides in on load; **hides while the keyboard is open**.
- **Page titles are static** — no animation of their own (compared on the phone vs. a horizontal slide; static won). No vertical "bounce" on big headings.
- **Lists stay minimal** — e.g. no rest times on every Exercises row. Show rest only where it is edited or actively counting down.
- Chips instead of dropdowns for short option sets on mobile (muscle group, equipment).
- Destructive actions take two taps ("Delete" → "Tap again to delete").
- No auto-focus on inputs when a sheet opens (it pops the keyboard).

**Performance rules (learned the hard way on the Exercises page):**
- Don't mount 100+ animated rows during a page transition — render the first ~12, add the rest after ~350ms (`FIRST_PAINT_ROWS`/`WARMUP_MS` pattern).
- **No layout animations on every keystroke** (search). Layout-animate only discrete changes like filter taps. Use `useDeferredValue` for search input → list.
- `memo` list rows and keep callbacks stable with `useCallback`.
- **Avoid `backdrop-blur` on sticky/scrolling elements and full-screen backdrops** (Drawer backdrop is opaque, not "blur").
- Judge performance on the **production build** (`npm run preview`), not the dev server (React dev mode + StrictMode is much slower).

**Mobile specifics:**
- `index.html` viewport has `viewport-fit=cover` (safe-area insets) and `interactive-widget=resizes-content` (the layout shrinks when the keyboard opens, so bottom sheets sit above it and stay scrollable).
- Bottom sheets use **HeroUI `Drawer`** (drag handle, drag-to-dismiss, scrollable body) — see `ExerciseFormSheet.tsx`. Body content scrolls; drag works from handle/header/footer.

---

## 8. HeroUI v3 notes

- v3 uses **compound components** (`Card.Header`, `Modal.Backdrop > Modal.Container > Modal.Dialog`, `Drawer.Backdrop > Drawer.Content > Drawer.Dialog`, `Select.Trigger/Popover` + `ListBox.Item`, `SearchField.Group/Input/ClearButton`, `NumberField.Group/Input/…`). Built on React Aria: use `onPress`, `isDisabled`, `isOpen/onOpenChange`, `slot="close"`.
- **Don't write v3 APIs from memory.** Read the docs first: `https://heroui.com/react/llms.txt` (index) or `https://heroui.com/react/llms-full.txt` (full, ~5.6 MB — download it to the scratchpad and extract the relevant `<page url="/en/docs/react/components/…">` block). The installed sources in `node_modules/@heroui/react/dist/components/*` and `node_modules/@heroui/styles/dist/components/*.css` are the ground truth.
- Button variants: `primary` (default), `secondary`, `tertiary`, `outline`, `ghost`, `danger`, `danger-soft`. Chip colors: `accent`, `default`, `success`, `warning`, `danger`; variants `primary|secondary|tertiary|soft`.
- Bottom nav uses `NavLink` (real links, `aria-current`, back button works), **not** HeroUI `Tabs` (those are for in-page tabs).
- Known HeroUI bugs and our fixes live in `src/heroui-fixes.css` (currently: after drag-to-dismiss the Drawer vanished instantly because an inline `transition: none` was never cleared — fixed with an `!important` exit transition). If HeroUI fixes it upstream, remove the rule.

---

## 9. Verifying changes

1. `npm run build` + `npm run lint` clean.
2. Check behaviour in the browser preview (the preview tools use `.claude/launch.json`: `dev`, `dev-lan`, `preview`, `preview-lan`). Use a 375×812 mobile viewport, dark scheme.
3. Test logic with small in-page scripts (e.g. `await import('/src/db/db.ts')` in the dev server to query Dexie; set React-controlled input values via the native value setter + `input` event).
4. **Caveat:** when the preview pane is in the background, `requestAnimationFrame` is paused — animations freeze at their first frame, exit animations never finish, and screenshots can time out or show odd tiling. Don't mistake that for app bugs; verify DOM state instead and let the user judge smoothness on the phone.
5. **Phone testing (for design approval):** run the `dev-lan` config (`vite --host`, port 5173) and/or `preview-lan` (production build, port 4173; rebuild `dist` after changes). The user opens `http://<PC LAN IP>:5173` on the same Wi-Fi (the IP was `192.168.1.208`; re-check with `Get-NetIPAddress` — it can change). Windows Firewall may need the user to allow Node on private networks. Over plain http the PWA install/offline features don't work — that's expected.
6. Say explicitly in the PR what you could and could not verify.

---

## 10. CI/CD

`.github/workflows/ci.yml`:
- **On every PR to `main`:** `npm ci` → lint → type-check & build (job "Lint & build").
- **On push to `main` (= every merge) or manual `workflow_dispatch`:** same build, uploads `dist` as an artifact, then job "Deploy to Cloudflare" (`needs: build`, `environment: production`) deploys the *exact* verified build with `cloudflare/wrangler-action`. Deploy is guarded by `if: github.ref == 'refs/heads/main'`.
- PR runs cancel outdated runs; `main` runs are never cancelled.
- After a merge you can check the run with `gh run list --branch main`; the live URL is in the repo's *Deployments* (production).

---

## 11. Environment gotchas (Windows)

- Shells: PowerShell 5.1 is primary; a Git Bash tool is also available. Paths contain a space and a Turkish character (`Antrenman Takip Uygulaması`) — always quote them.
- **Running Vite dev/preview servers lock `node_modules` binaries** → `npm ci` fails with `EPERM`. Stop the preview servers first.
- `.gitattributes` enforces LF. If `git status` shows modified files with an empty `git diff`, it's only CRLF churn from editors — restore them with `git checkout -- <file>`.
- PRs are squash-merged on GitHub, so after merge `git branch -d` refuses; confirm the PR is `MERGED` (`gh pr list --state merged`) before deleting with `-D`.

---

## 12. Status & roadmap

**Done (merged):** #1 tooling · #2 data layer · #3 CI · #4 CD · #5 theme (+ blue rest color) · #6 app shell (router, nav, transitions) · #7 floating nav + static titles · #8 Exercises page (library, search, filter, add/edit sheet, RestTimePicker).

**Next (each in its own session, own branch, own PR — plan first, wait for approval):**
1. **Workout templates (Workouts page):** create/rename/delete templates like "Push"; pick exercises from the library; per-slot sets and rest (`RestTimePicker`); reorder exercises (drag or up/down with layout animations).
2. **Live workout session:** start a template → `Session`; live elapsed timer from `startedAt`; log kg × reps per set (`SetLog`); show last time's numbers per exercise; **rest countdown after each set in blue, and rest must be adjustable DURING the session** (reuse `RestTimePicker`); vibration on rest end (`navigator.vibrate`); keep the screen on with the Wake Lock API; finish/discard session; resume an unfinished session after reopening the app.
3. **History:** list finished sessions, session detail, per-exercise progress.
4. **Settings:** JSON export/import backup of the whole DB (important: data only lives on the phone).
5. Optional / deferred by the user: per-PR Cloudflare preview URLs (+ draft PRs for design review); charts & personal records.
