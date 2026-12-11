# Implementation Plan: Voice-First Daily Home, Passive Header & Smart Session Recommender

**Branch**: `008-voice-first-daily-home` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

## Summary

Turn the home screen into the voice loop: a passive header, one deterministic daily recommendation, a copy-ready Gemini Live prompt, a paste-back analysis box, and a quiet written studio underneath. Configuration moves out of the header and home into the drawer and Settings. The work adds one pure service (`sessionRecommender`), one optional parameter on `buildVoiceBridgePrompt`, one analysis hook, three home components, a reusable target-language picker and Drive card, and a large but fully mirrored set of i18n keys. The memory schema, Drive file contract, sync path, prompt sections, calendar, review mode, and written turn flow are reused unchanged.

## Technical Context

**Language/Version**: TypeScript 7.0.2 (`strict: true`), React 19.3, Vite 8.4, Tailwind CSS 4.3.

**Primary Dependencies**: React 19, Zustand 5, i18next 27 / react-i18next 18, lucide-react 1.89, Tailwind v4. No new runtime dependency.

**Storage**: Existing per-language Drive JSON (`compai_memory_<lang>.json`) and `localStorage` cache. No schema change; a successful voice analysis appends one learner turn through the shipped `appendSessionTurns` action, which already commits to cache and the debounced Drive save.

**Testing**: Vitest 5 + jsdom + React Testing Library + user-event. Every task has an explicit RED step. Focused runs use `pnpm test:run <file>` with the `VITE_*` variables cleared. Final gate: `pnpm test:run && pnpm tsc --noEmit && pnpm oxlint && pnpm build`.

**Target Platform**: Mobile web from 320 CSS px, tablet, desktop. Touch targets ≥44×44 px, keyboard-operable controls, two columns at `lg`, stacked below.

**Project Type**: Zero-backend React SPA, single project.

**Constraints**: `pnpm` only; no new router; no voice-provider integration; no memory schema change; no `any`; no hardcoded interface copy; prompt text stays English because it is model input.

## Constitution Check

| Gate | Status | Evidence |
|---|---|---|
| I. Zero-Backend Client-Side Architecture | PASS | Recommender is a pure local function; analysis reuses the configured OpenAI-compatible endpoint; persistence reuses Drive/cache. No server, worker, database, or telemetry added. |
| II. Language and Model Agnosticism | PASS | Target language stays dynamic through presets and custom codes; every UI string lands in `es.json`/`en.json`; the model endpoint stays configurable. |
| III. Spec-Driven Development | PASS | Audited `spec.md` exists; this plan and the TDD `tasks.md` are written before code. |
| IV. Test-First Engineering | PASS by plan | Recommender, prompt injection, copy/failure, analysis/save/failure, header passivity, relocation, and i18n parity each start with a failing test. |
| V. Verification Gate | PASS by plan | Every task ends with the three-command gate; the final gate adds `pnpm build`. |

**Post-design re-check**: PASS. No backend, new network provider, new storage authority, or schema field is introduced.

### Complexity Tracking

| Decision | Why | Simpler alternative rejected because |
|---|---|---|
| Pure `sessionRecommender` service | Ranking, continuity extraction, truncation, and rotation must be deterministic and testable without DOM or stores. | Inline logic in the card cannot be tested for ties, wrapping, or frozen-memory safety. |
| Optional `recommendation` parameter on `buildVoiceBridgePrompt` | Preserves byte-identical shipped output for existing callers and snapshots while letting voice surfaces inject today's plan. | Always injecting would break the shipped prompt contract and snapshot tests. |
| Separate `useSessionResult` hook | The home needs one action that analyzes and saves; the Voice Bridge keeps its preview/apply flow. | Reusing `useVoiceDebrief` would force a preview decision and couple two different UX contracts. |
| Shared `TargetLanguagePicker` and `DriveConnectionCard` | The drawer and Settings must expose the same controls with the same validation and OAuth activation. | Duplicating state and validation in two components would drift and multiply tests. |
| Reuse `appendSessionTurns` for the transcript | One store action already owns single-writer, date bucketing, de-duplication, cache, and Drive sync. | A second write path would create two histories and break review mode. |

