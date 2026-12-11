# Stage 7 — Consolidated Critic Report

**Target**: `specs/004-bilingual-ui/spec.md`
**Range**: Full file, lines 1–682
**Consolidated from**: `design_critic_report.md`, `structural_critic_report.md`, `style_critic_report.md`
**Compiled**: 2026-12-11

---

## Reviewer Status

| Reviewer | Persona | Status | Raw findings |
| --- | --- | --- | --- |
| `egm-design` | Hostile Design Critic | completed | 24 |
| `egm-structural` | Structural Layout Validator | completed | 12 |
| `egm-style` | Technical Copy Editor | completed | 57 |

Total raw findings: 93. After merge: 76 consolidated items.

---

## Severity Counts

| Severity | Count | IDs |
| --- | --- | --- |
| 🔴 Blocker | 9 | C-01 – C-09 |
| 🟡 Major | 39 | C-10 – C-48 |
| 🟢 Nit | 28 | C-49 – C-76 |
| **Total** | **76** | |

---

## Executive Summary

Three defects block the spec from being implementable as written.

1. **The import path can destroy the only durable record (C-02) and cannot persist the import it promises (C-03).** `validateBackup` maps wholesale-absent fields to `repaired`, and `normalizeMemory` returns a fully default memory for `{}`. FR-079 accepts that file after one confirmation, replacing the learner's history with factory defaults. Separately, FR-074 allows import when the load failed, but `runWrite` exits silently when `driveFileId` is null, so FR-080's "exactly one trailing write" is unsatisfiable in that scenario.
2. **The normative contracts name symbols and types that do not exist or cannot express their outcomes (C-04, C-06).** FR-075 requires the "existing `validateAndMigrateMemory`" — no such export exists — while the same document declares it as new and also declares a second validator. `LoadResult.memory` is non-nullable, so it cannot express import rejection. The locale contract also omits the six `ErrorCategory` labels that FR-061 and FR-067 require.
3. **The document fails the Feature Specification Standard at the section level (C-01) and asserts test scenarios its own resolver cannot satisfy (C-05).** No Problem Statement, Goals, Alternatives, or Risks section exists, yet `checklists/requirements.md` records an all-pass gate. Scenario US1.1 requires interface locale `es` while the shipped resolver reads `navigator.languages` and yields `en` under jsdom.

Highest-leverage follow-on fixes: unify the error taxonomy and retry matrix (C-10, C-11), resolve the duplicated language authority across the two stores (C-17) and the unhandled persisted-code failure (C-18), and settle the `mastered`/`resolved`/`active` collision (C-26) before any UI copy is written.

---

## 🔴 Blockers

### C-01 — Mandatory specification sections are absent
* **Source reviewers:** `egm-design` (D1), `egm-structural` (S1, S2, S3)
* **Affected scope:** Whole document; gap between L9 and L11, L627–642, L644–682
* **Description:** The document has no Problem Statement, no Goals/Non-Goals section, no Alternatives Considered, and no Risks & Mitigations. The Feature Specification Standard (`specs/001-second-brain/review/standards/feature-spec-standard.md` L13–24) makes alternatives and risks mandatory and states the spec fails without them. Several consequential choices are recorded with zero comparison: a fourth prompt builder instead of the Written Studio `completeJSON` path; model-assisted debrief extraction vs. manual entry; JSON import/export vs. Drive-only restore; "mastered" vs. a new status; keyless-send advisory vs. hard block; composer restore vs. retry-last-failed. Motivation exists only in per-story "Why this priority" lines (L17, L37, L57, L84, L109).
* **Recommended fix:** Add a Problem Statement, explicit Goals and Non-Goals, an Alternatives table with rejection rationale per alternative, and a Risks section covering data loss, credential exposure, cost, browser-storage limits, Drive quota, and GIS script blocking. Promote `Out of Scope` (L627) to the document-level Non-Goals section (see C-51).

### C-02 — Import classifies empty or foreign-language backups as "repaired" and can wipe or misplace the record
* **Source reviewers:** `egm-design` (D2)
* **Affected scope:** FR-075–FR-079 (L266–270), backup diagnostic mapping (L397–409)
* **Description:** `normalizeMemory` treats a missing or zero `schema_version` as a repairable field and always returns a fully default memory; `loadMemory` never returns null. The spec maps `repaired_field` and `dropped_entries` to `repaired` (L409) and FR-079 permits importing repaired backups. A file such as `{}` or `{"foo":1}` is therefore accepted after one confirmation and replaces the active record with factory defaults. FR-076 only rejects empty/non-JSON/non-object/invalid-version inputs, so this path is unmitigated. The same gap breaches per-language isolation: `normalizeMemory` only rejects a mismatch when `target_language.code` is a non-empty string, so a backup with a missing target code is repaired to the active language and its ledger is imported into the wrong file.
* **Recommended fix:** Require structural presence of `schema_version`, `language_config.target_language.code`, and the six top-level fields before accepting; map wholesale absence to `invalid_shape`; reject rather than repair any backup whose target code cannot be positively matched to the active language; limit `repaired` to documented field-level repairs.

### C-03 — Import after a failed load can never be persisted, contradicting FR-080
* **Source reviewers:** `egm-design` (D3)
* **Affected scope:** FR-074 (L265), FR-080 (L271)
* **Description:** FR-074 deliberately allows import when the current memory is null after a failed load. A failed load leaves `driveFileId` null, and `runWrite` returns silently before setting `syncStatus` when the file id is null. `replaceMemory` → `scheduleSync` → `runWrite` therefore performs zero writes, leaves `pending` stranded and `isDirty` true, and leaves the badge at its previous state. FR-080's "exactly one debounced save" and "exactly one trailing write MUST carry the imported record" are unsatisfiable in the exact scenario the spec names. No requirement covers the failure, notice, or recovery.
* **Recommended fix:** Either disable import while the Drive file identity is unknown and state that, or require `replaceMemory` to re-run discovery/create before scheduling. Add an edge case: "import while the Drive file identity is unknown."

### C-04 — FR-075 names a validator that does not exist; two validators are specified for one job
* **Source reviewers:** `egm-design` (D16), `egm-style` (B4, N51)
* **Affected scope:** FR-075 (L266), contract additions (L383–389), backup adapter (L391–410)
* **Description:** FR-075 says "the existing `validateAndMigrateMemory` pipeline," but `src/services/memoryValidator.ts` exports only `parseMemoryJson`, `normalizeMemory`, and `loadMemory`. The same document introduces `validateAndMigrateMemory` as new at L384. Feature 003's research explicitly rejected such a wrapper as "a third name for the same call." The contract separately defines `validateBackup` returning `BackupValidation`, so one job has two entry points while L266 forbids a "parallel validator." `LoadResult.memory` is non-nullable, so a `LoadResult`-returning validator cannot express the rejection outcome FR-076 requires. In parallel, `serializeMemoryBackup` and `backupFileName` duplicate `serializeMemoryForDrive` and `memoryFileName`, including the language-code guard; L408's "reuses the strict six-field serialization" names no function and is therefore unverifiable.
* **Recommended fix:** Keep one validator (`validateBackup`) and call `loadMemory`, `serializeMemoryForDrive`, and `memoryFileName` directly, or relocate the pure helpers to a neutral module. Delete the three new declarations and cite the reused function names. If a wrapper is genuinely wanted, record it as an explicit amendment to Feature 003.

