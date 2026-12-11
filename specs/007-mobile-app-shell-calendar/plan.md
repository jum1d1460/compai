# Implementation Plan: Mobile-First App Shell, Hidden Navigation & Session History Calendar

**Branch**: `007-mobile-app-shell-calendar` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

> Folder note: the request referenced `specs/007-mobile-first-ux-and-calendar/`, but the audited specification on disk lives in `specs/007-mobile-app-shell-calendar/`. This plan and `tasks.md` are generated beside the audited `spec.md` so traceability stays intact. No second feature folder is created.

## Summary

Replace the persistent tab bar with a calm, mobile-first shell that opens directly on today's practice session. The work adds a hand-authored vector mark, a minimal header, a hidden accessible drawer, a documentation footer, an additive `sessions` field on the existing per-language memory record, and a compact week/month calendar that turns the main area into a read-only review for past dates. The domain engine, prompt compiler, model client, Google Drive file contract, per-language isolation, and the existing correction renderers are reused unchanged. Every new interface string lands in both dictionaries.

## Technical Context

**Language/Version**: TypeScript 7.0.2 (`strict: true`), React 19.3, Vite 8.4, Tailwind CSS 4.3.

**Primary Dependencies**: React 19, Zustand 5, i18next 27 / react-i18next 18, lucide-react 1.89, Tailwind v4. No new runtime or design-system dependency.

**Storage**: Existing Google Drive JSON file `compai_memory_<lang>.json`, existing `localStorage` keys (`compai_settings_v1`, `compai_cache_<lang>.json`). This feature adds only the additive `sessions` field and its inclusion in the Drive serializer, cache, backup, and restore paths.

**Testing**: Vitest 5 + jsdom + React Testing Library + user-event. Every task has a RED step before implementation. Final gate: `pnpm test:run && pnpm tsc --noEmit && pnpm oxlint && pnpm build`.

**Target Platform**: Mobile web from 320 CSS px, tablet, and desktop. Touch targets ≥44×44 px, keyboard-operable drawer/calendar, no horizontal scrolling at 320 px.

**Project Type**: Zero-backend React SPA, single project.

**Constraints**: `pnpm` only; no URL router; no in-app documentation viewer (spec non-goal); no translated documentation prose; no `any`; no hardcoded interface copy; `schema_version` stays `1`.

## Constitution Check

| Gate | Status | Evidence |
|---|---|---|
| I. Zero-Backend Client-Side Architecture | PASS | The shell, calendar, and history are client-side. No Worker, API, database, proxy, or telemetry is added. |
| II. Language and Model Agnosticism | PASS | Target language and model endpoint remain dynamic. New copy lives in `es.json`/`en.json`; no language is hardcoded in components. |
| III. Spec-Driven Development | PASS | Audited `spec.md` exists; this `plan.md` and the TDD `tasks.md` are written before code. |
| IV. Test-First Engineering | PASS by plan | Each task lists an explicit failing test before implementation. Pure date logic, validator migration, store append, and component behaviour are all unit-tested. |
| V. Verification Gate | PASS by plan | Every task ends with the three-command gate; the final gate adds `pnpm build`. |

**Post-design re-check**: PASS. The design adds no backend, no new network path, and no new storage authority.

### Complexity Tracking

| Decision | Why | Simpler alternative rejected because |
|---|---|---|
| A separate pure `sessionCalendar` service | Date-only arithmetic and `Intl` formatting must be deterministic, timezone-safe, and unit-testable. | Embedding date math in components makes the leap-day, week-start, and month-navigation rules untestable without DOM. |
| `appendSessionTurns(date, turns)` on the memory store | The view must never write back; one store action owns the single-writer rule, dedupe, and date bucket. | Writing from the view would create two histories and violate FR-032/FR-040. |
| Conditional rendering of the active work area | Guarantees review selection and transient thread state reset when leaving Today (US3-7), with one labelled region (FR-017). | Keeping all panels mounted with `hidden` preserves stale review state and tab ARIA. |
| External documentation links | The audited spec explicitly chooses documented links over an in-app viewer and translated prose. | An in-app viewer adds overlay machinery and six translated articles that the spec cut. |
| No external font | The Cloudflare CSP allows `font-src 'self' data:` only. | Loading a Google font would violate the production CSP; self-hosting a new face is outside the shell scope. |

