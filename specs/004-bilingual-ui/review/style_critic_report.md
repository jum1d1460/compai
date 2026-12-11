# Stage 7 — Style Critic Report

**Target**: `specs/004-bilingual-ui/spec.md`
**Range**: Full file, lines 1–682
**Reviewer**: `egm-style`
**Standard**: Feature Specification Standard
**Date**: 2026-12-11

## Blockers

**1. [Blocker] FR-057 — line 245**
Affected scope: `#### E. Voice Bridge` → FR-057.
Rationale: "a translated character-free empty state" is not a parsable requirement. "character-free" has no defined meaning (character-count display? empty-string state? character limit?), and no acceptance scenario uses the term (95, 159 only describe a disabled analyze action). The sentence is unimplementable and untestable as written.

**2. [Blocker] US3 Independent Test — line 59**
Affected scope: `### User Story 3` → Independent Test.
Rationale: Self-contradiction in one sentence: the stub returns "and two memory updates", then the assertion requires "and exactly one memory update is applied". Either `applyTurnUpdates` is called once with two updates, or two updates are applied. As written the test cannot pass under a single reading; FR-040 (225) and 66 both use the call-count meaning, so 59 conflates "updates" (payload items) with "calls".

**3. [Blocker] Default interface locale — lines 23 vs 666**
Affected scope: US1 Acceptance Scenario 1; Assumptions.
Rationale: Line 23 asserts "**Given** no saved preferences … **Then** the interface locale is `es`". Line 666 states the default "follows Feature 001's resolver (`es` when no preference is available)". Feature 001 FR-031 resolves a supported *browser* preference before falling back to `es`, so on an `en`-preferring browser the two statements produce different outcomes. One authoritative default is required; the scenario must state the browser-preference condition.

**4. [Blocker] FR-075 claims an existing validator that does not exist — line 266**
Affected scope: `#### F` → FR-075; contradicts `#### Prompt-compiler and validator additions` (374–389).
Rationale: "validate it with the existing `validateAndMigrateMemory` pipeline" is factually wrong: `src/services/memoryValidator.ts` exports `parseMemoryJson`, `normalizeMemory`, and `loadMemory` only. The same document introduces `validateAndMigrateMemory` as a new addition at 383–384. Additionally, the contract defines `validateBackup` returning `BackupValidation` (402–406) while FR-075 names a different entry point and forbids a "parallel validator" (266) — the document specifies two validators for one job. Also, `LoadResult.memory` is non-nullable (`src/types/memory.ts:107`), so a `LoadResult`-returning validator cannot express the "rejected" outcome FR-076 requires.

**5. [Blocker] Translated error-category labels required but absent from the normative key tree — lines 258, 249 vs 514–546**
Affected scope: FR-067, FR-061, `#### Locale Key Contract`.
Rationale: FR-067 requires each ledger row to "show … a category label"; FR-061 requires the debrief preview to show "category". `ErrorCategory` has six values (`grammar`, `lexis`, `pronunciation`, `register`, `orthography`, `pragmatics`), but the key tree contains only `studio.tier.{grammar,naturalness,domain_precision}` (488) and no `wiki.ledger.category.*` or `voice.debrief.category.*` namespace. Because FR-087 declares the key tree normative and FR-089 requires parity over "every new key", the requirement cannot be satisfied without editing the contract.

**6. [Blocker] "browser session only" conflicts with page-lifetime in-memory storage — line 205**
Affected scope: FR-023 vs FR-028 (210), Assumptions (678), Feature 003 FR-026.
Rationale: FR-023 mandates help text saying "the key stays in this browser session only". "Browser session" denotes `sessionStorage` semantics (survives reloads, dies with the tab), which directly contradicts FR-028 ("the API key MUST be empty" after reload) and Feature 003 FR-026 ("in-memory only for the lifetime of the page"). The user-facing promise and the tested behaviour disagree.

## Majors