### C-05 — First-run interface locale is not deterministic and contradicts the shipped resolver
* **Source reviewers:** `egm-design` (D10), `egm-style` (B3)
* **Affected scope:** US1 Scenario 1 (L23), Assumptions (L666)
* **Description:** L23 asserts that with no saved preferences the interface locale is `es`. L666 says the default "follows Feature 001's resolver." `createInitialSettingsState` seeds the locale through `resolveUiLocale` with `browser: navigator.languages`, so an English-preferring browser yields `en`. Under jsdom the default is typically `en-US`, so the scenario fails deterministically in the test harness the spec relies on. The two statements produce different outcomes and neither names the browser-preference condition.
* **Recommended fix:** Either remove the browser input from the default and record that as an alternative, or rewrite the scenario as "no saved preferences and a stub browser list yielding no supported locale → `es`." Add a second scenario for "no saved preferences and an `en`-preferring browser → `en`."

### C-06 — Required translated category labels are absent from the normative key tree
* **Source reviewers:** `egm-style` (B5)
* **Affected scope:** FR-061 (L249), FR-067 (L258), Locale Key Contract (L429–611, specifically L488, L514–546)
* **Description:** FR-067 requires each ledger row to show a category label and FR-061 requires the debrief preview to show a category. `ErrorCategory` has six values (`grammar`, `lexis`, `pronunciation`, `register`, `orthography`, `pragmatics`), but the key tree defines only `studio.tier.{grammar,naturalness,domain_precision}`. There is no `wiki.ledger.category.*` or `voice.debrief.category.*` namespace. Because FR-087 declares the tree normative and FR-089 requires parity over every new key, the requirement cannot be satisfied without editing the contract.
* **Recommended fix:** Add a shared `category.*` namespace covering all six `ErrorCategory` values, or a `wiki.ledger.category.*` plus `voice.debrief.category.*` pair, and reference it from FR-061 and FR-067.

### C-07 — FR-057 "character-free empty state" is unimplementable
* **Source reviewers:** `egm-structural` (S12), `egm-style` (B1)
* **Affected scope:** FR-057 (L245)
* **Description:** "A translated character-free empty state" has no defined meaning (character-count display, empty-string state, or character limit). No acceptance scenario uses the term; L95 and L159 describe only a disabled analyze action. The requirement cannot be implemented or verified.
* **Recommended fix:** Reword to name the intended states explicitly, for example: "when the trimmed transcript is empty, show `voice.debrief.emptyTranscript` as placeholder copy and disable the analyze action."

### C-08 — US3 Independent Test asserts two mutually exclusive outcomes
* **Source reviewers:** `egm-style` (B2)
* **Affected scope:** US3 Independent Test (L59)
* **Description:** One sentence states the stub returns "two memory updates" and then requires "exactly one memory update is applied." Either `applyTurnUpdates` is called once with two payload items, or two updates are applied. FR-040 (L225) and scenario L66 use the call-count meaning. The test cannot pass under a single reading because the sentence conflates payload items with calls.
* **Recommended fix:** Rewrite as: "the stub returns one grammar, one naturalness, and one domain-precision correction plus a `memory_updates` payload containing two updates; verify `applyTurnUpdates` is called exactly once with that payload."

### C-09 — FR-023 "browser session only" contradicts the page-lifetime rule
* **Source reviewers:** `egm-style` (B6)
* **Affected scope:** FR-023 (L205), FR-028 (L210), Assumptions (L678)
* **Description:** FR-023 mandates help text saying the key "stays in this browser session only." "Browser session" denotes `sessionStorage` semantics — survives reloads, dies with the tab — which contradicts FR-028 ("the API key MUST be empty" after reload) and Feature 003 FR-026 ("in-memory only for the lifetime of the page"). The user-facing promise and the tested behaviour disagree.
* **Recommended fix:** Change the help text requirement to "stays in memory for this page only and is cleared on reload or tab close," and add the exact copy expectation to the locale contract.

---

## 🟡 Major

### C-10 — Model error taxonomy is too coarse for the retry table
* **Source reviewers:** `egm-design` (D4)
* **Affected scope:** FR-045 (L230), error-to-action table (L414–427), edge case L140
* **Description:** `mapHttpStatus` maps 401/403 → `AUTH_ERROR`, 429 → `RATE_LIMIT`, 408/504 → `TIMEOUT_ERROR`, and every other non-2xx status → `NETWORK_ERROR`. A 400 from a bad model name, malformed request, or context overflow, and a 404 from a wrong path, all surface as `NETWORK_ERROR`, which the table says must offer Retry. L169 explicitly puts truncation out of scope, guaranteeing context-overflow 400s. Retry can never succeed and the "check your connection" copy is wrong.
* **Recommended fix:** Add a non-retryable `BAD_REQUEST`/`INVALID_CONFIG` code (or forbid retry for `NETWORK_ERROR` with status 400/404), record it as an explicit amendment to Feature 002, and add a context-overflow edge case.

### C-11 — Retry policy contradicts itself across FR-045, scenario, and mapping table
* **Source reviewers:** `egm-style` (M8)
* **Affected scope:** FR-045 (L230), US3 Scenario 12 (L74), mapping table (L416, L420)
* **Description:** FR-045 offers retry only for `RATE_LIMIT`, `NETWORK_ERROR`, and `TIMEOUT_ERROR`, and for `INVALID_LLM_JSON` states only "MUST NOT show raw model output." The table assigns `INVALID_LLM_JSON` the action "Retry; no raw output" and `AUTH_ERROR` "retry after fixing the key," implying an affordance FR-045 does not grant. Three retry matrices exist for five error codes.
* **Recommended fix:** Make the table the single source of truth, delete the duplicated action clauses in FR-045, and state explicitly which codes are retryable.

### C-12 — Retry state machine is self-contradictory and the declared state type cannot express it
* **Source reviewers:** `egm-design` (D8), `egm-style` (M10)
* **Affected scope:** FR-040 (L225), FR-046 (L231), FR-047 (L232), `StudioRequestState` (L339–342), SC-004 (L651)
* **Description:** FR-040 appends the learner turn only on success; FR-046 restores the failed text to the composer; FR-047 offers a retry that re-sends "the last failed message without duplicating the learner turn." With the text back in the composer, a retry action is redundant, and pressing both produces the duplicate turn SC-004 forbids. The text never says whether the failed message also exists in the thread, so "last failed message" is undefined. `StudioRequestState.failed` carries only `errorKey` and `requestId`, so the normative type cannot hold the retry payload.
* **Recommended fix:** Choose one recovery model (composer restore or threaded failed turn plus retry), state exactly when the composer is cleared, and add the failed payload field to `StudioRequestState` if retry is kept.

### C-13 — No transport-security requirement for the user-supplied `baseUrl`
* **Source reviewers:** `egm-design` (D5)
* **Affected scope:** FR-022/FR-026 (L204, L208), FR-037/FR-038 (L222–223), Out of Scope (L639)
* **Description:** Validation for `baseUrl` is only "non-empty." Nothing requires `https:`, rejects `http:`, or warns for non-localhost plaintext. The API key is sent as a Bearer header and every learner turn plus the compiled system prompt goes to that endpoint, so a hostile or typo'd `http://` endpoint leaks both credential and personal writing, contradicting User Story 2's privacy rationale (L37). There is no consent requirement that learner text leaves the browser, and no trim/normalize rule on save.
* **Recommended fix:** Require `https:` except `http://localhost`, reject other schemes with a translated inline error, require trimming on save for `baseUrl` and `model`, and state that the endpoint receives learner content and the credential.

