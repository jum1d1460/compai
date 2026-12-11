# Goldfish Review & Resolution — Feature 008

**Audited**: `specs/008-voice-first-daily-home/spec.md` (draft)
**Reporters**: `egm-codebase-details` (codebase contract audit) and `egm-implementation-readiness` (execution audit)
**Resolved in**: `spec.md`, `plan.md`, `tasks.md` before implementation

## Blockers

| Finding | Resolution |
|---|---|
| Error-focus suggestion count was undefined. | FR-015 now emits one suggestion per eligible active error, capped at `MAX_ACTIVE_ERRORS`, then one continuity and one domain suggestion. |
| Continuity truncation bound was undefined. | FR-018 defines max-date selection with walk-back, whitespace collapse, 120-character cap, and `…`. |
| Rotation state could not agree across Home and Voice Bridge. | FR-020 lifts the non-persisted variant into `AppShell`, shared by both surfaces and reset on target change. |
| Analyze-and-save orchestration had no contract. | Plan defines `useSessionResult`, its state machine, call order, language snapshot guard, and turn-id scheme. |
| Drawer/Settings control plumbing was unspecified. | Plan and FR-007/FR-009 define shared `TargetLanguagePicker` and `DriveConnectionCard`, and the AppShell callbacks. |
| Home copy had no clipboard port. | `HomeSessionView` accepts an injectable `ClipboardPort`, defaulting to the shared browser port. |
| US4-9 assumed a transcript saved today could be reviewed as a past day. | US4-9 now covers stored past transcripts and makes today's save explicit as a success status. |
| A target-language change during analysis could write to the wrong language. | The hook guards request and language snapshots; the edge case is normative in the spec. |

## Major Findings

| Finding | Resolution |
|---|---|
| Target picker in Settings would eject the learner to Today. | FR-008 now distinguishes drawer (returns to Today) from Settings (stays in Settings). |
| Voice Bridge "cannot disagree" contradicted a Home-only variant. | Shared variant contract in FR-020; Voice Bridge receives the same variant. |
| Non-goal contradicted the Voice Bridge prompt injection. | Non-goal now limits the change to the compiled prompt; the destination UI and debrief flow are untouched. |
| Last-sync timestamp was absent from the header contract. | FR-001 explicitly removes it from the header; the passive state badge remains. |
| Error/domain anchors could contain multiline or whitespace-only text. | Data contract and recommender normalize, trim, and skip empty anchors. |
| Copy confirmation survived a suggestion refresh. | `VoiceSessionCard` derives copy state from the recommendation key; a new suggestion resets it. |
| Long-transcript threshold was not carried over. | `SessionResultCard` reuses `12_000` and the shipped `voice.debrief.longWarning` key. |
| Header notices added unsanctioned copy. | `SyncBadge` gains `showNotice`; the header suppresses notices but keeps error text. |
| Literal audit cannot catch brand-new hardcoded JSX. | Added a rendered Spanish-surface test; implementation only renders `t(...)`, stored learner/model data, or prompt text. |
| `promptInstruction` could leak into the UI. | The data contract states it is prompt-only; `DailyRecommendation` renders per-kind dictionary templates. |

## Verification

- RED/GREEN evidence is recorded in `tasks.md`.
- Full gate: `pnpm test:run && pnpm tsc --noEmit && pnpm oxlint && pnpm build` → exit 0.
- `impeccable detect` after implementation reports only the pinned warm-paper palette from feature 007; no nested-card anti-pattern remains.