## Design Direction (`impeccable`)

**Mode**: Operate — the learner completes a task (write, get corrected, review). Ambition is precision and restraint, not spectacle.

**Direction contract** (development-only; never shipped into JSX):

- **THESIS**: A quiet study desk that opens on the work, not on a dashboard. It refuses the dashboard-card grid and the persistent tab bar.
- **OWN-WORLD**: Warm paper ground, ink-blue text, one deep teal accent for action and "today", warm hairlines, soft offset shadows, a serif wordmark over a system sans body. Recognizable with all content removed by the paper/ink/teal triad and the compass-speech mark.
- **STORY**: "I opened CompAI and I'm already practising. I can see what I did last week without leaving this page."
- **FIRST VIEWPORT**: Sticky paper header (mark + name, compact language picker, Drive pill, `☰`). Main column: date line, "Today's session" heading, collapsed pedagogy strip, conversation, composer. Calendar sits above the conversation on narrow screens, in a 20rem right rail on wide screens.
- **FORM**: `seed: none (pinned): "Papel y tinta (Recommended)"` — the user pinned the warm-paper/ink/teal rendition.
- **FINISH**: `"unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"`.

### Tokens (Tailwind v4 `@theme`)

| Token | Value | Job |
|---|---|---|
| `paper` | `#f7f3ea` | App ground, safe in daylight and dim rooms |
| `surface` | `#fffdf8` | Cards, composer, calendar cells |
| `ink` | `#18222d` | Primary text, learner bubble |
| `ink-soft` | `#4b5866` | Secondary text; tinted from ink, never neutral gray |
| `line` | `#e2dacb` | Warm 1px borders |
| `accent` | `#0e6b60` | Primary action, today ring, active destination |
| `accent-strong` | `#0a534a` | Hover/pressed accent, accent text on soft ground |
| `accent-soft` | `#dcefe9` | Accent tint, active row, selection |
| `signal` | `#b45309` | Correction "original"/advisory |
| `ok` | `#177245` | Corrected copy/positive status |
| `danger` | `#b42318` | Errors |

**Type**: system-ui body (`text-sm`/`text-base`, `leading-relaxed`), serif (`Georgia` stack) for the wordmark and date headings only. `text-balance` on headings, `tabular-nums` on every date/number. Body measure capped at `65–75ch`.

**Craft floor**: body/placeholder contrast ≥4.5:1; every icon from `lucide-react` or the authored SVG; no gradient text, glass, side-stripe cards, emoji icons, or zero-offset halos; one authored motion moment (drawer slide + backdrop fade, `cubic-bezier(0.16,1,0.3,1)`, reduced-motion safe); focus rings in accent; themed selection and caret.

### Responsive degradation at ≤480 px

1. Drive pill collapses to icon + accessible name.
2. Application name hides; only the mark remains.
3. Target-language picker shows the language code only (the native `<select>` is an invisible full-size hit area over the code).
4. Every control stays ≥44×44 px; `overflow-x-clip` and `min-w-0` prevent horizontal scrolling at 320 px.

## Data Contracts (TypeScript that conforms to the spec)

```ts
// src/types/memory.ts
export type SessionRole = 'learner' | 'compa'

export interface StudySession {
  readonly id: string
  readonly date: string // YYYY-MM-DD, real local calendar date
  readonly turns: readonly SessionTurn[]
}

export interface SessionTurn {
  readonly id: string
  readonly role: SessionRole
  readonly content: string
  readonly corrections?: readonly Correction[] // compa turns only
}

export interface CompAIMemory {
  // existing fields...
  readonly sessions: readonly StudySession[]
}
```

`Correction` keeps the shipped shape from `src/types/llm.ts` and gains optional `explanation_locale?: string`.