### C-14 — Sync badge cannot represent pending changes and reports stale success
* **Source reviewers:** `egm-design` (D6)
* **Affected scope:** FR-013 (L192), FR-021 (L200)
* **Description:** `scheduleSync` sets only `isDirty: true`; `syncStatus` is untouched until the debounce timer fires and `runWrite` sets `syncing`. After a successful save the badge reads `saved`; the learner sends another turn and for the full 1.5 s debounce the badge still says "Saved to Drive" while unsaved content exists. FR-021 defines `idle` as "no changes are pending," but the store's `idle` does not mean that and `isDirty` — the only truthful signal — is never named. `error` also conflates load and save failures, so "We couldn't save" appears after a failed load.
* **Recommended fix:** Define the badge derivation explicitly, for example `isDirty && !inFlight → syncing` or an added `pending` presentation state; stop describing `idle` as "no pending changes"; distinguish load `error` from save `error` in the copy or the state.

### C-15 — Model client is frozen at construction, so "use the configured `llmConfig`" breaks after a Settings save
* **Source reviewers:** `egm-design` (D7)
* **Affected scope:** FR-038 (L223), `AppShellProps.createClient` (L314)
* **Description:** `createLLMClient` validates and `Object.freeze`s the config at creation. If the shell memoizes a client, as the natural reading of `createClient: (config) => LLMClient` implies, then editing `baseUrl`, `model`, `apiKey`, or `timeoutMs` and returning to the still-mounted Written Studio keeps sending to the old endpoint with old credentials. The spec never states the client lifecycle.
* **Recommended fix:** Require each send to read current `llmConfig` and construct or refresh the client, and add a scenario: "save a new model, send again, the request body contains the new model."

### C-16 — "Exactly one call" guarantees are unenforceable as written
* **Source reviewers:** `egm-design` (D9)
* **Affected scope:** Scenarios L19, L23–27; FR-004 (L180), FR-007 (L183), FR-036 (L221), FR-051 (L239), FR-058 (L246); SC-006/SC-007 (L653–654)
* **Description:** The spec asserts "exactly one memory load," "`buildWrittenStudioPrompt` called once," "exactly one chat request," and similar, without distinguishing a call from a request that reaches the port. Under React 19 `StrictMode` mount effects run twice; the store dedupes same-language loads but a duplicate service call still occurs unless the shell has an explicit one-shot guard that the spec does not require. Builders invoked during render are called on every render, so the test can only pass if the builder is called at send time, which the spec never states.
* **Recommended fix:** State idempotency at the behavior boundary ("at most one load reaches the Drive boundary per resolved language; at most one network request per send"), define the startup guard, and stop constraining render-phase builder invocation counts.

### C-17 — Target-language authority is duplicated across two stores with no synchronization contract
* **Source reviewers:** `egm-design` (D11)
* **Affected scope:** FR-004 (L180), FR-007 (L183), `AppShellProps.memoryStore` (L309)
* **Description:** `useSettingsStore.activeTargetLang` is the persisted preference; `useMemoryStore.activeTargetLang` is the in-memory active record. Both are exposed and both are used by requirements: FR-004 reads settings, while wiki import and `replaceMemory` rely on the store copy. Feature 003 provides an `onLanguageLoaded` callback to publish one to the other, but the singleton is constructed with no callback and this spec never mentions the callback, the publish direction, or which store wins on divergence. On first run settings stays null while the memory store becomes `en-US`.
* **Recommended fix:** Declare one authoritative source, describe the publication mechanism (or require the shell to persist the resolved language), and add a divergence scenario.

### C-18 — Invalid persisted target-language codes are unhandled and can strand startup
* **Source reviewers:** `egm-design` (D12)
* **Affected scope:** FR-004 (L180), FR-006 (L182), FR-007 (L183)
* **Description:** FR-006 validates only codes entered through the custom-language control. A code restored from `localStorage` — corrupt, hand-edited, or from an older version — passes straight to `loadLanguageMemory`, which only checks non-empty. With a Drive session, `findOrCreateMemoryFile` calls `assertLanguageCode` and throws a `TypeError` instead of returning a `DriveResult`; the store does not catch it, so the startup promise rejects, `memory` stays null at `syncStatus: 'syncing'`, and no view can recover. The edge-case list omits "persisted target language invalid."
* **Recommended fix:** Validate the persisted code at startup with the same guard, fall back to `en-US` with a translated notice, and require the shell to handle a rejected `loadLanguageMemory`.

### C-19 — i18n instance lifecycle and provider are absent from the component contract
* **Source reviewers:** `egm-design` (D13)
* **Affected scope:** FR-008/FR-010 (L184–186), Component boundaries (L304–325)
* **Description:** The spec requires `i18next.changeLanguage()` and universal re-render, but `AppShellProps` exposes no i18n instance or port and nothing states who creates the instance, how it is provided, or that `react-i18next` is wired. `createI18n` builds a bare `createInstance()` without `initReactI18next`, and `main.tsx` renders `App` with no `I18nextProvider`. Two consequences: the shell binds to a module singleton, so a language change in one test leaks into the next and contradicts "independently testable" (L323); and the owner of the language-switch path is undeclared.
* **Recommended fix:** Add the i18n instance to the injected surface or explicitly declare the module singleton plus a documented test reset, and state the provider/initialization requirement including `initReactI18next`.

### C-20 — Load diagnostics are never rendered, so repaired or dropped data is silently discarded
* **Source reviewers:** `egm-design` (D14)
* **Affected scope:** FR-011 (L187), edge case L156, Locale Key Contract `memory.notices.*` (L601–609)
* **Description:** The store exposes `diagnostics`, and Feature 001 User Story 2 requires a non-blocking notice when defaults are applied. This presentation-layer spec never requires any view to consume `diagnostics` or `memory.notices.repaired/dropped/genericPreset`; the only consumer of `memory.notices.*` is the import flow. A Drive load that dropped ten malformed ledger entries shows nothing.
* **Recommended fix:** Add a requirement that the shell or wiki surface load diagnostics through `memory.notices.*` with interpolation, and add a scenario for "load returns repaired or dropped diagnostics."

### C-21 — Wiki ordering duplicates the prompt compiler's comparator because it is not exported
* **Source reviewers:** `egm-design` (D15), `egm-style` (N55)
* **Affected scope:** FR-066 (L257)
* **Description:** `compareActiveErrors` is module-private and `selectActiveErrors` filters to `active` and caps at five. FR-066 requires the wiki to sort the whole ledger "using the same deterministic order as the prompt compiler," so the wiki must reimplement the comparator with no test binding the two. L257 also implies the wiki inherits the active-only filter and cap, which it must not.
* **Recommended fix:** Export a shared comparator or `sortLedger(entries)` consumed by both `selectActiveErrors` and the wiki, and state that only the comparator is shared — not the filter or the cap.

### C-22 — New store actions silently amend Feature 003 and are missing from the shell's typed props
* **Source reviewers:** `egm-design` (D17)
* **Affected scope:** L302, L321–325, FR-082–FR-086 (L276–280), `MemoryUiActions` (L363–372), `AppShellProps.memoryStore` (L309)
* **Description:** The spec says Features 001–003 "fix the data and service boundaries" and that the store lifecycle is reused verbatim (L679), then adds `setErrorStatus`, `removeError`, and `replaceMemory`. `AppShellProps.memoryStore` is typed as `MemoryStore`, whose Feature 003 definition does not include those actions. The same unacknowledged-amendment pattern applies to `buildVoiceDebriefPrompt` against Feature 002 FR-001 ("exactly two pure prompt builders").
* **Recommended fix:** Record the amendments explicitly, publish the updated store action surface (or an intersection type used by the shell), and add a cross-feature note so the implementation does not fork the store type.

