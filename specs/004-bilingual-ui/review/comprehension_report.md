# Stage 6 — Comprehension Test

**Target**: `specs/004-bilingual-ui/spec.md`
**Range**: Full file, lines 1–682
**Reviewer**: `egm-comprehension`
**Date**: 2026-12-11

## What this proposes

This document specifies the complete React presentation layer for CompAI on top of services and stores that are assumed to already exist. It defines an `AppShell` with four tabs (Written Studio, Voice Bridge, Second Brain Wiki, Settings), a top bar containing a target-language selector (`en-US`/`de-DE`/`fr-FR`/`zh-CN` plus a custom code), an interface-locale toggle (`es`/`en` wired to `i18next.changeLanguage`), and a five-state Drive sync badge with a connect action. Written Studio gains a pedagogy bar, a session chat thread, prompt compilation via `buildWrittenStudioPrompt`, one structured LLM call, tiered correction cards, and an automatic `applyTurnUpdates`. Voice Bridge gains a live prompt preview with copy-to-clipboard plus a transcript-debrief flow that previews extracted errors/collocations and applies them on confirmation; the Wiki gains a sorted ledger with status/delete actions, collocations, and validated JSON export/import; Settings gains a local `llmConfig` + `googleClientId` form. It also adds three store actions, a debrief prompt builder, a `MemoryUpdates` guard, a backup adapter, a normative locale key tree, and i18n/accessibility parity requirements.

## How the existing system works, per this document

The document asserts that Features 001–003 already fix the data and service boundaries (lines 302, 679): a strict per-language `CompAIMemory` record of six fields, a defensive loader that never throws and repairs or drops bad data, a language-preset catalogue, two pure prompt builders, a typed OpenAI-compatible client with five typed errors carrying i18n keys, a Drive adapter returning typed `DriveResult` outcomes, and two Zustand stores. The settings store holds `uiLocale`, `activeTargetLang`, `llmConfig`, and `googleClientId`, persisting everything except `apiKey`; the memory store holds the active record, `syncStatus`, `errorKey`, `noticeKey`, and exposes `loadLanguageMemory`, `applyTurnUpdates`, `updatePedagogyConfig`, `connectDrive`, and debounced writes to `compai_memory_<langCode>.json` with per-language request isolation. This feature is supposed to wire those artifacts to screens "verbatim", adding only the minimum UI support, without redefining memory, prompt, model, or Drive contracts.

## Findings

