# Stage 6 — Comprehension Test (Naive-Reader Self-Containment)

**Target**: `specs/005-learning-telemetry-export/spec.md`, lines 1–751 (entire file)
**Mode**: REVIEW
**Reviewer**: `egm-comprehension`
**Standard**: None beyond the comprehension persona (per caller)

## What this proposes

Feature 005 adds five capabilities on top of Features 001–004. (A) A pure formatter module (`src/services/formatters.ts`) renders dates, timestamps, and numbers through `Intl` in `es`/`en`, replacing raw ISO strings in the wiki and top bar. (B) A pure telemetry module (`src/services/telemetry.ts`) plus a `TelemetrySummary` panel shows recorded corrections, active/resolved errors, a fixed three-row tier breakdown (`grammar`, `naturalness`, `domain_precision`) derived from the six stored categories, the top three active patterns, and collocation totals. (C) A pure Anki/CSV exporter (`src/services/ankiExporter.ts`) produces Front/Back/Tags cards for scope `active_errors`/`collocations`/`both` in `csv`/`tsv` with RFC-4180-style quoting, deterministic file names, and a MIME-type extension to the existing download port. (D) `testLLMConnection` sends one minimal five-token (`max_tokens: 5`) ping using the Settings draft values and maps failures to the existing five typed LLM errors. (E) Spanish/English locale dictionaries must stay in exact parity. The document supplies exact TypeScript contracts, a normative key tree, an error-to-presentation table, 80 functional requirements, edge cases, success criteria, assumptions, out-of-scope items, and a verification plan.

## How the existing system works, per this document

The app stores one `CompAIMemory` per target language, containing `language_config` (`ui_locale`, `native_language`, `target_language`), `pedagogy_config`, `learner_profile`, an `error_ledger` (entries with `category`, `pattern`, `correction`, `occurrences`, `status`, `last_seen`), and `collocations` (with `expression`, `meaning`, `status`). Feature 001 persists this record; Feature 002 compiles prompts and calls an OpenAI-compatible endpoint through a typed client whose failures become five `LLMError` codes tied to `llm.errors.*` keys; Feature 003 adds Drive sync/stores; Feature 004 renders the bilingual UI (`TopBar`, `SyncBadge`, `SecondBrainWikiView`, `LedgerTable`) with a `DownloadPort` used for JSON backups. Per this document, the current wiki interpolates raw `last_seen` strings and the top bar lacks a localized last-sync value; the ledger list already supports status changes, and `promptBuilder` already exposes `compareLedgerEntries`/`selectActiveErrors`. The feature extends existing boundaries (adds `LLMRequest.maxTokens`, an optional MIME type on `DownloadPort`, and `lastSyncedAt` on `SyncBadgeModel`) without changing the memory schema or the five error codes.

---

## Findings

### 1. Major — Cross-feature references are by number only, with no paths
**Scope:** Input line 9; lines 60 ("Features 001–003"), 144, 245, 270 ("Features 001–004"), 215 ("Feature 002's current shape"), 489 and 712 ("Feature 002's explicit exclusion of `max_tokens`"), 701 ("Feature 004's assumption"), 254 and 681 ("Feature 004's behaviour"), 713 ("consistent with Features 002 and 004").
**Discrepancy Description & Rationale:** The specification repeatedly leans on prior features ("Feature 002's current shape", "Feature 004's assumption that `last_seen` is displayed exactly as stored") but never names their spec files. A fresh team member with no project history cannot locate or verify any of these claims; the words "current shape" and "assumption" are unverifiable from this document alone. This is the single largest self-containment gap.
**Recommendation:** Add a short "Related specifications" list linking `specs/001-second-brain/spec.md`, `specs/002-prompt-compiler-llm-client/spec.md`, `specs/003-drive-persistence-stores/spec.md`, and `specs/004-bilingual-ui/spec.md`, or inline the specific referenced contract text.

### 2. Minor — `settle` is used as an opaque mechanism
**Scope:** Line 488 ("Transport failures resolve through `settle` to `{ ok: false, error }`").
**Discrepancy Description & Rationale:** `settle` is a project-specific helper (it resolves at `src/services/llmClient.ts:209`) but is never defined or linked here. The three result channels are described elsewhere, but the phrase "resolve through `settle`" presupposes knowledge of a private wrapper. A naive reader cannot tell what `settle` does or why it matters.
**Recommendation:** Link `settle` to its module/line, or drop the mechanism name and describe the behavior ("failures are converted to a resolved `{ ok: false, error }`").

### 3. Minor — `formatDate`'s `options` parameter is ambiguous against its UTC rule
**Scope:** Lines 282–286 (signature), 163 (FR-004), 304–305 (behavioural notes), 133 (edge case).
**Discrepancy Description & Rationale:** `formatDate` accepts `options?: DateTimeFormatOptions` (which contains `timeZone`), yet FR-004 and the notes say it "defaults to UTC for every input" and the edge case says it "uses UTC so `2026-12-01` never renders as November 30." A fresh reader cannot tell whether a caller-supplied `timeZone` is honoured, ignored, or overridden — which matters because FR-007 then passes `timeZone: "UTC"` explicitly. "Defaults to" and "always/uses UTC" contradict each other.
**Recommendation:** State explicitly whether `formatDate` ignores `options.timeZone` (and if so, why the parameter exists) or only applies UTC when no zone is supplied.