### C-23 — Success criteria are partly unmeasurable and the audit cannot prove the claim
* **Source reviewers:** `egm-design` (D18), `egm-style` (M13, M21)
* **Affected scope:** SC-001 (L648), SC-003 (L650), SC-012 (L659), FR-092 (L289), closing statement (L682)
* **Description:** SC-001 claims a source audit finds zero shipped user-facing literals, but `noLiteralAudit` only searches for known dictionary sentences, so a new hardcoded `"Send"` or `"Try again"` passes. SC-003 ("at most three interactions") leaves "interactions" undefined and "usable before configuration" subjective, yet L682 claims all metrics are automated. SC-012 requires an accessibility engine; neither `jest-axe` nor `axe-core` is a dependency and no requirement adds one. SC-001 measures only `src/components/` while FR-092 requires components, stores, and services, so a green gate would not prove FR-092.
* **Recommended fix:** Either narrow SC-001 to the achievable guarantee or specify a real literal detector (JSX text-node and attribute allowlist); replace SC-003 with an automated reachability check; name and add the a11y tooling; align SC-001's scope with FR-092.

### C-24 — Locale-key audit does not read the dictionaries and the contract adds roughly 200 hand-maintained keys
* **Source reviewers:** `egm-design` (D19)
* **Affected scope:** FR-087–FR-089 (L284–286), Locale Key Contract (L429–611)
* **Description:** FR-088 claims a dictionary-only key addition will "fail the type-level audit." The existing test does not read either dictionary; it asserts `LocaleKey` equals a hardcoded 28-member union and `expect(LOCALE_KEYS).toHaveLength(28)`. Adding this key tree requires editing both the union and the count, and a dictionary-only addition fails nothing. The hand-maintained third copy of ~200 key strings is an ongoing drift source.
* **Recommended fix:** Extend the audit to compare flattened `en.json` and `es.json` leaves against `LOCALE_KEYS` and remove the length pin, or derive the key union from the dictionaries and delete the manual list.

### C-25 — Cost and quota ceiling is unbounded by design with no risk disclosure
* **Source reviewers:** `egm-design` (D20)
* **Affected scope:** FR-034–FR-036 (L219–221), edge case L169, Out of Scope (L639)
* **Description:** Every Written Studio turn resends the full system prompt plus the entire growing transcript; every debrief sends the entire pasted transcript as one message; truncation is explicitly out of scope. On a BYO-key product the learner pays per turn and cost grows quadratically per session, while a long transcript deterministically overflows context and is then mislabeled `NETWORK_ERROR` with a Retry action. FR-048 discards results on language switch but does not abort in-flight fetches, so abandoned requests still consume quota.
* **Recommended fix:** Define a turn or token budget (for example, keep the last N turns), abort in-flight requests on target-language switch, and add cost and context-overflow to the Risks section from C-01.

### C-26 — "mastered" / "resolved" / "active" terminology collides across entities
* **Source reviewers:** `egm-style` (M7)
* **Affected scope:** US5 narrative (L107), FR-068 (L259), Locale Key Contract (L524–525, L532), Assumptions (L672), edge case L147
* **Description:** L107 says the learner "marks resolved errors as mastered," while L116 says an `active` entry becomes `resolved` when mastered. L259 demands a "mark mastered" action, but the keys are `markResolved`/`markActive`, the reverse action is called "reactivate," and L147 says "marking one active restores it." `mastered` is also the persisted value of `CollocationStatus` (L532), so one word denotes two statuses on two entities. L107 and L116 cannot both be true.
* **Recommended fix:** Use `resolved`/`active` for ledger status and reserve `mastered` for collocations. Rewrite L107, FR-068, and the `markResolved`/`markActive` labels and help copy.

### C-27 — Store action contract is non-deterministic and the prose contradicts the signatures
* **Source reviewers:** `egm-style` (M9, M16)
* **Affected scope:** FR-083 (L277), FR-084 (L278), store-action bullet (L372), signatures (L365–367)
* **Description:** FR-083 requires an unknown identifier or invalid status to be "a no-op or a `TypeError`" — a MUST admitting two mutually exclusive observable outcomes, which cannot be tested. FR-084 then fixes unknown identifiers as a no-op, contradicting FR-083 for the same input. L372 states that `setErrorStatus` and `removeError` "accept only the active language's loaded record," but both take `id: string` and resolve the record from store state, adding a fourth no-op/throw regime.
* **Recommended fix:** Assign exactly one behavior per input class (unknown id, invalid status, no loaded record), remove the ambiguity, and rewrite L372 to describe the declared signatures.

### C-28 — Disjunctive rendering requirements are unverifiable
* **Source reviewers:** `egm-style` (M11)
* **Affected scope:** FR-011 (L187), FR-081 (L272), edge case L156
* **Description:** "MUST render a translated loading, error, or empty state" and "MUST show translated error or empty states" each permit several different renderings under one MUST, so no acceptance test can select the expected output.
* **Recommended fix:** Name the condition that selects each state: load pending → loading, load failed → error, zero records → empty, memory null after failure → error with retry.

### C-29 — "Standard desktop and narrow viewport widths" is undefined
* **Source reviewers:** `egm-style` (M12), `egm-design` (D18, FR-098 clause)
* **Affected scope:** FR-098 (L298)
* **Description:** The requirement references no defined constant or document, and "usable" is not measurable. Only the second clause ("primary actions MUST NOT become unreachable or overlap") is testable.
* **Recommended fix:** State numeric breakpoints (for example 1280×800 and 375×667) and an observable pass condition per breakpoint.

### C-30 — "Very long transcript" edge case is subjective despite the deterministic preamble
* **Source reviewers:** `egm-style` (M14)
* **Affected scope:** Edge case L169, preamble L134
* **Description:** The section preamble requires deterministic handling, but this case's outcome is "the view remains usable; no client-side crash." Only "no crash and no unhandled rejection" is testable.
* **Recommended fix:** Keep the measurable bound (no crash, no unhandled rejection, composer remains interactive) and drop "usable," or state the token/turn cap from C-25.

### C-31 — Store-wiring ownership is contradictory
* **Source reviewers:** `egm-style` (M15)
* **Affected scope:** Component boundaries L321, L323; FR-012 (L188)
* **Description:** "`AppShell` … is the only component that wires stores to views" (L321) conflicts with views that "accept optional injected ports with defaults that delegate to the real stores and services" (L323) and with FR-012 permitting every view to "call the existing stores and services." "Wires" is never defined, so the constraint cannot be enforced or tested.
* **Recommended fix:** Define the boundary precisely: either views select from stores directly (and L321 narrows to composition only), or views receive every store value through props and the defaults live in `AppShell`. Then align FR-012.

### C-32 — Interface-locale authority contradicts Feature 001
* **Source reviewers:** `egm-style` (M17)
* **Affected scope:** Assumptions L667, FR-009 (L185)
* **Description:** L667 declares the settings store authoritative and says this feature does not rewrite the record's `ui_locale`. Feature 001 FR-031 states that the loaded record's supported `ui_locale` wins and updates the cached value. FR-009's prohibition on reloading memory during a locale change also conflicts with 001's post-load reconciliation. Two specs assign authority to different stores and neither names the reconciliation step.
* **Recommended fix:** State the precedence rule explicitly (settings wins at startup, record value is adopted only on first load when no preference exists) and reference Feature 001 FR-031 by number.

### C-33 — Optional import contradicts a mandatory acceptance scenario
* **Source reviewers:** `egm-style` (M18)
* **Affected scope:** FR-079 (L270), US5 Scenario 14 (L128)
* **Description:** FR-079 says a repaired backup "MAY be imported," while the scenario states that when it is imported the repaired memory is applied. The normative keyword and the acceptance behaviour disagree about whether repaired import is an obligation.
* **Recommended fix:** Change FR-079 to MUST once C-02 restricts what counts as repairable, so the acceptance scenario and the requirement agree.