**7. [Major] "mastered" / "resolved" / "active" terminology collision — lines 107, 116, 259, 524–525, 532, 672**
Affected scope: US5 narrative, FR-068, Locale Key Contract, Assumptions.
Rationale: Line 107 says the learner "marks resolved errors as mastered", while line 116 says an `active` entry becomes `resolved` when mastered. Line 259 demands a `"mark mastered"` action, but the keys are named `markResolved`/`markActive` (524–525) and the reverse action is called `"reactivate"` there, "marking one active restores it" (147), and "mark active" elsewhere. Worse, `mastered` is already the persisted value of `CollocationStatus` (532, `src/types/memory.ts:25`), so one word denotes two different statuses on two different entities. Lines 107 and 116 cannot both be true.

**8. [Major] Retry policy for `INVALID_LLM_JSON` contradicts between FR-045 and the mapping table — lines 230 vs 420**
Affected scope: FR-045; `#### Error-to-action mapping`.
Rationale: FR-045 offers a retry action only for "`RATE_LIMIT`, `NETWORK_ERROR`, and `TIMEOUT_ERROR`" and for `INVALID_LLM_JSON` states only "MUST NOT show raw model output". Line 420 assigns `INVALID_LLM_JSON` the action "Retry; no raw output". Line 416 likewise gives `AUTH_ERROR` "retry after fixing the key", implying a retry affordance FR-045 does not grant. Three different retry matrices for five errors.

**9. [Major] Non-deterministic store contract: "no-op or a `TypeError`" — lines 277 vs 278**
Affected scope: FR-083, FR-084.
Rationale: FR-083 requires "an unknown identifier or an invalid status MUST be a no-op or a `TypeError`". A MUST that admits two mutually exclusive observable outcomes cannot be tested (SC-?/FR-083 verification). FR-084 then fixes unknown identifiers as "a no-op with no save", contradicting FR-083 for the same input. Pick one behaviour per input class.

**10. [Major] Two sources of truth for the failed message — lines 231–232**
Affected scope: FR-046, FR-047.
Rationale: FR-046 restores the learner's message "to the composer exactly once"; FR-047 retries by re-sending "the last failed message without duplicating the learner turn in the thread". The text never says whether the failed message is also present in the thread, so "last failed message" is undefined (composer draft, thread entry, or component field). Retry plus composer restore can produce a duplicated learner turn, which FR-047 explicitly forbids.

**11. [Major] Disjunctive rendering requirements are unverifiable — lines 187, 272, 156**
Affected scope: FR-011, FR-081, Edge Cases "Memory load failure".
Rationale: "MUST render a translated loading, error, or empty state" (187) and "MUST show translated error or empty states" (272) each permit three/two different renderings under one MUST. Deterministic acceptance requires naming the condition that selects each state (e.g., load pending → loading, load failed → error, zero records → empty).

**12. [Major] Undefined "standard desktop and narrow viewport widths" — line 298**
Affected Scope: FR-098.
Rationale: "the project's standard desktop and narrow viewport widths" references no defined constant or document, and "usable" is not measurable. FR-098 cannot be verified without numeric breakpoints and an observable pass condition ("primary actions MUST NOT become unreachable or overlap" is measurable; the width set is not).

**13. [Major] Success criterion built on unmeasurable terms — line 650 (SC-003)**
Affected Scope: `### Success Criteria` → SC-003.
Rationale: "can reach each of the four views in at most three interactions" leaves "interactions" undefined (pointer clicks, key presses, or navigation steps?), and "the default view is usable before any configuration is entered" is a subjective judgement in a section whose other criteria are numeric. Success criteria must be checkable by the automated gate promised at 682.

**14. [Major] Edge cases declared deterministic, then assessed subjectively — line 169**
Affected Scope: Edge Cases, "Very long transcript or conversation".
Rationale: The section preamble (134) requires each case to be handled "deterministically", but this case's outcome is "the view remains usable; no client-side crash". "Usable" is unprovable; only "no crash / no unhandled rejection" is testable. State the measurable bound or drop the clause.

**15. [Major] Contradiction over store wiring ownership — lines 321 vs 323, 188**
Affected Scope: Component boundaries; FR-012.
Rationale: "`AppShell` … is the only component that wires stores to views" (321) versus views "accept optional injected ports with defaults that delegate to the real stores and services" (323) and FR-012 permitting every view to "call the existing stores and services" (188). "Wires" is never defined, so the architectural constraint is unenforceable. Either views may select from stores directly (then 321 is false) or they may not (then 323/188 are false).