### 4. Minor — "the Written Studio's factory" is never mapped to a concrete contract
**Scope:** Line 35 (US2 introduction), 37, 217 (FR-049: "the Written Studio's factory"), 549–563 (`AppShellProps`).
**Discrepancy Description & Rationale:** The document says the probe must not "bypass the Written Studio's factory" and that it "validates the exact configuration path used by the Written Studio," but never states that this factory is the `createClient` prop wired through `AppShell`/`SettingsForm`. A naive reader must infer the mapping from the type block. The phrase is load-bearing for the "pre-flight check" rationale.
**Recommendation:** Name `createClient` explicitly and point to `AppShell`/`SettingsForm` where the phrase is first used.

### 5. Minor — `downloadTextFile` is neither defined nor located
**Scope:** Line 452 ("`downloadTextFile` MUST use the supplied MIME type").
**Discrepancy Description & Rationale:** The document extends `DownloadPort` with an optional MIME type but then refers to `downloadTextFile` as if the reader knows it (it is the concrete browser implementation at `src/services/downloadTextFile.ts`). A fresh reader cannot tell whether `downloadTextFile` is the default `DownloadPort` implementation or a separate service, nor how the two relate.
**Recommendation:** State that `downloadTextFile` is the default `DownloadPort` implementation and give its path.

### 6. Minor — The `ui_locale` / `native_language` / `target_language` distinction is assumed, not defined
**Scope:** US5.4 (line 117), FR-031 (line 196), FR-032 (line 197), FR-080 (line 254), SC-002 (line 681), Assumptions 704–705.
**Discrepancy Description & Rationale:** The feature's central label rule turns on three distinct language fields: the interface locale, the learner's native language, and the target language. The document uses all three throughout but never defines them; it only implies `ui_locale` means "interface language" through usage and leaves `native_language`/`target_language` to Feature 001. Because Anki labels are chosen from `native_language` and fall back to `ui_locale`, a fresh reader can easily conflate "native language" with "interface language."
**Recommendation:** Add a one-line definition of each field (or a link to the memory contract) near Key Entities.

### 7. Minor — "mastered errors" conflicts with the `resolved` error status
**Scope:** US3 lines 58 ("active versus mastered errors") and 67 ("`3` active errors and `2` mastered errors"); contrast FR-015 (`resolvedErrors`, line 177) and FR-022 (`wiki.ledger.status.{active,resolved}`, line 184).
**Discrepancy Description & Rationale:** The error status domain is `active` / `resolved`; `mastered` is a *collocation* status (`CollocationStatus = 'learning' | 'mastered'`). Using "mastered errors" for `resolvedErrors` conflates two different enums and will confuse a naive reader about whether `mastered` is a valid error state, especially since the document also uses "mastered collocations" correctly.
**Recommendation:** Use "resolved errors" consistently and reserve "mastered" for collocations.

### 8. Nit — "compa" register is undefined
**Scope:** Line 240 (FR-069: "preserve the product's supportive `compa` register").
**Discrepancy Description & Rationale:** "compa" is the product persona, defined only in `AGENTS.md`/product docs, not here. A new contributor cannot know what tone "compa register" requires from this document.
**Recommendation:** Add a brief gloss ("the friendly-peer 'compa' tone") or link the product/voice guidance.

### 9. Nit — "telemetry" conventionally implies remote analytics
**Scope:** Title (line 1), US3 (lines 56–75); clarified only later at FR-072 (line 246) and Assumption 719.
**Discrepancy Description & Rationale:** A reader with a standard engineering background may read "telemetry" as remote instrumentation/event upload and be surprised that it is a local computed snapshot. The clarification arrives well after the term is first used.
**Recommendation:** Define it at first use: "a locally computed dashboard snapshot; nothing is transmitted."

### 10. Nit — `compareLedgerEntries` is called "existing" without a location
**Scope:** Lines 180 (FR-018) and 362.
**Discrepancy Description & Rationale:** The document locates `selectActiveErrors` (`src/services/promptBuilder.ts`) but not `compareLedgerEntries`, which is described only as "the existing `compareLedgerEntries` order." It is inferable (both live in `promptBuilder`), but not stated.
**Recommendation:** Add the path where the comparator is named.

### 11. Nit — Component contract block elides imports for project types
**Scope:** Lines 491–586 (component contracts), e.g. `MemoryStore`, `SettingsStore`, `SyncStatus`, `DriveNoticeKey`, `DriveErrorI18nKey`, `LocaleKey`, `SelectOption`, `LLMClient`, `LLMClientConfig`, `LLMClientDeps`, `LLMMessage`, `DriveResult`, `DriveTokenInfo`.
**Discrepancy Description & Rationale:** These project-specific types appear in signatures without import lines or definitions. A naive reader can identify some module homes from the `// src/...` comments (e.g. `useSyncBadge.ts`) but cannot resolve the rest (`MemoryStore`, `SettingsStore`, `SelectOption`, the Drive types) from this document.
**Recommendation:** Either add the missing `import type` lines or a short "pre-existing types" note pointing to `src/store/`, `src/types/drive.ts`, and `src/types/ui.ts`.

---

No Blocker was raised: every section of the document is paraphrased above without contradiction, so the document is structurally coherent. The findings are about external references and terminology a fresh reader cannot resolve from this file alone.