### C-34 — FR-064 imports rules that have no debrief analogue
* **Source reviewers:** `egm-style` (M19)
* **Affected scope:** FR-064 (L252)
* **Description:** The requirement makes debrief handling follow FR-044 through FR-048 and FR-050. That range includes FR-046 (restore the message to the composer) and FR-047 (retry de-duplication). The debrief has no composer and no learner turn, so the reference is either a no-op or imposes an undefined "debrief composer."
* **Recommended fix:** Cite the specific requirements that apply (`FR-044`, `FR-045`, `FR-048`, `FR-050`) and state the debrief equivalents for busy state and error banners.

### C-35 — Diagnostic mapping misclassifies non-repair conditions and omits one defined code
* **Source reviewers:** `egm-design` (D23), `egm-style` (M20)
* **Affected scope:** Backup adapter mapping (L409)
* **Description:** `same_language_pair` is a non-blocking warning, not a repair, but maps to `repaired`, so FR-079 tells the learner "repairs occurred" for a valid backup. `ui_locale_fallback` is not user-visible and, because `ctx.uiLocale` comes from the wiki, import can silently rewrite the record's `ui_locale` to the fallback `es` while the interface is English. The fatal list also omits `invalid_target_language_code` (Feature 001 FR-017), yet the parenthetical reads as exhaustive.
* **Recommended fix:** Map `same_language_pair` to `valid`; drop or explicitly handle `ui_locale_fallback` and state which `ui_locale` and `native_language` values an import may change; add `invalid_target_language_code` to the fatal set.

### C-36 — FR-006 grammar is underspecified and duplicates the adapter's private guard
* **Source reviewers:** `egm-design` (D21), `egm-style` (M22)
* **Affected scope:** FR-006 (L182), FR-093 (L290), Scenario L28
* **Description:** The character rule restates the `LANGUAGE_CODE` regex already used by `googleDrive` and `memoryCache`, creating a third copy. The rule also leaves case normalization (`pt-br` vs `pt-BR`) and consecutive hyphens (`pt--BR`) unspecified; both change the resolved preset and the backup file name. Scenario L28 covers only slash, space, leading hyphen, and empty string.
* **Recommended fix:** Export one shared validator and cite it. Specify case normalization and consecutive-hyphen rejection, and add both to the scenario.

### C-37 — "Badge or its adjacent banner" leaves the surface optional
* **Source reviewers:** `egm-style` (M23)
* **Affected scope:** FR-014 (L193), US2 Scenario 6 (L48)
* **Description:** "The badge or its adjacent banner MUST resolve that key" permits two layouts under one MUST, and the acceptance scenario repeats the disjunction. Deterministic UI acceptance needs one named surface per error class.
* **Recommended fix:** Assign each error class to exactly one surface (for example, badge state plus a banner region below the top bar) and update FR-014 and US2.6.

### C-38 — `domain_context` commit trigger is unspecified and its draft state is unmodelled
* **Source reviewers:** `egm-style` (M24)
* **Affected scope:** FR-032 (L218), US3 Scenario 2 (L64)
* **Description:** "Call `updatePedagogyConfig` on blur or explicit confirmation" allows either behaviour, and L64 asserts only "When the change is confirmed" without defining confirmation for a text input. "Editing `domain_context` MUST update the local draft" introduces a draft state that no type models; `SettingsDraft` covers settings only.
* **Recommended fix:** Choose one trigger (blur plus explicit Save, or Enter), add the pedagogy draft to the view state contract, and define "confirmed" in the scenario.

### C-39 — FR-030 "help context" is unparsable
* **Source reviewers:** `egm-style` (M25)
* **Affected scope:** FR-030 (L212)
* **Description:** "Settings MUST show the five model error messages' help context" states no defined object, location, or trigger. The prohibition half is clear; the obligation half cannot be implemented.
* **Recommended fix:** State exactly what is displayed: "Settings MUST render the five `llm.errors.*` help strings as non-blocking reference text under the model section, without provider names, raw status text, or example secrets."

### C-40 — "Shortcut" denotes two different navigation targets
* **Source reviewers:** `egm-style` (M26)
* **Affected scope:** FR-026 (L208) vs FR-039 (L224), FR-045 (L230), L46, L71–73
* **Description:** Everywhere except FR-026, "Settings shortcut" means a control that opens the Settings view. FR-026 requires "a shortcut back to the affected fields," that is, navigation within Settings, using the same noun. FR-026 also has no acceptance scenario in US2.
* **Recommended fix:** Rename the FR-026 affordance ("focus link to the field") and add an acceptance scenario for the incomplete-configuration warning.

### C-41 — Prohibitions use lowercase "may" instead of MUST NOT
* **Source reviewers:** `egm-style` (M27)
* **Affected scope:** FR-020 (L199), FR-046 (L231), FR-075 (L266), FR-086 (L280), FR-089 (L286), contracts preamble (L302)
* **Description:** Six prohibitions use "may," which RFC 2119 defines as a permission keyword, in a document that otherwise uses uppercase MUST/MUST NOT. Test authors can read these as optional and skip the required negative tests.
* **Recommended fix:** Replace every prohibition "may" with "MUST NOT" and re-check the preamble sentence at L302 for the same ambiguity.

### C-42 — One concept, four names for the interface language
* **Source reviewers:** `egm-style` (M28)
* **Affected scope:** US1 narrative (L15), FR-008–FR-009 (L184–185), Locale Key Contract (L453), Key Entities (L623), Assumptions (L667)
* **Description:** The same selector choice appears as "interface language," "interface locale," `topbar.uiLocale`, and `ui_locale`, plus "interface choice." `ui_locale` also names the persisted record field, so the same token denotes the preference and a memory field.
* **Recommended fix:** Standardize on "interface locale" for the preference and reserve `ui_locale` for the memory record field, with an explicit one-line equivalence note in Key Entities.

### C-43 — Five nouns for one feedback surface
* **Source reviewers:** `egm-style` (M29)
* **Affected scope:** L71, L72, L128, L140, L224, L230, L270, L409, L652
* **Description:** The same UI element is called an "advisory," a "configuration warning," an "incomplete-configuration banner," a "banner," and a "notice." A reader cannot tell whether these are distinct components, and implementers will build overlapping ones. `ErrorBanner` (L324) and FR-030 imply "banner" is canonical.
* **Recommended fix:** Choose "banner" for blocking and error surfaces and "notice" or "status message" for non-blocking confirmations, then apply the terms consistently across requirements, scenarios, and the key tree.

### C-44 — `VoiceDebrief` entity contradicts the `DebriefPreview` type
* **Source reviewers:** `egm-style` (M30)
* **Affected scope:** Key Entities L619, View state contracts L348–350
* **Description:** The entity is "the pasted transcript plus the validated `MemoryUpdates` preview," but `DebriefPreview` contains only `updates: MemoryUpdates`. Either the entity sentence is wrong or the type is missing the transcript field, and FR-065's clearing rule depends on which is true.
* **Recommended fix:** Add `transcript: string` to `DebriefPreview` (or drop it from the entity sentence) and state that clearing resets both fields.

### C-45 — "Immutably" is misused for removal and replacement
* **Source reviewers:** `egm-style` (M31)
* **Affected scope:** US5 Scenario 5 (L119), FR-069 (L260), FR-080 (L271)
* **Description:** "The entry is removed immutably," "remove exactly that entry immutably," and "replace the active record immutably" describe deletions as immutable. Immutability is a property of how an update is produced. The precise phrasing already exists at L277 and L625 ("leave the input memory unmutated"), so the testable property is left unstated here.
* **Recommended fix:** Use "without mutating the input record" in all three places.