**16. [Major] Store action description contradicts its own signatures — lines 372 vs 365–367**
Affected Scope: `#### Memory-store support actions` bullet 2; FR-083.
Rationale: "`setErrorStatus` and `removeError` accept only the active language's loaded record" — but both take an `id: string`, not a record, and resolve the record from store state. The sentence describes a different API than the one declared 7 lines above, and its "no-ops if no record is loaded" rule adds a fourth no-op/throw regime alongside FR-083 and FR-084.

**17. [Major] Interface-locale authority contradicts Feature 001 — line 667 vs Feature 001 FR-031**
Affected Scope: Assumptions; FR-009 (185).
Rationale: "The authoritative interface locale is the settings store; this feature does not rewrite the memory record's stored `ui_locale` field." Feature 001 FR-031 states the loaded record's supported `ui_locale` "wins and updates the cached value". Two specs assign authority to different stores; FR-009's prohibition on reloading memory during a locale change further conflicts with 001's post-load reconciliation.

**18. [Major] Optional import contradicts a mandatory scenario — lines 270 vs 128**
Affected Scope: FR-079 vs US5 Acceptance Scenario 14.
Rationale: FR-079 says a repaired backup "MAY be imported" (optional); scenario 128 says "**Given** a backup that validates only after repairs …, **When** it is imported, **Then** the repaired memory is applied" (mandatory). Normative keyword and acceptance behaviour disagree.

**19. [Major] Incorporation-by-reference imports inapplicable rules — line 252**
Affected Scope: FR-064.
Rationale: "Debrief loading, typed errors, retry, Settings shortcut, and stale-response discard MUST follow the same rules as FR-044 through FR-048 and FR-050." The cited range includes FR-046 ("message MUST be restored to the composer") and FR-047 (retry de-duplication), which have no debrief analogue — the debrief has no composer or learner turn. The reference therefore either becomes a no-op or imposes an undefined "debrief composer".

**20. [Major] Diagnostic mapping presented as complete but omits a defined code — line 409**
Affected Scope: `#### Backup adapter` bullet on `validateBackup`; Feature 001 FR-017.
Rationale: The bullet enumerates "fatal diagnostics (`empty_file`, `invalid_json`, `invalid_shape`, `invalid_version`, `unsupported_future_version`, `language_mismatch`)" and repairables, omitting `invalid_target_language_code` (Feature 001 FR-017; `src/types/memory.ts:90`). The parenthetical reads as exhaustive, so a conforming implementation would leave one `ReasonCode` unmapped.

**21. [Major] Source-audit scope contradicts between FR and success criterion — lines 648 vs 289**
Affected Scope: SC-001 vs FR-092.
Rationale: SC-001 measures "zero shipped user-facing literals in `src/components/`"; FR-092 requires the audit to cover "component, store, and service modules". The success criterion is weaker than the requirement it is supposed to verify, so a green gate would not prove FR-092.

**22. [Major] Custom language-code grammar underspecified — line 182**
Affected Scope: FR-006; scenario 28.
Rationale: "contain only ASCII letters, digits, and hyphens, with no leading or trailing hyphen" leaves case normalisation (`pt-br` vs `pt-BR`) and consecutive hyphens (`pt--BR`) unspecified, both of which change the resolved preset and the file name. Scenario 28 lists only slash, space, leading hyphen, and empty string, so the uncovered inputs can diverge between implementations.

**23. [Major] "badge or its adjacent banner" leaves rendering optional — lines 193, 48**
Affected Scope: FR-014; US2 scenario 6.
Rationale: "the badge or its adjacent banner MUST resolve that key" permits two layouts under one MUST, and the acceptance scenario repeats "the badge or banner shows the matching translated Drive error". Deterministic UI acceptance requires one named surface per error class.

**24. [Major] Unspecified trigger for `domain_context` commit — lines 218, 64**
Affected Scope: FR-032; US3 scenario 2.
Rationale: "call `updatePedagogyConfig` on blur or explicit confirmation" allows either behaviour; scenario 64 then asserts only "**When** the change is confirmed", without defining confirmation for a text input. Also, "Editing `domain_context` MUST update the local draft" introduces a draft state that no type in the document models (`SettingsDraft` at 352 covers settings only).