### 1. Severity: Major
**Affected scope:** "Second Brain", `CompAIMemory`, "the six `CompAIMemory` fields" — lines 1, 55, 107, 123, 263, 408, 615, 620, 656.
**Discrepancy Description & Rationale:** "Second Brain" is used as a proper noun throughout (US1 #1–#5) and is never defined; the reader must infer it equals the memory record. Worse, the export/import contract is stated as "exactly the six `CompAIMemory` fields" (line 123) and "MUST serialize exactly the six `CompAIMemory` fields" (line 263), yet the six fields are never enumerated anywhere in this document, and `CompAIMemory` has no definition or file pointer. An implementer cannot write `serializeMemoryBackup` or the round-trip test (Independent Test, line 111) without leaving the document. One line naming `schema_version`, `language_config`, `pedagogy_config`, `learner_profile`, `error_ledger`, `collocations` and pointing at Feature 001 §A / `src/types/memory.ts` would close this.

### 2. Severity: Major
**Affected scope:** FR-011 (lines 187), Edge Case "Memory load failure" (line 156), Locale Key Contract `*.status.noMemory` (lines 490, 512, 517).
**Discrepancy Description & Rationale:** FR-011 requires that "while `memory` is null, every view MUST render a translated loading, error, or empty state", but the document never says how a view distinguishes those three situations, nor which key an error state uses. The referenced store exposes `memory`, `syncStatus`, `errorKey`, and `noticeKey`, but nothing here maps store state onto the three UI states, and the Locale Key Contract contains no key for a memory-load failure message or a load-level retry (only the generic `app.retry`). The Given/When/Then for the line-156 edge case is therefore not writable as specified.

### 3. Severity: Major
**Affected scope:** FR-004 (line 180), US1 Independent Test (line 19).
**Discrepancy Description & Rationale:** FR-004 requires the shell to call `useMemoryStore.loadLanguageMemory(langCode)` and requires that the resolved target language come from the persisted `activeTargetLang`. The document never explains how the loaded language gets back into `activeTargetLang` on a first run (where it is absent and `en-US` is substituted). Per the referenced store contract, that publication happens only through an injected `onLanguageLoaded` callback taken at store-construction time — something this document never mentions, and which is incompatible with calling the exported singleton named in FR-004. A naive reader hits an immediate architectural dead end: either the shell injects the callback (and is no longer using `useMemoryStore`) or the preference is never persisted.

### 4. Severity: Major
**Affected scope:** Assumptions (line 667) vs. FR-008/FR-009 (lines 184–185), US1 #2/#3 (lines 24–25).
**Discrepancy Description & Rationale:** Line 667 states "The authoritative interface locale is the settings store; this feature does not rewrite the memory record's stored `ui_locale` field." Feature 001's resolver (which this document claims to reuse verbatim at line 679) instead says that after the active memory loads, a supported stored `ui_locale` "wins and updates the cached value". The document does not say which one governs when the settings store says `en` and the loaded record says `es`. Two implementers will produce opposite behavior, and one of them fails the feature this spec defers to.

### 5. Severity: Major
**Affected scope:** US1 Acceptance Scenario 1 (line 23) vs. Assumptions (line 666).
**Discrepancy Description & Rationale:** Scenario 1 asserts as a deterministic outcome that "the interface locale is `es`" when no preferences are saved, while the Assumptions defer to "Feature 001's resolver (`es` when no preference is available)". That resolver consults the browser language first, so a browser set to English yields `en`, contradicting the stated Then. The document claims "criterios Given/When/Then deterministas" (line 9), so this scenario is not deterministic as written.

### 6. Severity: Major
**Affected scope:** FR-040 (line 225), FR-046 (line 231), FR-047 (line 232), US3 #7/#12 (lines 69, 74), `StudioRequestState` (lines 339–342).
**Discrepancy Description & Rationale:** The learner-turn lifecycle is not connected. FR-040 appends the learner message to the thread only on a valid response, while FR-046 "restores" the message to the composer on failure — which implies the composer was cleared on send, yet no requirement states when the composer is cleared. FR-047 then requires retrying "the last failed message without duplicating the learner turn in the thread", but if the learner turn was never appended (FR-040), there is nothing to duplicate; and if it was appended optimistically, restoring it to the composer duplicates it. The normative `StudioRequestState` also has no slot for the failed message or the failed text, so the type contract cannot express FR-047 at all. Choose one model (optimistic append vs. append-on-success) and say when the composer clears.

### 7. Severity: Major
**Affected scope:** FR-034 (line 219), US1 #7 (line 29), Edge Case "Unmount or tab change" (line 145), FR-048 (line 233).
**Discrepancy Description & Rationale:** FR-034 says the transcript is "held in component memory for the current session only"; line 145 treats a tab change as an unmount that must emit no state updates; line 29 requires that "the previous view's temporary UI state does not leak into the new view". If switching tabs unmounts the view, the transcript, the debrief preview, and the last failed message (needed by FR-047) are all destroyed on a tab toggle, which contradicts "session". If instead views stay mounted, line 145 and FR-048 must explain what "unmounted view" means. The document does not resolve whether tab navigation preserves session state.

### 8. Severity: Major
**Affected scope:** FR-074/FR-075 (lines 265–266), `validateAndMigrateMemory` and `validateBackup` contracts (lines 384, 402–406).
**Discrepancy Description & Rationale:** Import must be available "even if the current memory is null due to a failed load" (FR-074), yet both validators require a `LoadContext` carrying `uiLocale`, `nativeLanguage`, `label`, `direction`, `today`, and `fileName`. The document never says where the Wiki obtains these values — from settings, from the active memory (possibly null), or from the preset catalogue — nor that `LoadContext` is defined elsewhere. The reader also cannot tell whether an imported backup's own `native_language` is preserved or overwritten by the context's, which changes import semantics (a round trip that rewrites `native_language` would fail SC-009's "exact six-field" promise).

### 9. Severity: Major
**Affected scope:** `ClipboardPort` (lines 242, 315, 676), `MemoryUiActions` (lines 363–372), `AppShellProps` (lines 306–319).
**Discrepancy Description & Rationale:** `ClipboardPort` is a required injectable interface that is never defined and never assigned a file, so the copy action (FR-054) has no contract. `MemoryUiActions` is declared as a normative type but is never wired into `MemoryStore` or `MemoryStoreActions`, while `AppShellProps.memoryStore` is typed as `MemoryStore` (line 309) — so the reader cannot tell how the Wiki reaches `setErrorStatus`/`removeError`/`replaceMemory` through the shell's typed props.

### 10. Severity: Major
**Affected scope:** FR-030 (line 212).
**Discrepancy Description & Rationale:** "Settings MUST show the five model error messages' help context only through existing `llm.errors.*` keys" presumes a Settings surface that displays model error help, but no other requirement asks Settings to show model errors; Settings is defined as a configuration form (FR-022–FR-029). The Locale Key Contract adds no Settings-level key for this content, and `llm.errors.*` leaves are one-line failure sentences, not help text. A reader cannot determine what to render, where, or when.

### 11. Severity: Major
**Affected scope:** FR-057 (line 245).
**Discrepancy Description & Rationale:** "a translated character-free empty state" is not interpretable — possibly an empty-state shown when no transcript has been entered, possibly a missing character counter. No key in the contract matches this unambiguously (`voice.debrief.emptyTranscript` reads like a validation message for an empty transcript, which the adjacent sentence already covers). A normative MUST cannot be implemented from this phrase.

### 12. Severity: Major
**Affected scope:** FR-080 (line 271), FR-086 (line 280), "Memory-store support actions" notes (line 371), `serializeMemoryBackup` note (line 408).
**Discrepancy Description & Rationale:** FR-080 and FR-086 depend on store internals named only descriptively: "the existing immutable commit and debounced-sync path", "any not-yet-started pending snapshot", "no later write may carry the discarded record". `commit` is not an exported action (the store only exposes `applyTurnUpdates`, `updatePedagogyConfig`, etc.), and `PendingSnapshot` is defined only in Feature 003's Key Entities, with no link or file reference here. A reader cannot verify or target FR-080's write-ordering guarantee without reconstructing the store's private machinery.

### 13. Severity: Major
**Affected scope:** `serializeMemoryBackup` note (line 408), FR-072 (line 263).
**Discrepancy Description & Rationale:** "reuses the strict six-field serialization already used for Drive" names no function and no file. The reader is expected to know that Feature 003 exposes a Drive serializer and where it lives; without that, the export contract has no referent. Combined with finding 1, export is the least self-contained section in the document.

### 14. Severity: Nit
**Affected scope:** FR-018 (line 197), `AppShellProps.createClient` (line 314), `isMemoryUpdates` addition (line 380–381).
**Discrepancy Description & Rationale:** The token boundary is named `requestDriveAccessToken` here, while the Feature 003 contract this document says is fixed names it `requestDriveToken`; no file is given either way. Similarly the injected port is `createClient` while the referenced client factory is `createLLMClient`. A reader cross-checking feature 003 will look for functions that do not exist under those names. Also, `buildVoiceDebriefPrompt` is added as a third prompt builder without noting that Feature 002 declares "exactly two pure prompt builders" — an auditor comparing documents will read that as a contradiction.

### 15. Severity: Nit
**Affected scope:** FR-066 (line 257), US5 #1 (line 115).
**Discrepancy Description & Rationale:** "using the same deterministic order as the prompt compiler" means the comparator only, but the referenced compiler filters to `status = active` and caps at five entries. The Wiki lists all entries, so a literal reader may import the filter and the cap. Say "the same comparator" explicitly.

### 16. Severity: Nit
**Affected scope:** `validateBackup` diagnostic mapping (line 409).
**Discrepancy Description & Rationale:** `same_language_pair` is mapped to the `repaired` outcome. In the referenced loader it is a non-blocking warning reported when the native and target languages coincide — nothing is repaired. Import would therefore show the "repairs occurred" notice (FR-079) for a backup that is perfectly valid.

### 17. Severity: Nit
**Affected scope:** FR-045 (line 230) vs. Error-to-action table (line 420).
**Discrepancy Description & Rationale:** FR-045 requires a retry action for `RATE_LIMIT`, `NETWORK_ERROR`, and `TIMEOUT_ERROR`, and only says `INVALID_LLM_JSON` "MUST NOT show raw model output". The table instead lists "Retry; no raw output" for `INVALID_LLM_JSON`, and adds "retry after fixing the key" for `AUTH_ERROR`, which FR-045 does not grant. Two normative sources disagree on which failures get a retry.

### 18. Severity: Nit
**Affected scope:** Locale Key Contract — `nav.label` (439) vs `a11y.nav` (573); `voice.prompt.aria` (496) vs `a11y.copyPrompt` (576); `wiki.backup.importRepaired` (544) vs `memory.notices.repaired`/`dropped` (603–604); `settings.errors.googleClientId` (568).
**Discrepancy Description & Rationale:** Each pair has two plausible keys for one required string (the tablist group label in FR-001; the prompt's accessible name in FR-052/054; the "repairs occurred" notice in FR-079), and the document never says which requirement consumes which key. `settings.errors.googleClientId` is required by the contract but no requirement in FR-022–FR-030 validates a Google client id in Settings, so the key has no consumer.

### 19. Severity: Nit
**Affected scope:** FR-005 (line 181), FR-089/FR-092 (lines 286, 289), FR-098 (line 298).
**Discrepancy Description & Rationale:** "the existing language-preset catalogue", "the existing dictionary parity test", and "the source audit" are referenced with a definite article but no file or link, and "the project's standard desktop and narrow viewport widths" is never given a value anywhere. A fresh reader cannot locate the artifacts or verify the viewport criterion.

### 20. Severity: Nit
**Affected scope:** US1 Independent Test and scenarios (lines 19, 23, 24, 27).
**Discrepancy Description & Rationale:** "exactly one memory load is requested" does not distinguish a `loadLanguageMemory` call from a Drive request. In the no-session (local-mode) path the store issues zero Drive requests, so a test author must guess what to count, and the scenarios that assert a count become ambiguous under the same store contract this document defers to.

### 21. Severity: Nit
**Affected scope:** FR-007 (line 183).
**Discrepancy Description & Rationale:** "Selecting a valid target language ... trigger exactly one `loadLanguageMemory` call" cannot hold when the selected language is already the loaded one, because the referenced store returns without any request when the language is already loaded and `force` is not set. The document does not state whether re-selecting the active language should call with `force` or be a no-op.

### 22. Severity: Nit
**Affected scope:** `AppShellProps.now` (line 317), "compa" (lines 55, 225, 334, 616).
**Discrepancy Description & Rationale:** `now?: () => Date` is a normative required-shaped prop that no requirement uses and no text explains. Separately, "compa" is used as the product persona and even as a literal union member (`StudioTurn.role: 'learner' | 'compa'`, line 334) without ever being defined in this document; one clause ("the assistant persona") would make the type self-evident.