### C-46 — No architecture section or data-flow narrative
* **Source reviewers:** `egm-structural` (S4)
* **Affected scope:** `### Normative UI Contracts` (L300–611)
* **Description:** The standard calls for a Proposed Architecture covering component layout, data flows, and ecosystem integration. The contract blocks supply component layout and integration, but the section is not presented as architecture and contains no data-flow narrative (memory → prompt builder → LLM client → validator → UI/store). Architecture is discoverable only by reading an appendix.
* **Recommended fix:** Add a short Proposed Architecture section with a numbered data-flow narrative and a component tree, and link it to the contract blocks.

### C-47 — Normative UI Contracts is misplaced and the checklist description is false
* **Source reviewers:** `egm-structural` (S5)
* **Affected scope:** L300–611, between FR (L173) and Key Entities (L613)
* **Description:** The project template orders Key Entities immediately after Functional Requirements. The contracts appendix is inserted between them, displacing Key Entities and forcing readers through roughly 310 lines of TS/JSON before reaching it. It is not at the end of the document, so the checklist description of it as "an appendix to the behavioural requirements" is structurally false.
* **Recommended fix:** Move the contract appendix after Key Entities (or to a separate `contracts.md` referenced from Requirements) and correct the checklist wording.

### C-48 — Requirements checklist asserts criteria the body contradicts
* **Source reviewers:** `egm-structural` (S6, S7, S8, S9)
* **Affected scope:** `checklists/requirements.md` L9, L11, L12, L19, L30, L38, L44–45; spec SC-001, SC-011, SC-015
* **Description:** The checklist marks all items complete and records an all-pass iteration while the body lacks Alternatives and Risks, has no Problem Statement or Goals, names React 19 / TypeScript strict / Tailwind v4 and ships `tsx`/`ts` fences plus concrete APIs, and includes success criteria that name `src/components/`, locale key mechanics, and lint. Four separate `[x]` entries are objectively false, so the gate described at checklist L34 is bypassed.
* **Recommended fix:** Re-run the checklist honestly, mark the four failing items unchecked with justification, and either remove the implementation detail from the success criteria or record an approved deviation.

---

## 🟢 Nits

### C-49 — Export failure feedback cannot be expressed through the download port
* **Source reviewers:** `egm-design` (D22)
* **Affected scope:** FR-072–FR-073 (L263–264), `AppShellProps.downloadBackup` (L316), backup adapter note (L410)
* **Description:** `downloadBackup: (fileName, content) => void` has no failure channel, yet FR-073 requires translated success or failure feedback. Blob URL cleanup is also unspecified.
* **Recommended fix:** Return a result or `Promise` from the port, or state that only synchronous throws count as failure, and require `URL.revokeObjectURL` cleanup.

### C-50 — OAuth consent denial has no distinct classification
* **Source reviewers:** `egm-design` (D24)
* **Affected scope:** FR-019 (L198), US2 Scenario 6 (L48), mapping table (L423–427)
* **Description:** A user closing or denying the consent popup maps to `DRIVE_API_ERROR` → "Drive rejected the operation. Retry or check the file," which is misleading for an intentional cancel and offers no guidance.
* **Recommended fix:** Add a `drive.errors.consentDenied` key with neutral copy, or document that denial presents as the generic API error.

### C-51 — "Out of Scope" is nested under Requirements and is the only Non-Goals content
* **Source reviewers:** `egm-structural` (S10)
* **Affected scope:** L627
* **Description:** The template has no Out of Scope section under Requirements; scope exclusion is a document-level statement. It sits between Key Entities and Success Criteria.
* **Recommended fix:** Promote it to a top-level `## Non-Goals` section and cross-link it from the Goals section added in C-01.

### C-52 — Duplicate H4 headings for the memory-store action contract
* **Source reviewers:** `egm-structural` (S11)
* **Affected scope:** L274 (`#### G. Minimum memory-store support actions`), L361 (`#### Memory-store support actions`)
* **Description:** Two H4 headings describe the same `setErrorStatus` / `removeError` / `replaceMemory` contract, creating two normative locations and inviting drift.
* **Recommended fix:** Keep the requirement group as normative and reduce L361 to a "see FR-082–FR-086" reference inside the contract block.

### C-53 — Undefined jargon "chrome"
* **Source reviewers:** `egm-style` (N32)
* **Affected scope:** L19, L25, L142, L186, L649
* **Description:** "Chrome string" and "chrome copy" are informal terms never defined in Key Entities or Assumptions.
* **Recommended fix:** Replace with "interface copy," the term already used at L290 and L667.

### C-54 — Marketing phrasing in narrative and rationale lines
* **Source reviewers:** `egm-style` (N33)
* **Affected scope:** L37, L84, L109
* **Description:** "Would violate the product's privacy guarantee" is a legal claim; "it completes the product's promise of practising anywhere" is promotional and uses British spelling while the rest of the document uses `-ize`; "the only durable learning record" is an unverified supremacy claim.
* **Recommended fix:** Replace with the testable statements (storage prohibition, feature completeness, the record is not persisted elsewhere) and normalize spelling.

### C-55 — Vague ordering summary in the user story
* **Source reviewers:** `egm-style` (N34)
* **Affected scope:** L107
* **Description:** "Ordered by frequency and recency" omits the `id` tie-break that L115 and FR-066 specify exactly.
* **Recommended fix:** Use the normative phrasing once and reference FR-066.

### C-56 — Preview list mixes error fields and collocation fields
* **Source reviewers:** `egm-style` (N35)
* **Affected scope:** L97
* **Description:** The scenario implies every suggestion carries category, pattern, correction, expression, and meaning; FR-061 correctly separates error items from collocation items.
* **Recommended fix:** Split the sentence into an error clause and a collocation clause.

### C-57 — Inconsistent sync-state enumeration order
* **Source reviewers:** `egm-style` (N36)
* **Affected scope:** FR-013 (L192), FR-021 (L200)
* **Description:** FR-013 lists `idle, syncing, saved, offline, error`; FR-021 narrates `syncing, saved, error, offline, idle`; the source union is `idle | syncing | saved | error | offline`.
* **Recommended fix:** Use the source union order in both requirements.

### C-58 — FR-090 is tautological
* **Source reviewers:** `egm-style` (N37)
* **Affected scope:** FR-090 (L287)
* **Description:** "Interpolated values MUST use interpolation" restates the definition and states no testable constraint.
* **Recommended fix:** Rewrite as "numeric and counted values MUST be injected as `i18next` interpolation parameters, never concatenated."

### C-59 — "`aria-live` or status region" is not a real choice
* **Source reviewers:** `egm-style` (N38)
* **Affected scope:** FR-095 (L295), FR-015 (L194), SC-012 (L659)
* **Description:** A status region is an `aria-live` region. FR-015 already mandates `aria-live="polite"`, so the disjunction adds no information.
* **Recommended fix:** State "an `aria-live` region with the appropriate politeness" once and reference it.

### C-60 — "Comparable" is unmeasurable
* **Source reviewers:** `egm-style` (N39)
* **Affected scope:** L431
* **Description:** The parity test checks key sets, placeholders, plurals, and emptiness; "comparable user-facing translations" cannot be checked by that mechanism.
* **Recommended fix:** Drop "comparable" or define the check (for example, non-empty and not identical to the English source unless explicitly allowed).

### C-61 — Table column mislabelled "Typed outcome"
* **Source reviewers:** `egm-style` (N40)
* **Affected scope:** Error-to-action table (L414)
* **Description:** The column holds typed error codes, configuration conditions, and Drive conditions, so "typed" loses its meaning.
* **Recommended fix:** Rename the column to "Condition," or split the table into model-error and configuration/Drive tables.