## Design Direction (`impeccable`)

**Mode**: Operate. The learner completes a task: copy a prompt, talk, paste a transcript, review. Ambition is precision and hierarchy, not spectacle.

**Direction contract** (development-only; never shipped into JSX):

- **THESIS**: The home is a launchpad, not a dashboard. Voice is the protagonist; the calendar orients; writing waits below.
- **OWN-WORLD**: The shipped warm-paper/ink/teal world. Paper ground, ink-blue text, one deep teal accent, warm hairlines, soft offset shadows, serif display over system sans body, the compass-speech mark.
- **STORY**: "I open CompAI, see what to practise, copy one prompt, talk, paste one transcript, and my Second Brain already knows."
- **FIRST VIEWPORT**: Passive header. Date line and "Today's session". Compact week strip. Then two columns: left `Voice session` (recommendation panel, prompt, primary copy), right `Session result` (transcript, analyze). Written chat begins below the fold.
- **FORM**: warm paper and ink, shipped in feature 007; this feature does not replace the world, it re-weights the hierarchy.
- **FINISH**: quiet cards, one accent moment per column, immediate copy confirmation, zero decoration for its own sake.

### Visual rules for this surface

| Element | Rule |
|---|---|
| Header | 64 px sticky paper bar; mark + wordmark left; two passive pills and a 44 px menu button right. No elevation beyond the shipped hairline. |
| Page rhythm | Calendar card, then a 20–24 px gap, then the two-column hero, then a 32 px gap, then the written region. More space above the written heading than below it. |
| Recommendation panel | `accent-soft` tint with a leading `Sparkles` icon; label in small caps, suggestion title in serif, body at `text-sm`; refresh as a ghost icon+text button, not a second primary. |
| Voice card | `surface` card with warm border and a soft offset shadow; the prompt sits in a `paper` well with `max-h-72 overflow-auto`, `text-xs leading-relaxed`, and a focus ring. |
| Copy action | Single primary in the voice card; full-width on narrow screens; turns to a `Check` + success label for 2000 ms; `aria-live="polite"` status beside it. |
| Result card | `surface` card; field minimum 12 rem tall; analyze action is secondary but accent-ringed so it does not compete with copy; success/error status directly below the field. |
| Written region | A hairline-separated quiet section, smaller heading (`text-lg` serif), no card-in-card, no pedagogy controls. |
| Responsive | `lg:grid-cols-2`; below `lg` the voice card precedes the result card; the header never scrolls at 320 px; plan text wraps. |
| Motion | Reuse the shipped drawer motion only. Copy confirmation is a state, not an animation. Reduced-motion safe. |

### Craft floor checks

- Body and placeholder contrast ≥ 4.5:1; secondary text tinted from ink, never neutral gray.
- Shadows carry an offset and soft blur; no zero-offset coloured halos.
- Icons from `lucide-react` only; no emoji or Unicode glyph as icon.
- No gradient text, glass, side-stripe cards, nested cards, or hard offset shadows.
- Every control has hover, disabled, loading, focus-visible, and error/empty states.
- Recommendation label is a small caps label, not an eyebrow kicker above the page title.
- Every prompt is real content, not a skeleton or decorative card.

## Component & State Architecture