```ts
// src/services/sessionCalendar.ts
export interface CalendarDaySeed {
  readonly date: string
  readonly year: number
  readonly month: number // 1-12
  readonly day: number
}

export function parseSessionDate(value: string): CalendarDaySeed | null
export function localDateKey(date: Date, timeZone?: string): string
export function addDays(date: string, delta: number): string
export function addMonths(monthKey: string, delta: number): string
export function startOfWeek(date: string): string // Monday
export function weekDates(today: string): readonly string[] // exactly seven
export function monthCells(monthKey: string): readonly (string | null)[] // Monday-first
export function monthKeyOf(date: string): string // YYYY-MM
export function formatWeekdayShort(date: string, locale: UILocale): string
export function formatDayNumber(date: string, locale: UILocale): string
export function formatMonthLabel(monthKey: string, locale: UILocale): string
export function formatFullDate(date: string, locale: UILocale): string
```

```ts
// src/store/useMemoryStore.ts
export interface SessionTurnInput {
  readonly id: string
  readonly role: SessionRole
  readonly content: string
  readonly corrections?: readonly Correction[]
}

appendSessionTurns(date: string, turns: readonly SessionTurnInput[]): void
```

Rules: one session per `date`; append creates the session only when at least one valid turn exists; duplicate turn ids inside the session are ignored; session ids use `crypto.randomUUID()` when available with a random, collision-resistant fallback; no write on load, review, failure, or retry-until-success.

## Architecture & File Map

```text
src/
├── config/
│   └── links.ts                    # NEW repository + documentation URLs
├── types/
│   ├── memory.ts                   # MOD add StudySession/SessionTurn/sessions
│   └── llm.ts                      # MOD optional explanation_locale on Correction
├── services/
│   ├── sessionCalendar.ts          # NEW pure date/Intl service
│   ├── memoryValidator.ts          # MOD triage + migration for sessions
│   ├── googleDrive.ts              # MOD serializer includes sessions
│   ├── memoryBackup.ts             # existing path stays tolerant of missing sessions
│   └── formatters.ts               # MOD export intlLocaleTag
├── store/
│   └── useMemoryStore.ts           # MOD appendSessionTurns
├── components/
│   ├── layout/
│   │   ├── CompAILogo.tsx          # NEW authored SVG mark
│   │   ├── TopBar.tsx              # REWRITE minimal header
│   │   ├── MobileNavDrawer.tsx     # NEW accessible drawer
│   │   ├── AppFooter.tsx           # NEW four external doc links
│   │   ├── SyncBadge.tsx           # MOD compact pill variant
│   │   └── AppShell.tsx            # REWRITE shell + active region
│   ├── calendar/
│   │   └── SessionCalendar.tsx     # NEW week strip + monthly view
│   ├── views/
│   │   ├── HomeSessionView.tsx     # NEW today + review surface
│   │   └── WrittenStudioView.tsx   # DELETE (replaced by HomeSessionView)
│   ├── studio/
│   │   ├── Composer.tsx            # MOD autofocus support
│   │   └── PedagogyDisclosure.tsx  # NEW collapsed pedagogy strip
│   └── hooks/
│       └── useStudioTurn.ts        # MOD hydrate + append session turns
├── locales/
│   ├── es.json                     # MOD all new keys
│   └── en.json                     # MOD all new keys
└── test/
    ├── sessionCalendar.test.ts     # NEW pure date/Intl tests
    ├── sessionMemory.test.ts       # NEW validator/serializer/backup tests
    ├── sessionStore.test.ts        # NEW append/dedupe/isolation tests
    └── components/
        ├── CompAILogo.test.tsx
        ├── TopBar.test.tsx
        ├── MobileNavDrawer.test.tsx
        ├── AppFooter.test.tsx
        ├── SessionCalendar.test.tsx
        ├── HomeSessionView.test.tsx
        └── AppShell.test.tsx       # REWRITE
docs/
├── google-drive-setup.md           # NEW external help destination
└── llm-setup.md                    # NEW external help destination
```

### State flow (today)

```text
Drive/cache load -> CompAIMemory (sessions)
        |
HomeSessionView(today) --initialTurns--> StudioSurface/useStudioTurn
        |                                      |
        |                               send succeeds
        |                                      |
        +<---- memory.sessions updated <-- appendSessionTurns(today, [learner, compa])
        |                                      |
        +---- applyTurnUpdates(ledger/collocations) ----+
```

Review mode never calls a store action. `HomeSessionView` derives the selected session from `memory.sessions`; navigating away unmounts it, so review resets.

### Calendar rules