### C-62 — Duplicate and orphan keys in the normative contract
* **Source reviewers:** `egm-style` (N41)
* **Affected scope:** L435–436, L490/512/517, L545, L568, L570
* **Description:** `app.retry` and `app.loading` duplicate `common.retry` and `common.loading`; `status.noMemory` appears in studio, voice, and wiki plus `wiki.backup.noMemory`; `settings.errors.googleClientId` and `settings.security.note` are referenced by no requirement.
* **Recommended fix:** Remove the duplicates, keep one `noMemory` per surface that truly differs, and delete the two unreferenced settings keys or add the requirements that use them.

### C-63 — Key naming convention break for the tier leaf
* **Source reviewers:** `egm-style` (N42)
* **Affected scope:** L488
* **Description:** `tier.domain_precision` uses snake_case while neighbouring leaves are camelCase. The leaf mirrors the persisted tier value but the contract does not say so.
* **Recommended fix:** Note that the leaf mirrors the persisted value, or normalize to `domainPrecision`.

### C-64 — `ErrorStatusAction` entity includes an operation it is not named for
* **Source reviewers:** `egm-style` (N43)
* **Affected scope:** L625
* **Description:** The entity is defined as marking an entry active or resolved "or removes it," but removal is not a status action.
* **Recommended fix:** Exclude `removeError` from the definition or rename to `LedgerEntryAction`.

### C-65 — Proliferating names for the four views
* **Source reviewers:** `egm-style` (N44)
* **Affected scope:** L15, L177, L615
* **Description:** "Work areas," "primary views," "primary areas," and `WorkspaceView` all denote the same four views that `ViewId` already enumerates.
* **Recommended fix:** Use "view" with the four proper names, and reference `ViewId`.

### C-66 — Dangling reference to `LLMClientError`
* **Source reviewers:** `egm-style` (N45)
* **Affected scope:** L669
* **Description:** The assumption reconciles a term that appears nowhere else in the document; the Input at L9 says only `llmClient`.
* **Recommended fix:** Quote the source term or delete the assumption.

### C-67 — `VoiceCopyState` names do not match the key names
* **Source reviewers:** `egm-style` (N46)
* **Affected scope:** L344–346, L497
* **Description:** The state uses `copied | failed` while the dictionary uses `voice.copy.success | voice.copy.error`.
* **Recommended fix:** Align the state names to the key names.

### C-68 — Ambiguous "copy" in a normative prohibition
* **Source reviewers:** `egm-style` (N47)
* **Affected scope:** L371
* **Description:** "They MUST NOT contain copy, React, DOM, or network code" leaves "copy" ambiguous between user-facing copy and clipboard copy.
* **Recommended fix:** Say "user-facing copy."

### C-69 — Grammatically impossible test input
* **Source reviewers:** `egm-style` (N48)
* **Affected scope:** L28
* **Description:** "A custom code containing a slash, a space, a leading hyphen, or an empty string" — an empty string contains nothing.
* **Recommended fix:** Split into "contains any of …, or is empty."

### C-70 — Four phrasings of one colour-independence rule
* **Source reviewers:** `egm-style` (N49)
* **Affected scope:** L68, L194, L226, L296
* **Description:** "A non-colour-only visual marker" (double negative), "MUST NOT rely on colour alone," "a non-colour-only marker," and "text and structure in addition to colour" describe one rule.
* **Recommended fix:** Standardize on "a text label in addition to colour."

### C-71 — `buildVoiceDebriefPrompt` throw contract conflicts with caller pre-validation
* **Source reviewers:** `egm-style` (N50)
* **Affected scope:** L387, L159, L245
* **Description:** The builder throws on an empty transcript, but the UI disables analyze for empty input and the edge case asserts that direct invocation with empty text issues zero requests. An implementer can satisfy one clause while violating the other.
* **Recommended fix:** State that the builder throw is the contract and the UI guard is an optimization, and add a unit test asserting the throw.

### C-72 — Verb drift for the same store call
* **Source reviewers:** `egm-style` (N52)
* **Affected scope:** L19, L24, L180, L183
* **Description:** The same `loadLanguageMemory` call is "triggered," "requested," "trigger exactly one … call," and "call … exactly once," so the "exactly one" assertions are not comparable.
* **Recommended fix:** Use "called exactly once" everywhere.

### C-73 — FR-082 is a meta-requirement
* **Source reviewers:** `egm-style` (N53)
* **Affected scope:** FR-082 (L276)
* **Description:** "Enabling FR-068 and FR-069 requires explicit memory-store actions" states a dependency rather than a testable property and duplicates the `MemoryUiActions` block.
* **Recommended fix:** Delete it or convert to a cross-reference in the contract block.

### C-74 — "compa" is never defined in this document
* **Source reviewers:** `egm-style` (N54)
* **Affected scope:** L55, L66, L616
* **Description:** The persona appears in requirements and Key Entities without a definition; it is defined only in Feature 002 FR-009.
* **Recommended fix:** Add a one-line Key Entities entry: "compa — the assistant persona produced by the model, defined in Feature 002 FR-009."

### C-75 — Spanish user-story headings with English body
* **Source reviewers:** `egm-style` (N56)
* **Affected scope:** L13, L33, L53, L80, L105
* **Description:** Every user-story title is Spanish while scenarios and requirements are English. The split is inherited from Features 001–003, but a fresh reader cannot tell whether the titles are normative labels.
* **Recommended fix:** Translate the titles or record the convention in Assumptions.

### C-76 — `now?: () => Date` prop is referenced by no requirement
* **Source reviewers:** `egm-style` (N57)
* **Affected scope:** L317
* **Description:** Unlike `clipboard`, `downloadBackup`, and `requestToken`, the injected clock has no requirement, scenario, or edge case, so the public surface is unused and invites accidental wall-clock dependency.
* **Recommended fix:** Add the requirement that uses it (for example, a deterministic `last_seen` comparison in tests) or remove the prop.

---

## Reviewer Disagreements

These are places where the three reports do not align. Each needs an explicit decision before the next gate.

1. **Success criterion SC-001 — narrow vs. strengthen.** `egm-design` (C-23) says the literal audit cannot prove SC-001 and recommends narrowing the criterion to what `noLiteralAudit` can establish. `egm-style` (C-23) says SC-001 is weaker than FR-092 and should be broadened to stores and services. Both agree the audit is insufficient but propose opposite directions. Recommendation: narrow the claim and add a real detector, then align the scope with FR-092; do not simply widen the existing sentence.

2. **The contract appendix — relocate vs. trim vs. extend.** `egm-structural` (C-47) treats `Normative UI Contracts` as a well-formed appendix in the wrong place and wants it moved after Key Entities. `egm-design` (C-24) argues the ~200-key locale contract inside it is a hand-maintained third copy that should be derived or deleted. `egm-style` (C-06) says the same key tree is incomplete and must be extended with category labels. These are compatible only if the tree is first regenerated from the dictionaries, then extended. Recommendation: resolve C-24 (make the tree authoritative or derive it) before applying C-06 and C-47.

3. **Repaired-import strictness vs. normativity.** `egm-design` (C-02) wants repaired imports restricted to documented field-level repairs and wholesale-absent files rejected. `egm-style` (C-33) wants FR-079's optional "MAY" changed to a mandatory "MUST" so it matches US5.14. Alone, C-33 widens the accepted set while C-02 narrows it. Recommendation: apply C-02 first, then make FR-079 mandatory over the narrowed repair set.