```text
src/
├── services/
│   ├── sessionRecommender.ts        # NEW pure ranking/rotation
│   ├── promptBuilder.ts             # MODIFIED: optional recommendation section
│   └── clipboard.ts                 # NEW shared browser clipboard default
├── components/
│   ├── layout/
│   │   ├── TopBar.tsx               # REWRITE: passive only
│   │   ├── MobileNavDrawer.tsx      # EXTEND: target picker + Drive card
│   │   ├── TargetLanguagePicker.tsx # NEW: shared preset/custom picker
│   │   ├── DriveConnectionCard.tsx  # NEW: shared status + connect/disconnect
│   │   └── AppShell.tsx             # MODIFIED: wiring, disconnect, clipboard
│   ├── views/
│   │   ├── HomeSessionView.tsx      # REWRITE: 3-region voice-first layout
│   │   ├── SettingsView.tsx         # EXTEND: learning + Drive sections
│   │   └── VoiceBridgeView.tsx      # MODIFIED: inject recommendation
│   ├── home/                        # NEW
│   │   ├── DailyRecommendation.tsx  # recommendation panel + refresh
│   │   ├── VoiceSessionCard.tsx     # prompt + copy
│   │   └── SessionResultCard.tsx    # transcript + analyze/save status
│   ├── hooks/
│   │   └── useSessionResult.ts      # NEW analyze-and-save controller
│   └── calendar/SessionCalendar.tsx # MODIFIED: optional compact week strip
```

### Ownership

- `AppShell` owns the active view, drawer state, Drive connect/disconnect callbacks, and passes the clipboard port. It does not own recommendation state.
- `HomeSessionView` owns `reviewDate`, `recommendationVariant`, and the announcement string. It derives the recommendation from the store memory on render.
- `VoiceSessionCard` owns copy state and its 2 s reset timer.
- `SessionResultCard` is a pure renderer over `useSessionResult`.
- `SettingsView` owns no new persistent state: target language, UI locale, Drive, and pedagogy all write through existing stores.
- `useSessionResult` owns transcript, request status, notices, request-id guards, and the single save.

### Recommendation algorithm (exact contract)

```ts
export type RecommendationKind = 'error-focus' | 'continuity' | 'domain-focus' | 'fresh-start'

export interface SessionRecommendation {
  readonly key: string
  readonly kind: RecommendationKind
  readonly category: ErrorCategory | null
  readonly pattern: string | null
  readonly correction: string | null
  readonly topic: string | null
  readonly domain: string | null
  readonly promptInstruction: string
}

export function buildDailyRecommendations(memory: CompAIMemory): readonly SessionRecommendation[]
export function pickDailyRecommendation(memory: CompAIMemory, variant?: number): SessionRecommendation
```

1. Active errors: `selectActiveErrors(memory)` (already ordered by occurrences, `last_seen` desc, id asc, capped at `MAX_ACTIVE_ERRORS`), skipping entries whose trimmed pattern or correction is empty. One `error-focus` per entry, key `error:<id>`.
2. Continuity: the session with the greatest `date` (lexicographic `YYYY-MM-DD`) that contains a learner turn; if the latest has none, walk back. Take its last `role === 'learner'` turn. Collapse `\s+` to a single space, trim, and truncate to 120 characters plus `…` when longer. Key `continuity:<date>`. Skip when no learner turn exists in any session.
3. Domain: trimmed `pedagogy_config.domain_context`; key `domain`; skip when empty.
4. Fresh start: only appended when the list is otherwise empty. Key `fresh-start`.
5. `pickDailyRecommendation` normalizes the variant with `Math.trunc`, treats non-finite as 0, and wraps with `((v % n) + n) % n`. The list is never empty.

The rotation index lives in `AppShell` as non-persisted state, is passed to `HomeSessionView` and `VoiceBridgeView`, and resets to 0 on an accepted target-language change. `HomeSessionView` accepts an optional controlled variant and refresh callback so standalone tests can still rotate locally.

Prompt injection appends exactly one section:

```text
## Today's recommendation
<kind label>
<promptInstruction>
Anchor: <pattern → correction | topic | domain | open topic>
```

`buildVoiceBridgePrompt(memory)` without the second argument returns the shipped bytes.

### Analysis-and-save transitions