**25. [Major] Garbled requirement about error help copy — line 212**
Affected Scope: FR-030.
Rationale: "Settings MUST show the five model error messages' help context" is not parsable: "help context" is undefined, and the modifier chain does not say what is displayed, where, or when. The prohibition half is clear; the obligation half is not implementable.

**26. [Major] "shortcut" denotes two different navigation targets — lines 208 vs 46, 71–73, 224, 230**
Affected Scope: FR-026 vs all other "Settings shortcut" usages.
Rationale: Everywhere else "Settings shortcut" means a control that opens the Settings view. FR-026 instead requires "a shortcut back to the affected fields", i.e., navigation *within* Settings, using the same noun. One term, two destinations. FR-026 also has no acceptance scenario in US2, so the behaviour is unverified.

**27. [Major] Prohibitions written with lowercase "may" instead of MUST NOT — lines 199, 231, 266, 280, 286, 302**
Affected Scope: FR-020, FR-046, FR-075, FR-086, FR-089, Normative UI Contracts preamble.
Rationale: "No view, store action, backup, or persisted payload may contain the token" (199), "no assistant message may be appended" (231), "No parallel validator may be introduced" (266), "No view may mutate store state directly" (280), "No second parity mechanism may be introduced" (286), "The UI may add the minimum support described here" (302). In a document that uses uppercase MUST/MUST NOT for all other constraints, "may" is a permission keyword (RFC 2119), so these sentences read permissively and test authors may not treat them as required negative tests.

**28. [Major] One concept, four names: interface language / interface locale / UI locale / `ui_locale` — lines 15, 19, 184, 453, 623, 667**
Affected Scope: US1 narrative, FR-008, Locale Key Contract, Key Entities, Assumptions.
Rationale: The same selector choice is called "interface language" (15), "interface locale" (19, 184, 185), `topbar.uiLocale` (453), `UiLocalePreference` … "interface choice" (623), and `ui_locale` (667). Feature 001/003 already use both "interface locale" and "interface language", so this document should pick one term (and reserve `ui_locale` for the persisted record field) or state the equivalence explicitly.

**29. [Major] Five nouns for one feedback surface: advisory, warning, banner, message, notice — lines 71, 72, 128, 140, 224, 230, 270, 409, 652**
Affected Scope: FR-039, FR-041 area, FR-079, error table, SC-005.
Rationale: The same UI element is called a "translated advisory" (224, 652), a "translated configuration warning" (71), an "incomplete-configuration banner" (72), a "translated banner" (230), and a "translated notice" (128, 270). With five synonyms the reader cannot tell whether these are distinct components, and implementers will create overlapping ones. FR-030 and the `ErrorBanner` component (324) suggest "banner" is the canonical term.

**30. [Major] Entity definition contradicts the type declaration — lines 619 vs 348–350**
Affected Scope: Key Entities → `VoiceDebrief`; View state contracts → `DebriefPreview`.
Rationale: The entity is "The pasted transcript plus the validated `MemoryUpdates` preview", but `DebriefPreview` contains only `updates: MemoryUpdates`. Either the entity sentence is wrong or the type is missing the transcript field; FR-065's clearing rule depends on which is true.

**31. [Major] Misuse of "immutably" for removal and replacement — lines 119, 260, 271**
Affected Scope: US5 scenario 5, FR-069, FR-080.
Rationale: "the entry is removed immutably", "remove exactly that entry immutably", "replace the active record immutably". Immutability is a property of how an update is produced, not of a deletion; the document's own precise phrasing exists at 277/625 ("leave the input memory unmutated"). The current wording makes the testable property ("the input record is not mutated") unstated.

## Nits

**32. [Nit] Undefined jargon "chrome" — lines 19, 25, 142, 186, 649**
Rationale: "chrome string", "chrome copy" is informal UI vocabulary never defined in Key Entities or Assumptions. Replace with "interface copy" (the term already used at 290, 667) to match the document's own vocabulary.