- Week strip = exactly seven consecutive dates containing today, Monday first.
- Month view opens on `monthKeyOf(today)`, supports ±1 month, and renders Monday-first cells with leading/trailing blanks.
- Marked dates = dates present in `memory.sessions` for the displayed period.
- Today is conveyed by an accent ring **and** the translated `calendar.today` text/accessible name, never colour alone.
- All weekday/month/full-date strings come from `Intl.DateTimeFormat` with `es-ES`/`en-US`; date-only values are built from parsed local components and formatted with `timeZone: 'UTC'` to avoid the off-by-one UTC parse trap.

## Translation Key Plan (both dictionaries, identical structure)

```
nav.label, nav.menu.open, nav.menu.close, nav.drawer.title, nav.drawer.language,
nav.today, nav.voice, nav.wiki, nav.settings
topbar.drive.statusAria, topbar.menu.open, topbar.menu.close
footer.label, footer.links.quickStart, footer.links.driveSetup,
footer.links.llmSetup, footer.links.repository, footer.opensInNewTab
calendar.label, calendar.today, calendar.expand, calendar.collapse,
calendar.previousMonth, calendar.nextMonth, calendar.activity,
calendar.noActivity, calendar.dayLabel, calendar.dayLabelToday,
calendar.backToToday, calendar.reviewTitle, calendar.empty.title,
calendar.empty.description, calendar.announce.review, calendar.announce.today
today.title, today.subtitle, today.reviewSubtitle, today.status.noMemory
studio.pedagogy.show, studio.pedagogy.hide, studio.pedagogy.summary
```

`nav.studio` is replaced by `nav.today`; every old reference is updated. `nav.wiki` becomes the user-facing "Second Brain & Anki". The parity test must remain green.

## Test Matrix (traceability)

| Area | Tests | Scenarios |
|---|---|---|
| Data migration | `sessionMemory.test.ts` | US4-1…US4-11, FR-018…FR-028 |
| Store append | `sessionStore.test.ts` | US1-4/5/6, US4-5/6/7/8/10, FR-024/025 |
| Calendar logic | `sessionCalendar.test.ts` | US3-1/2/8, FR-034…FR-036/044 |
| Logo/header | `CompAILogo.test.tsx`, `TopBar.test.tsx` | US2-1/9, FR-001…FR-007 |
| Drawer | `MobileNavDrawer.test.tsx` | US2-2…US2-7/10, FR-010…FR-017 |
| Footer | `AppFooter.test.tsx` | US2-8, FR-008/009 |
| Calendar UI | `SessionCalendar.test.tsx` | US3-1/2/8/9, FR-034…FR-036 |
| Today/review | `HomeSessionView.test.tsx` | US1-1…US1-6, US3-3/4/5/10, FR-029…FR-041 |
| Shell integration | `AppShell.test.tsx` | US2-1, US3-6/7, US5-1…US5-6 |
| Parity | existing `localeParity*.test.ts`, `i18n-types.test.ts` | US5-3, FR-042/043 |

## Risks & Mitigations

- **Legacy record without `sessions`**: normalization adds `[]` and one `repaired_field`; all existing fields are preserved by the existing repair functions, tested with a pre-007 fixture.
- **Malformed history**: drop at the malformed entry's own level and emit one `dropped_entries` diagnostic; valid siblings survive.
- **UTC off-by-one**: never `new Date('YYYY-MM-DD')`; parse local components and format a UTC-constructed date-only value.
- **Review writes**: review renders the stored turns only; no store action is wired into the review branch.
- **Focus trap**: `inert` on main/footer and non-trigger header content; Tab cycles drawer focusables plus the trigger; Escape/backdrop/destination return focus to the trigger.
- **Local `.env` during verification**: the repository's gitignored `.env` supplies `VITE_*` test overrides; the final gate is run with those variables cleared so tests assert the documented defaults.
- **320 px header**: the explicit collapse order and invisible full-size select keep targets large without overflow.

## Verification

1. `pnpm test:run` (env-cleared for local `.env`)
2. `pnpm tsc --noEmit`
3. `pnpm oxlint`
4. `pnpm build`
5. Manual/automated render check at 320 px and desktop, drawer open/closed, calendar expanded, review mode.