```text
idle --analyze(valid text, valid config)--> analyzing
analyzing --success--> idle (notice: saved, transcript cleared, ledger/collocations merged, one learner turn appended)
analyzing --failure--> failed (transcript kept, error + retry/settings)
idle --analyze(empty)--> idle (notice: empty)
idle --analyze(invalid config)--> idle (notice: config-incomplete)
idle --analyze(no api key)--> analyzing (notice: api-key-missing, request proceeds as shipped)
```

- Request ids guard stale completions; a second activation while `analyzing` returns immediately.
- Turn id: `voice_` + `crypto.randomUUID()` when available, otherwise `voice_<time>_<random>`.
- `applyTurnUpdates` runs before `appendSessionTurns`; both use the shipped store actions.
- No write occurs on failure or empty input.

## Data Contracts

No memory-schema change. New local contracts:

```ts
// src/services/sessionRecommender.ts
export type RecommendationKind = 'error-focus' | 'continuity' | 'domain-focus' | 'fresh-start'

export interface SessionRecommendation {
  readonly key: string
  readonly kind: RecommendationKind
  readonly category: ErrorCategory | null
  readonly pattern: string | null
  readonly correction: string | null
  readonly topic: string | null
  readonly domain: string | null
  readonly promptInstruction: string
}
```

```ts
// src/services/promptBuilder.ts
export function buildVoiceBridgePrompt(
  memory: CompAIMemory,
  recommendation?: SessionRecommendation | null,
): string
```

```ts
// src/components/hooks/useSessionResult.ts
export type SessionResultNotice = 'saved' | 'empty' | 'config-incomplete' | 'api-key-missing' | null

export type SessionResultState =
  | { readonly status: 'idle' }
  | { readonly status: 'analyzing'; readonly requestId: number }
  | { readonly status: 'failed'; readonly error: LLMError; readonly action: LLMAction }

export interface SessionResultController {
  readonly transcript: string
  readonly state: SessionResultState
  readonly notice: SessionResultNotice
  readonly setTranscript: (value: string) => void
  readonly analyzeAndSave: () => Promise<void>
  readonly retry: () => Promise<void>
  readonly dismissNotice: () => void
}
```

## Translation Keys (`es.json` / `en.json`)

All new keys are added to both files with identical placeholders:

```text
topbar.targetLanguage.current                    "Active language: {{language}}"
topbar.drive.disconnect                          "Disconnect Drive"
nav.drawer.settings                             "Learning settings"
nav.drawer.drive                                "Drive connection"
today.subtitle                                  "Talk first, write later..."
today.voice.title                               "Gemini Live session"
today.voice.subtitle                            "Take this prompt into Gemini Live..."
today.voice.recommendation.label                "Today's recommendation"
today.voice.recommendation.refresh              "Another suggestion"
today.voice.recommendation.updated              "Suggestion updated."
today.voice.recommendation.counter              "Suggestion {{current}} of {{total}}"
today.voice.recommendation.error.title          "Close the {{category}} loop"
today.voice.recommendation.error.body           "Practise «{{pattern}}» until «{{correction}}» comes out."
today.voice.recommendation.continuity.title     "Pick up where you left off"
today.voice.recommendation.continuity.body      "Continue the thread from your last session: «{{topic}}»."
today.voice.recommendation.domain.title         "Talk about {{domain}}"
today.voice.recommendation.domain.body          "Open the conversation inside your configured domain."
today.voice.recommendation.fresh.title          "Start light"
today.voice.recommendation.fresh.body           "A short, low-pressure conversation. You choose the topic."
today.voice.prompt.title                        "Prompt ready for Gemini Live"
today.voice.prompt.aria                         "Full prompt for Gemini Live"
today.voice.copy.idle                           "Copy prompt"
today.voice.copy.success                        "Prompt copied."
today.voice.copy.error                          "We couldn't copy the prompt. Select it and copy it by hand."
today.result.title                              "Session result"
today.result.subtitle                           "Paste the transcript or final summary from Gemini Live."
today.result.label                              "Transcript or summary"
today.result.placeholder                        "Paste what you talked about…"
today.result.analyze                            "Analyze and save session"
today.result.analyzing                          "Analyzing…"
today.result.saved                              "Session saved. Second Brain updated."
today.result.empty                              "Paste a transcript to start."
today.result.characterCount                     "{{count}} characters"
# reused: voice.debrief.longWarning for the long-note threshold (12 000)
today.written.title                             "Written chat with CompAI"
today.written.subtitle                          "Quick practice. No settings in the way."
settings.learning.title                         "Learning"
settings.learning.subtitle                      "Language, interface, and strictness live here, not on the home screen."
settings.drive.description                      "CompAI keeps one file per language in your Drive."
settings.drive.connected                        "Drive connected"
settings.drive.disconnected                     "Drive not connected"
```