**33. [Nit] Marketing/motive phrasing in "Why this priority" and narrative — lines 37, 84, 109**
Rationale: "would violate the product's privacy guarantee" (37) — "guarantee" is a legal/marketing claim; the testable statement is the storage prohibition. "it completes the product's promise of practising anywhere" (84) is promotional and uses British "practising" while the rest of the document uses `-ize` forms (`serialize` 263, `normalization` 389). "the only durable learning record" (109) is an unverified supremacy claim.

**34. [Nit] Vague ordering summary — line 107**
Rationale: "ordered by frequency and recency" restates `occurrences` descending and `last_seen` descending imprecisely (and omits the `id` tie-break), while 115 and FR-066 give the exact comparator. Use the normative phrasing once.

**35. [Nit] One list mixes error fields and collocation fields — line 97**
Rationale: "a preview lists each suggestion with its category, pattern, correction, expression, and meaning" implies every item carries all five attributes. FR-061 (249) correctly separates error items (category, pattern, correction) from collocation items (expression, meaning); align the scenario.

**36. [Nit] Inconsistent state enumeration order — lines 192, 200 vs Feature 003 line 564**
Rationale: FR-013 lists "`idle`, `syncing`, `saved`, `offline`, and `error`"; FR-021 narrates "`syncing` … `saved` … `error` … `offline` … `idle`"; the source type is `'idle' | 'syncing' | 'saved' | 'error' | 'offline'`. Use the source order in both places.

**37. [Nit] Tautological requirement — line 287 (FR-090)**
Rationale: "Counts and interpolated values … MUST use `i18next` interpolation" — an interpolated value is by definition interpolated. The testable intent is "numeric values MUST be injected as interpolation parameters, never concatenated".

**38. [Nit] "`aria-live` or status region" is not a real choice — lines 295 vs 194**
Rationale: A status region *is* an `aria-live` region. FR-015 already specifies `aria-live="polite"`; FR-095's disjunction and SC-012's "live or status region" add no information.

**39. [Nit] Unmeasurable adjective "comparable" — line 431 (also Feature 002 FR-043)**
Rationale: "non-empty, comparable user-facing translations" cannot be checked by the parity test described at 286 (which checks key sets, placeholders, plurals, emptiness). Either drop "comparable" or define the check.

**40. [Nit] Table column mislabelled — line 414**
Rationale: The column "Typed outcome" contains typed error codes (`AUTH_ERROR`), configuration conditions ("Empty `baseUrl` or `model`"), and Drive conditions ("Drive token expired"). Rename to "Condition" or split into two tables so "typed" retains a single meaning.