4. **Severity of the missing-sections defect.** `egm-design` rates the absent Problem Statement, Goals, Alternatives, and Risks as one Blocker. `egm-structural` rates Alternatives and Risks as Blockers but Problem Statement and Goals as Major. This report keeps the combined item at Blocker (C-01) because the standard states the spec fails without alternatives.

5. **Severity of the first-run locale defect.** `egm-style` rates it a Blocker; `egm-design` rates it Major. This report keeps Blocker (C-05) because the scenario fails deterministically under jsdom, which means the stated acceptance test cannot pass in the project's own harness.

6. **Structural coverage note vs. design and style findings.** `egm-structural` records "no findings" on content correctness and confirms headings, FR numbering, tables, and fences are sound. `egm-design` and `egm-style` report substantive contract defects inside those well-formed sections. There is no conflict of fact, but the structural pass must not be read as a correctness clearance.

---

## Traceability Matrix

Every raw finding is mapped. Items marked † are merged; items marked ‡ map to two consolidated items.

### `egm-design`

| Raw ID | Title (short) | Consolidated |
| --- | --- | --- |
| D1 | Mandatory sections missing | C-01 |
| D2 | Import accepts empty "repaired" files | C-02 |
| D3 | Import after failed load never persists | C-03 |
| D4 | Error taxonomy too coarse | C-10 |
| D5 | No transport security for `baseUrl` | C-13 |
| D6 | Badge cannot show pending changes | C-14 |
| D7 | Client frozen at construction | C-15 |
| D8 | Retry state machine contradictory † | C-12 |
| D9 | "Exactly one call" unenforceable | C-16 |
| D10 | Startup locale contradicts resolver † | C-05 |
| D11 | Duplicated target-language authority | C-17 |
| D12 | Invalid persisted code strands app | C-18 |
| D13 | i18n lifecycle and provider absent | C-19 |
| D14 | Load diagnostics never rendered | C-20 |
| D15 | Wiki duplicates comparator † | C-21 |
| D16 | `validateAndMigrateMemory` alias † | C-04 |
| D17 | Store actions amend 003 silently | C-22 |
| D18 | Untestable success criteria ‡ | C-23, C-29 |
| D19 | Locale audit does not read dictionaries | C-24 |
| D20 | Unbounded cost and quota | C-25 |
| D21 | Custom-code guard duplicated † | C-36 |
| D22 | Export failure channel missing | C-49 |
| D23 | Import mapping misclassifies † | C-35 |
| D24 | OAuth denial unclassified | C-50 |

### `egm-structural`

| Raw ID | Title (short) | Consolidated |
| --- | --- | --- |
| S1 | No Alternatives Considered † | C-01 |
| S2 | No Risks & Mitigations † | C-01 |
| S3 | No Problem Statement / Goals † | C-01 |
| S4 | No architecture or data-flow narrative | C-46 |
| S5 | Contracts misplaced; checklist description false | C-47 |
| S6 | Checklist claims all sections complete † | C-48 |
| S7 | Checklist "no implementation details" false † | C-48 |
| S8 | Checklist "non-technical stakeholders" false † | C-48 |
| S9 | Checklist "technology-agnostic" false † | C-48 |
| S10 | Out of Scope nested under Requirements | C-51 |
| S11 | Duplicate memory-action headings | C-52 |
| S12 | FR-057 "character-free" † | C-07 |

### `egm-style`

| Raw ID | Title (short) | Consolidated |
| --- | --- | --- |
| B1 | FR-057 "character-free" † | C-07 |
| B2 | US3 Independent Test self-contradiction | C-08 |
| B3 | Default interface locale † | C-05 |
| B4 | FR-075 validator does not exist † | C-04 |
| B5 | Missing category labels in key tree | C-06 |
| B6 | "Browser session only" contradiction | C-09 |
| M7 | mastered/resolved/active collision | C-26 |
| M8 | Retry policy contradicts table | C-11 |
| M9 | "No-op or TypeError" † | C-27 |
| M10 | Two sources of truth for failed message † | C-12 |
| M11 | Disjunctive rendering requirements | C-28 |
| M12 | Viewport widths undefined ‡ | C-29 |
| M13 | SC-003 unmeasurable † | C-23 |
| M14 | Long-transcript edge case subjective | C-30 |
| M15 | Store-wiring ownership contradiction | C-31 |
| M16 | Action prose contradicts signatures † | C-27 |
| M17 | Locale authority contradicts Feature 001 | C-32 |
| M18 | Optional import vs mandatory scenario | C-33 |
| M19 | FR-064 imports inapplicable rules | C-34 |
| M20 | Mapping omits `invalid_target_language_code` † | C-35 |
| M21 | SC-001 vs FR-092 scope † | C-23 |
| M22 | Custom-code grammar underspecified † | C-36 |
| M23 | "Badge or adjacent banner" optional | C-37 |
| M24 | `domain_context` trigger unspecified | C-38 |
| M25 | FR-030 "help context" unparsable | C-39 |
| M26 | "Shortcut" has two targets | C-40 |
| M27 | Lowercase "may" prohibitions | C-41 |
| M28 | Four names for interface language | C-42 |
| M29 | Five nouns for one feedback surface | C-43 |
| M30 | VoiceDebrief vs DebriefPreview | C-44 |
| M31 | "Immutably" misuse | C-45 |
| N32 | Jargon "chrome" | C-53 |
| N33 | Marketing phrasing | C-54 |
| N34 | Vague ordering summary | C-55 |
| N35 | Preview list mixes field sets | C-56 |
| N36 | Sync-state enumeration order | C-57 |
| N37 | Tautological FR-090 | C-58 |
| N38 | "aria-live or status region" | C-59 |
| N39 | Unmeasurable "comparable" | C-60 |
| N40 | Column mislabelled | C-61 |
| N41 | Duplicate and orphan keys | C-62 |
| N42 | Key naming break | C-63 |
| N43 | ErrorStatusAction name | C-64 |
| N44 | Four names for the views | C-65 |
| N45 | Dangling `LLMClientError` | C-66 |
| N46 | Draft-state naming mismatch | C-67 |
| N47 | Ambiguous "copy" | C-68 |
| N48 | Impossible test input | C-69 |
| N49 | Colour-rule phrasings | C-70 |
| N50 | Builder throw vs pre-validation | C-71 |
| N51 | Unnamed serialization reuse † | C-04 |
| N52 | Verb drift | C-72 |
| N53 | Meta-requirement FR-082 | C-73 |
| N54 | "compa" undefined | C-74 |
| N55 | Comparator reuse claim † | C-21 |
| N56 | Spanish headings | C-75 |
| N57 | Unused `now` prop | C-76 |

---

## Merge Log

| Consolidated | Absorbed raw findings | Rationale |
| --- | --- | --- |
| C-01 | D1, S1, S2, S3 | One structural defect: mandatory sections absent |
| C-04 | D16, B4, N51 | One contract defect: nonexistent validator plus duplicated helpers |
| C-05 | D10, B3 | One defect, two reviewers, differing severity |
| C-07 | S12, B1 | Same line, same wording defect |
| C-12 | D8, M10 | One retry-model defect: two recovery paths and a missing payload field |
| C-21 | D15, N55 | One comparison-reuse defect |
| C-23 | D18, M13, M21 | One group of unverifiable success criteria |
| C-27 | M9, M16 | One non-deterministic store-action contract |
| C-29 | M12, D18 (FR-098 clause) | One undefined viewport requirement |
| C-35 | D23, M20 | One diagnostic-mapping defect |
| C-36 | D21, M22 | One FR-006 defect: duplicated guard plus underspecified grammar |
| C-48 | S6, S7, S8, S9 | One checklist-accuracy defect with four false entries |