Reused keys: `topbar.targetLanguage.*`, `topbar.drive.connect/connecting/openSettings/statusAria`, `drive.status.*`, `drive.errors.*`, `studio.config.*`, `studio.errors.*`, `studio.pedagogy.*`, `register.*`, `strictness.*`, `category.*`, `locale.*`, `nav.*`, `calendar.*`, `a11y.copyPrompt`.

## Test Plan (RED first)

| Area | File | Cases |
|---|---|---|
| Recommender | `src/test/sessionRecommender.test.ts` | error priority and ties, continuity extraction/truncation, domain skip when blank, fresh start only when empty, resolved excluded, rotation wraps negative and beyond length, deterministic, frozen input unchanged |
| Prompt | `src/test/promptBuilder.test.ts` | default output unchanged, recommendation section contains instruction + anchor, no recommendation section when omitted |
| Header | `src/test/components/TopBar.test.tsx` | one interactive control, passive language + Drive pills, no select/connect/settings, expanded state, narrow classes |
| Picker | `src/test/components/TargetLanguagePicker.test.tsx` | preset change, custom valid, custom invalid translated error, label |
| Drive card | `src/test/components/DriveConnectionCard.test.tsx` | connect when disconnected, disconnect when connected, loading, status text |
| Drawer | `src/test/components/MobileNavDrawer.test.tsx` | keeps shipped focus/destination tests, adds target picker, UI locale, Drive card |
| Settings | `src/test/components/SettingsView.test.tsx` | keeps shipped form tests, adds target/UI locale/pedagogy/Drive sections and writes |
| Home | `src/test/components/HomeSessionView.test.tsx` | calendar first, two columns, recommendation text, refresh changes prompt, copy success/failure, analyze/save success/no-learning/failure/empty/config, review hides cards, written chat preserved, no pedagogy |
| Shell | `src/test/components/AppShell.test.tsx` | passive header, connect from drawer and Settings, disconnect, target change from drawer, locale change, review reset |
| i18n | existing `localeParity.test.ts`, `noLiteralAudit.test.ts` | automatically covers new keys; no new file needed |

## Implementation Phases

1. **Foundations**: `clipboard.ts`, `sessionRecommender.ts`, prompt injection, tests.
2. **Passive header and shared controls**: `TopBar`, `TargetLanguagePicker`, `DriveConnectionCard`, drawer, Settings, shell wiring.
3. **Voice-first home**: `useSessionResult`, recommendation panel, voice card, result card, Home rewrite, calendar compact flag.
4. **Integration and polish**: AppShell tests, i18n parity, literal audit, responsive/keyboard review, full gate.

## Risks & Mitigations

- **Existing tests encode the old header and home**: rewrite them together with the components; keep all shipped behaviours that are not explicitly removed (drawer focus trap, review mode, written turns).
- **Prompt snapshot drift**: the optional parameter preserves the no-recommendation path; only new tests exercise the injected section.
- **Drive connect tests now need drawer/Settings navigation**: update the harness to open Settings and click Connect; the OAuth call remains a direct activation.
- **Large i18n surface**: add keys before JSX in the same task, then run parity and literal audit.
- **Recommendation copy in `es.json` uses guillemets and quotes**: keep the same placeholders in both languages so parity checks pass.