**41. [Nit] Duplicate and orphan keys in the normative contract — lines 435–436, 490/512/517, 545, 568, 570**
Rationale: `app.retry`/`app.loading` duplicate `common.retry`/`common.loading`; `status.noMemory` appears three times (studio, voice, wiki) plus `wiki.backup.noMemory`; `settings.errors.googleClientId` and `settings.security.note` are referenced by no FR (FR-029's explanation is covered by `google.clientId.help`). Redundant namespaces invite divergent translations of one string.

**42. [Nit] Key naming convention break — line 488**
Rationale: `"tier": { "domain_precision": … }` uses snake_case while neighbouring leaves are camelCase (`noMemory`, `markResolved`, `invalidJson`, `lastSeen`). The leaf mirrors the persisted tier value, but the contract should say so or normalise the key.

**43. [Nit] Entity name does not match its definition — lines 625 vs 365–367**
Rationale: `ErrorStatusAction` is defined as an operation that "marks one ledger entry active or resolved **or removes it**". Removal is not a status action; either rename the entity or exclude `removeError`.

**44. [Nit] Proliferating names for the four views — lines 15, 177, 615**
Rationale: "work areas" (15), "primary views" (177), "primary areas" (615), and `WorkspaceView` (615) all denote the same four views that are elsewhere `ViewId` values (330). Use "view" plus the four proper names.

**45. [Nit] Dangling reference to a term that does not appear — line 669**
Rationale: "the feature brief's `LLMClientError` refers to that same boundary" — `LLMClientError` occurs nowhere else in the document (the Input at line 9 says only `llmClient`). A reader cannot locate the term being reconciled; either quote the source or delete the assumption.

**46. [Nit] Draft-state naming mismatch between type and keys — lines 344–346 vs 497**
Rationale: `VoiceCopyState` uses `'copied' | 'failed'`, while the dictionary uses `voice.copy.success` / `voice.copy.error`. Align so the state and key prefixes are traceable.

**47. [Nit] Ambiguous "copy" inside a normative prohibition — line 371**
Rationale: "They MUST NOT contain copy, React, DOM, or network code" — "copy" is ambiguous between user-facing copy (the intended meaning, per 324) and clipboard copy (the Voice Bridge concern, 242). Say "user-facing copy".

**48. [Nit] Grammatically impossible test input — line 28**
Rationale: "a custom code containing a slash, a space, a leading hyphen, or an empty string" — an empty string contains nothing. Split into two conditions ("contains …, or is empty").

**49. [Nit] Four phrasings of one colour-independence rule — lines 68, 194, 226, 296**
Rationale: "a non-colour-only visual marker" (double negative), "MUST NOT rely on colour alone", "a non-colour-only marker", "use text and structure in addition to colour". Standardise on "a text label in addition to colour" (the clearest form) and reuse it.

**50. [Nit] Error type for a guard reached only by direct invocation — line 387 vs 159, 245**
Rationale: `buildVoiceDebriefPrompt` "throws a `TypeError` … when the transcript is empty", but the UI disables analyze for empty input (245) and the edge case asserts "direct invocation with empty text issues zero requests" (159). State whether the throw is the contract or whether the caller must pre-validate; currently an implementer may satisfy 159 while violating 387.

**51. [Nit] "reuses the strict six-field serialization" without naming it — line 408**
Rationale: The claim is accurate (`serializeMemoryForDrive`, `src/services/googleDrive.ts:63`, emits exactly six fields), but "reuses" is unverifiable without the function name. Cite `serializeMemoryForDrive` so the reuse is testable.

**52. [Nit] Verb drift for the same store call — lines 19, 24, 183, 180**
Rationale: The identical `loadLanguageMemory` call is "triggered" (19), "requested" (24), "trigger exactly one … call" (183), and "call … exactly once" (180). Pick one verb ("called exactly once") to keep the "exactly one" assertions comparable.

**53. [Nit] Unverifiable meta-requirement — line 276 (FR-082)**
Rationale: "Enabling FR-068 and FR-069 requires explicit memory-store actions" states a dependency rather than a testable property, and duplicates the `MemoryUiActions` block at 361–369. Delete or convert to a cross-reference.

**54. [Nit] "compa" is never defined in this document — lines 55, 66, 616**
Rationale: The product persona appears in requirements ("the compa's `reply`") and Key Entities without a definition; it is only defined in Feature 002 FR-009. Add a one-line glossary entry since this spec presents itself as implementable standalone.

**55. [Nit] Ambiguous reuse claim about prompt-compiler ordering — line 257 (FR-066)**
Rationale: "using the same deterministic order as the prompt compiler" — the compiler's `selectActiveErrors` filters to `status === 'active'` and caps at `MAX_ACTIVE_ERRORS = 5` (`src/services/promptBuilder.ts:32-38`), while the wiki must list all entries including `resolved`. Say explicitly that only the comparator (occurrences ↓, `last_seen` ↓, `id` ↑) is shared.

**56. [Nit] Narrative headings in Spanish, body in English — lines 13, 33, 53, 80, 105**
Rationale: Every User Story title is Spanish while scenarios and requirements are English (the same split exists in Features 001–003). This is tolerable as an inherited convention, but a fresh reader cannot tell whether headings are normative labels or leftovers; either translate the titles or state the convention in Assumptions.

**57. [Nit] Dangling injected prop with no requirement — line 317**
Rationale: `readonly now?: () => Date` in `AppShellProps` is referenced by no FR, scenario, or edge case, unlike `clipboard` (FR-054), `downloadBackup` (410), and `requestToken` (FR-018). An unused public surface invites accidental dependency on a wall clock.
