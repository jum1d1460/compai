# Goldfish Review Report

**Target:** `specs/005-learning-telemetry-export/spec.md` (lines 1–751)
**DetailedRange:** N/A — this document has no plan/detailed-implementation section.
**Mode:** REVIEW · **Date:** 2026-12-11

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-design` | not run |
| `egm-structural` | not run |
| `egm-style` | not run |

> **Provenance:** all three requested reviewer subagents were delegated in parallel and every call was refused by the runtime (`Subagent depth limit reached (1)`) — the synthesizer session cannot spawn children. A reviewer that did not run is not a reviewer with zero findings, so the delegated instances are recorded `not run`. To avoid losing the review, the synthesizer applied each requested lens directly against the target and the sources it cites; every finding below is attributed to the lens that produced it. Severity counts therefore describe the synthesizer's in-process audit, not three independent passes.
>
> **Standards note:** the external persona and standard paths under `/home/jumidi/.cache/...` are not readable from this session (`permission.rejected: external_directory`). The audit used the repository copy of the same standard at `specs/001-second-brain/review/standards/feature-spec-standard.md` — itself truncated at line 36, so the “Core Principle”, “Alternatives Rule”, and “Risks & Limits” clauses are the enforceable text — plus the canonical feature-spec section template. Precedent: `review/zoom_out_report.md:10` made the same substitution.

## Findings Summary

**29 findings — 5 Blocker, 13 Major, 11 Nit.**

Highest-leverage: the feature has no Alternatives/Risks analysis, no `plan.md`/`tasks.md`, and two components that cannot obtain their locale. Those four defects block Gate 1 regardless of the contract detail quality.

---

## Prioritized Findings

### Blocker 1 — Mandatory Alternatives evaluation is entirely absent
- **Severity:** 🔴 Blocker
- **Reviewer Lens:** `egm-structural`
- **Affected Scope:** `Lines 1–751` (no `Alternatives Considered` / `Alternatives` section anywhere; `Out of Scope` at 721 is not a substitute)
- **Discrepancy Description:** The standard is explicit: “The specification must include a **mandatory evaluation of alternatives**. It fails this standard if it proposes a single path without proving that other viable designs were considered and rejected for specific, documented reasons” (`feature-spec-standard.md:13–18`). The document commits to one path per decision — `Intl` over a date library, three derived tiers over a schema field, native-language card labels over `ui_locale`, `max_tokens` over `max_completion_tokens`, a probe inside `llmClient.ts` — and documents none of the rejections.
- **Rationale & Recommendation:** This is the same defect prior critic reports graded Blocker for Features 002 and 004 (`specs/002-.../review/critic_report.md:45`, `specs/004-.../review/design_critic_report.md:11`), so shipping it again normalizes a known failure. In Features 001–004 the analysis lives in `plan.md` (`specs/004-bilingual-ui/plan.md:370,387`). **Recommendation:** add `## Alternatives Considered` (or create `plan.md` with the analysis) covering at least: `Intl` vs a date library; derived tier projection vs a persisted `tier` field; native-language vs `ui_locale` Anki labels; `max_tokens` vs `max_completion_tokens`; a probe inside `llmClient.ts` vs a `useConnectionTest` hook; one spec vs split specs. One paragraph each, with the rejection reason.

### Blocker 2 — No Risks & Mitigations section
- **Severity:** 🔴 Blocker
- **Reviewer Lens:** `egm-design`
- **Affected Scope:** `Lines 695–751` (Edge Cases and Assumptions exist; no risks, no security/scalability analysis, no mitigations)
- **Discrepancy Description:** The standard requires the spec to “explicitly call out its own constraints … identify potential failure modes, security implications, scalability limits, and how they will be mitigated” (`feature-spec-standard.md:20–24`). The Edge Cases list (123–152) enumerates deterministic *behaviour*, not risks, and carries no mitigations. Three unmitigated risks are visible in the text itself: a 5-token probe producing false negatives (see Blocker 5), UTC-forced day shifts (Major 7), and `Intl` output varying with the host ICU build while tests compare against runtime output (740).
- **Rationale & Recommendation:** Without this section, the two decisions in this feature that can actually harm a learner — a green connection test on a broken endpoint, and a wrong calendar day on a ledger row — have no owner or mitigation. **Recommendation:** add `## Risks & Mitigations` with one row per risk (risk · trigger · impact · mitigation · verification), including at minimum the three above plus: unsupported `max_tokens` on reasoning models, export content leaking settings, and locale drift between the settings store and i18next.

### Blocker 3 — The two new components cannot obtain the authoritative locale
- **Severity:** 🔴 Blocker
- **Reviewer Lens:** `egm-design`
- **Affected Scope:** `Lines 183–190` (FR-021/FR-024), `Lines 498–518` (`TelemetrySummaryProps`, `AnkiExportPanelProps`), `Line 588` (locale forwarding paragraph), contrasted with `Lines 531, 556`
- **Discrepancy Description:** `formatNumber` and `formatDate` take `locale: UILocale` (294–298). FR-024 requires every telemetry number to go through `formatNumber`, and FR-011/US1.5 require re-render on a locale switch. Yet `TelemetrySummaryProps` is `{ memory }` only and `AnkiExportPanelProps` is `{ memory, download }` — neither receives `uiLocale`, a settings store, nor any other locale input, while `LedgerTableProps` (531) and `TopBarProps` (556) do. So `TelemetrySummary` must either guess from `useTranslation().i18n.language` (a `string`, not the `UILocale` the signature demands) or read a store it is not given. Feature 004 already fixed the authority — “The authoritative interface locale is the settings store” (`specs/004-bilingual-ui/spec.md:667`; `src/store/useSettingsStore.ts:19`) — and `AppShell` is the only holder (`src/components/layout/AppShell.tsx:58`).
- **Rationale & Recommendation:** Two locale sources (`settingsStore.uiLocale` vs `i18n.language`) plus a required `UILocale` narrowing means two implementers will produce different output, and the panel can render in a different locale from the surrounding chrome — directly violating SC-002. **Recommendation:** add `readonly uiLocale: UILocale` to both prop interfaces (mirroring `LedgerTableProps`), state that `SecondBrainWikiView` sources it from `settingsStore.uiLocale` and forwards it, and forbid `i18n.language` as a formatting input in FR-002/FR-067.

### Blocker 4 — `AnkiLabels` has no producer and no seam to reach it
- **Severity:** 🔴 Blocker
- **Reviewer Lens:** `egm-design`
- **Affected Scope:** `Lines 196–197` (FR-031/FR-032), `Lines 366–403` (`AnkiLabels`, `buildAnkiCards`, `buildAnkiExport`), `Lines 511–518`, `Lines 703–705`
- **Discrepancy Description:** FR-031/032 require card notes “resolved from the memory's `native_language` when its primary subtag matches a shipped dictionary”. The exporter is pure and language-agnostic and takes `labels: AnkiLabels` (385–394). But nothing in the document produces an `AnkiLabels` value: `AnkiExportPanelProps` has no `labels`, no locale, no translator; `SecondBrainWikiViewProps` has no label seam either; and the resolved dictionary is *not* the active one, so `useTranslation()`'s `t` cannot supply it without an explicit `lng` override — a pattern used nowhere in this codebase (`grep changeLanguage` finds only `AppShell.tsx:90`). Assumption 703 (“The exporter receives `AnkiLabels` from the UI”) asserts the seam exists without naming its owner.
- **Rationale & Recommendation:** As written, the label branch of FR-031/032 is unimplementable inside the declared contracts, and the fallback rule (“otherwise … `ui_locale`”, 196) adds a second authority with no testable boundary. **Recommendation:** add one explicit pure contract — e.g. `resolveAnkiLabels(nativeCode: string, uiLocale: UILocale, dictionaries): AnkiLabels` in `src/services/`, or a `labels` prop on `AnkiExportPanelProps` filled by `SecondBrainWikiView` — and name it in FR-031/032 and the Verification Plan. If the seam is not worth it, adopt the Stage-5 recommendation (`review/zoom_out_report.md:24`) and make `ui_locale` the only label authority.

### Blocker 5 — The five-token probe is not faithful to the Studio path and can report a working endpoint as broken
- **Severity:** 🔴 Blocker
- **Reviewer Lens:** `egm-design`
- **Affected Scope:** `Lines 35–37` (US2 rationale: “validates the exact configuration path used by the Written Studio”), `Lines 215–219` (FR-047–FR-051), `Lines 482–489`; `src/services/llmClient.ts:85–96,163–167`
- **Discrepancy Description:** Two independent false-negative paths. (a) The Studio body is `{model, messages, stream:false}` (llmClient.ts:163–167); the probe adds `max_tokens`, a field the Studio never sends, so the probe tests a *different* request shape — and reasoning-era OpenAI-compatible models reject `max_tokens` in favour of `max_completion_tokens`, so an endpoint that accepts real turns can fail the probe. (b) The probe reuses `complete`, which requires `choices[0].message.content` to be a `string` (llmClient.ts:85–96). A healthy provider that truncates at `max_tokens: 5` may return `content: null`, an empty string, or an array of content parts; the first and third throw `INVALID_LLM_JSON`, so the learner is told “The model response doesn't have the expected format” for an endpoint that works.
- **Rationale & Recommendation:** A pre-flight check that fails on healthy endpoints is worse than no check — it sends the learner debugging a working key. The “exact configuration path” claim (US2, line 37) is false for exactly this reason. **Recommendation:** define probe success as “HTTP 2xx with a response body that is valid JSON containing a `choices` array”, explicitly treating `finish_reason: "length"`, `content: null`, and non-string content as `ok: true`; add a named test for each. Either drop `max_tokens` from the probe and bound the request by `timeoutMs` alone, or state in FR-047 that `max_tokens` is probe-only and document the reasoning-model failure mode in Risks (Blocker 2).

---

### Major 1 — No `plan.md` or `tasks.md`; normative contracts live inside `spec.md`
- **Severity:** 🟡 Major
- **Reviewer Lens:** `egm-structural`
- **Affected Scope:** `Lines 268–590`, `Lines 736–751`; directory `specs/005-learning-telemetry-export/` contains only `spec.md`, `checklists/requirements.md`, `review/*`
- **Discrepancy Description:** Gate 1 requires `spec.md` **and** `plan.md` **and** `tasks.md` (`AGENTS.md` §3). Features 001–004 each ship `plan.md`/`tasks.md`, and 004 additionally ships `contracts/`; 005 ships none. In compensation, the spec absorbs implementation-level content: exact TypeScript signatures (274–586), file paths, MIME literals, RFC numbers, and a per-test-file plan (736–751). The result is a document that is over-specified where a plan belongs and under-specified where a spec belongs (see Blocker 1/2).
- **Rationale & Recommendation:** The SDD gates are sequential and auditable; a spec that carries the plan makes the plan unreviewable as a plan and the spec unreadable as a spec, and blocks Gate 1 by absence. **Recommendation:** move 268–590 to `contracts/*.md` (as 004 does) and 736–751 to `tasks.md`; then add `plan.md` holding architecture, risks, and alternatives.

### Major 2 — Section hierarchy diverges from the sibling specs
- **Severity:** 🟡 Major
- **Reviewer Lens:** `egm-structural`
- **Affected Scope:** `Line 268` (`## Normative Technical Contracts`), versus `specs/004-bilingual-ui/spec.md:300` (`### Normative UI Contracts`); `Lines 256/268`; `Lines 695/721/676`
- **Discrepancy Description:** Three asymmetries with the corpus: (a) the contracts are an H2 sibling inserted between Requirements and Success Criteria, so Success Criteria no longer follow Requirements and 322 lines of normative content are orphaned from the requirements they implement; 004 nests the equivalent as an H3 *inside* Requirements. (b) `Key Entities` (256) now precedes the contracts, while 004 places contracts before Key Entities. (c) `Out of Scope` sits after `Assumptions` (721 vs 695); 004 places it before `Success Criteria` (`004:627`). A new `## Verification Plan` H2 (736) also exists in no sibling spec.
- **Rationale & Recommendation:** Reviewers and implementers navigate these specs by position, and the divergence hides the risk/scope boundary at the end of the document. **Recommendation:** nest the contracts as `### Normative Technical Contracts` inside Requirements (or move them to `contracts/`), place `Key Entities` after the contracts, and restore `Out of Scope` before `Success Criteria`; if `Verification Plan` is kept, add it to the shared template rather than one document.

### Major 3 — A P1 user story is ordered after a P2 story
- **Severity:** 🟡 Major
- **Reviewer Lens:** `egm-structural`
- **Affected Scope:** `Lines 79–102` (US4, P2) and `Lines 104–121` (US5, P1)
- **Discrepancy Description:** The prioritization sequence is P1, P1, P1, P2, P1. The template orders user stories by priority, and the document itself argues US5 is P1 because “A single missing key produces a raw key or a fallback language” (108).
- **Rationale & Recommendation:** An implementer reading top-down will schedule the P2 export before the P1 parity work that the export itself depends on (`wiki.export.*` keys). **Recommendation:** move US5 before US4, or renumber so priority order and document order agree.

### Major 4 — Key Entities name types that do not exist in the contracts
- **Severity:** 🟡 Major
- **Reviewer Lens:** `egm-structural`
- **Affected Scope:** `Lines 258–266` versus `Lines 320–347`, `375–403`, `466–477`
- **Discrepancy Description:** `TelemetrySnapshot` (259) is `MemoryTelemetry` (327); `TierCount` (260) is `TelemetryTierCount` (320); `ExportScope` (264) is `AnkiExportScope` (375); `ConnectionProbe` (265) is `LLMConnectionProbe` (466); `FormattedValue` (258) has no type at all (the functions return `string | null`); `TopPattern` (261) is defined by negation (“It is not a separate projection type”) against `topPatterns: readonly ErrorLedgerEntry[]` (337).
- **Rationale & Recommendation:** Key Entities is the glossary an implementer types against; five of nine entries resolve to nothing, so the glossary actively misleads. **Recommendation:** rename the entries to the contract identifiers (or vice versa) and delete `FormattedValue`/`TopPattern` or give them real declarations.

### Major 5 — The locale key contract cannot express its own requirements
- **Severity:** 🟡 Major
- **Reviewer Lens:** `egm-structural`
- **Affected Scope:** `Lines 590–661` (tree at 594–650, interpolation list 654–661), with FR-022 (184), FR-062 (233), FR-064 (235)
- **Discrepancy Description:** Four gaps. (a) FR-022 requires separate active and mastered counts, but the tree offers only `wiki.telemetry.errors` and explicitly forbids `wiki.telemetry.active|resolved|mastered` (652) — there is no key pair that can label the two counts without inventing structure. (b) The interpolation list mandates `{{date}}` for `topbar.drive.lastSynced` but omits `wiki.ledger.lastSeen`, whose shipped value is `"Last seen: {{date}}"` (`src/locales/en.json:154`, `es.json:154`); the parity test compares placeholders *between* dictionaries, so dropping `{{date}}` from both would pass while FR-007's composition breaks. (c) Count-bearing keys (`patternOccurrences` 657, `export.success` 658, `export.cardCount` 659) define no plural forms, although FR-064 demands plural-form parity — English will render “Exported 1 cards”. (d) Several leaves have no mandated consumer (`telemetry.title/subtitle/tiers/patterns`, `export.description/cardCount`, `connection.title/description/hint`).
- **Rationale & Recommendation:** FR-062 says this tree “MUST be present in both dictionaries”, so it is the i18n acceptance surface; as written, an implementation can satisfy the tree and still have unlabeled panel values, a broken ledger template, and ungrammatical counts. **Recommendation:** add `wiki.telemetry.activeErrors` / `masteredErrors` (or a single `{{active}} of {{total}}` composition key); add `wiki.ledger.lastSeen` to the interpolation list; require `_one`/`_other` forms for the three count keys; and either name the FR that consumes each leaf or delete the orphans.

### Major 6 — “Every number through `formatNumber`” contradicts the required `{{count}}` interpolation
- **Severity:** 🟡 Major
- **Reviewer Lens:** `egm-design`
- **Affected Scope:** `Line 186` (FR-024), `Line 236` (FR-065), `Lines 657–659`
- **Discrepancy Description:** FR-024 says “Every numeric value MUST be formatted through `formatNumber`”. FR-065 says a count inside a sentence MUST use i18next interpolation. The contract then requires `{{count}}` literally in `wiki.telemetry.patternOccurrences`, `wiki.export.success`, and `wiki.export.cardCount`. i18next interpolation inserts the raw value, so a count of `1234` renders as `1234` in both locales, not `1.234` / `1,234` — the exact defect FR-024 exists to prevent.
- **Rationale & Recommendation:** The two rules are individually reasonable and jointly unsatisfiable as written. **Recommendation:** specify that the *formatted string* is the interpolation value (`t('wiki.export.success', { count: formatNumber(n, uiLocale) })`), and add a test asserting grouping separators appear inside an interpolated sentence for a value ≥ 1000.

### Major 7 — `formatDate` forcing UTC for full timestamps silently changes the day
- **Severity:** 🟡 Major
- **Reviewer Lens:** `egm-design`
- **Affected Scope:** `Line 163` (FR-004), `Line 305`, `Lines 133–134` (edge cases), `Line 700` (assumption)
- **Discrepancy Description:** FR-004 forces `timeZone: "UTC"` “for every input, including full timestamps”, while `formatDateTime` “respects the requested time zone” for the same stored value class. A `last_seen` of `2026-12-11T23:30:00-05:00` therefore displays 12 Dec in the ledger and 11 Dec in any timestamp view. Assumption 700 justifies UTC only for *date-only* values (“to avoid an off-by-one day”), which does not justify the full-timestamp case.
- **Rationale & Recommendation:** Values that carry an offset assert a local calendar day; overriding them with UTC is a second, silent timezone policy that will surface as inconsistent dates in the same UI. **Recommendation:** restrict the UTC default to date-only inputs; route full timestamps through `formatDateTime` (or `formatDate` with the client zone), and add a test with an offset timestamp near midnight in both directions.

### Major 8 — The date/time presentation style is never pinned
- **Severity:** 🟡 Major
- **Reviewer Lens:** `egm-design`
- **Affected Scope:** `Lines 23–25` (US1.1–US1.3), `Line 161` (FR-002), `Lines 274–307`, `Line 740`
- **Discrepancy Description:** The contract exposes only `{ timeZone?: string }` (278–280) and no style. FR-002 requires `Intl` and forbids lookup tables but never states `dateStyle: 'medium'`, `timeStyle: 'short'`, or a `hour12` policy. The acceptance criteria supply “for example `1 dic 2026`” and “for example `Dec 11, 2026, 2:30 PM`”, and the tests compare against *the runtime's* output — which passes for `short`, `medium`, or `long`.
- **Rationale & Recommendation:** Both a compliant and a non-compliant implementation pass the stated tests, so SC-001's “conventional localized presentation” has no definition. **Recommendation:** pin the options in the formatter contract (`dateStyle: 'medium'`, `timeStyle: 'short'`, no forced `hour12`) and state them once in FR-002 so the example strings become derivable rather than illustrative.

### Major 9 — Visual proportions have no home in the pure telemetry contract
- **Severity:** 🟡 Major
- **Reviewer Lens:** `egm-design`
- **Affected Scope:** `Lines 185–187` (FR-023–FR-025), `Lines 327–340` (`MemoryTelemetry`), `Line 715` (assumption on inline width percentages), `Line 249` (FR-075)
- **Discrepancy Description:** The panel must draw proportion bars with inline width percentages, but `MemoryTelemetry` exposes only integer counts — no ratio, share, or percentage. The component must therefore compute `active / total * 100` itself, which is precisely the “division-by-zero artefact” FR-025 forbids and the ad-hoc numeric computation FR-075 restricts to pure services. With `total = 0` the naive expression yields `NaN` in a style attribute.
- **Rationale & Recommendation:** The requirement that guarantees safety (FR-025) has no implementation site, and the untestable arithmetic lands in JSX where the verification plan does not reach it. **Recommendation:** add a pure `tierShare(row): number` (or `share: number` on `TelemetryTierCount`, defined as `0` when `total === 0`) to the telemetry contract, mandate its use in FR-024, and add the zero-total case to `src/test/telemetry.test.ts`.

### Major 10 — Contract blocks are not self-contained
- **Severity:** 🟡 Major
- **Reviewer Lens:** `egm-structural`
- **Affected Scope:** `Lines 493–586` (component contracts), contrasted with `Lines 274–299`, `311–347`, `366–426`
- **Discrepancy Description:** The service blocks show their imports; the component blocks do not. The blocks reference `StoreApi`, `UseBoundStore`, `MemoryStore`, `SettingsStore`, `LLMClientConfig`, `LLMClient`, `SelectOption`, `SyncStatus`, `DriveErrorI18nKey`, `DriveNoticeKey`, `LocaleKey`, `ErrorLedgerEntry`, `UILocale`, and `DownloadPort` with no import statements, so the section cannot be pasted into a file and typechecked. `SecondBrainWikiViewProps` (521–526) is also declared without the `ReactElement`/function signature that every sibling block carries.
- **Rationale & Recommendation:** The section is labelled normative and is the only source for props; a block that does not compile invites transcription errors and makes “matches the contract” unverifiable by `tsc`. **Recommendation:** add the missing `import type` lines to every block (or drop the `// path` comments and state “imports omitted for brevity” once), and give `SecondBrainWikiView` its function declaration.

### Major 11 — Normative keywords are used inconsistently
- **Severity:** 🟡 Major
- **Reviewer Lens:** `egm-style`
- **Affected Scope:** `Line 169` (FR-010 “may interpolate”), `Line 233` (FR-062 “no leaf may be empty”), `Line 246` (FR-072 “may be introduced”), `Line 253` (FR-079 “No test may depend on”), `Lines 268–270` (“may add”, “MUST NOT redefine”), `Line 300` (“Behavioural notes”), `Line 592`
- **Discrepancy Description:** The document uses RFC 2119 `MUST` throughout, then switches to “may”/“may not” for six prohibitions that are meant to be absolute (“No component … **may** interpolate”, “No test **may** depend on”). In RFC 2119, lowercase “may” denotes genuine optionality; here it means MUST NOT. “Normative” is likewise asserted eleven times without a definition of what makes a clause normative or what a violation costs.
- **Rationale & Recommendation:** A conformance test cannot be written against “may not”, and readers cannot tell an optional hint from a hard rule. **Recommendation:** convert every prohibition to `MUST NOT`, add one sentence defining “normative” (“a violation fails Gate 4”), and reserve “may” for real options.

### Major 12 — US1's premise misstates the current defect
- **Severity:** 🟡 Major
- **Reviewer Lens:** `egm-design`
- **Affected Scope:** `Lines 15–17` (“Raw ISO strings are the most visible localization defect in the current wiki and top bar”), `Line 25`, `Lines 167–168`
- **Discrepancy Description:** The wiki defect is real (`LedgerTable.tsx:46–49` interpolates `entry.last_seen` raw), but the top bar renders no timestamp at all: `SyncBadge` renders only `statusKey`, `errorKey`, and `noticeKey` (`src/components/layout/SyncBadge.tsx:28–49`), and `SyncBadgeModel` has no `lastSyncedAt` (`useSyncBadge.ts:6–12`). FR-008 therefore *adds* chrome, it does not localize an existing string — a scope difference that the rationale hides and that FR-009 only partly covers.
- **Rationale & Recommendation:** Reviewers approve a “localization fix” and get a new top-bar element; the new element's layout, wrapping, and narrow-viewport behaviour (FR-077) are unspecified. **Recommendation:** restate the rationale honestly (“the ledger echoes ISO strings; the top bar will gain a localized last-sync value”), and add the new element to the FR-077 responsive requirement and to the edge-case list.

### Major 13 — Error cards pair the stored category with the derived tier tag
- **Severity:** 🟡 Major
- **Reviewer Lens:** `egm-design`
- **Affected Scope:** `Line 196` (FR-031), `Line 430` (card construction), `Lines 349–361` (mapping), `Lines 664–674`
- **Discrepancy Description:** `Back` carries `<category label> · <error status label>` using the *stored* `ErrorCategory`, while `Tags` carries `<tierForCategory(category)>` — the *derived* tier. An `orthography` entry therefore shows the label “Orthography” on the card and the tag `grammar`; a `pragmatics` entry shows “Pragmatics” and `naturalness`. Because every exported error is `status = "active"` (FR-030), the status half of the note is a constant “Active” on every card — a translation dependency and a field slot for zero information.
- **Rationale & Recommendation:** The two halves of the same card make contradictory claims about which bucket the error is in, and the learner curating tags in Anki gets a taxonomy they cannot reconcile with the card text. **Recommendation:** choose one taxonomy for the card — either label `Back` with the tier and keep the tag, or tag with the stored category — and replace the constant status note with something that varies (e.g. `occurrences`) or drop it.

---

### Nit 1 — “Five-token ping” conflates the completion cap with the request size
- **Severity:** 🟢 Nit
- **Reviewer Lens:** `egm-style`
- **Affected Scope:** `Line 35`, `Line 43`, `Line 687`
- **Discrepancy Description:** “one tiny five-token ping” and “exactly one five-token probe” read as if the request contains five tokens; `max_tokens: 5` caps the *completion*. The request itself is larger (model name, role, message).
- **Rationale & Recommendation:** The phrase is the acceptance criterion's own shorthand and invites a wrong test (counting request tokens). **Recommendation:** say “a probe capped at five completion tokens (`max_tokens: 5`)”.

### Nit 2 — Cross-references do not match their headings
- **Severity:** 🟢 Nit
- **Reviewer Lens:** `egm-structural`
- **Affected Scope:** `Line 183` (cites “Normative technical contracts”; heading is `## Normative Technical Contracts` at 268), `Line 179` (cites “Category-to-tier mapping”; heading is `#### Category-to-tier mapping (normative)` at 349), `Line 233` (cites “Locale key contract” — matches, but the section is `###` inside the contracts H2, not inside Requirements)
- **Discrepancy Description:** Two quoted section names differ from the real headings in case or suffix, and the reference style is inconsistent with the rest of the corpus, which cites section numbers or exact titles.
- **Rationale & Recommendation:** An implementer searching for the quoted string finds nothing. **Recommendation:** quote headings exactly and add anchor-style links.

### Nit 3 — The same rule is stated up to four times
- **Severity:** 🟢 Nit
- **Reviewer Lens:** `egm-style`
- **Affected Scope:** `Lines 184–187` (FR-022/024/025), `Lines 200–201` vs `438–439`, `Lines 252–254` vs `680–693`, `Line 705` vs `254` vs `681`, `Lines 123–152` vs the FRs
- **Discrepancy Description:** Scope rules, serialization rules, the verification gate, and the native-language exemption each appear in Requirements, again in the contracts, again in Success Criteria or Assumptions, and again in Edge Cases. FR-078 and SC-014 are the same sentence; FR-080 and assumption 705 restate SC-002's carve-out.
- **Rationale & Recommendation:** Duplication is where drift starts: when one copy is edited, the others become false, and the reviewer cannot tell which copy governs. **Recommendation:** state each rule once in Requirements, reference it (`see FR-035`) from the contracts, and keep Success Criteria limited to measurable outcomes.

### Nit 4 — Coupling to a prompt-specific cap is pinned, not guarded
- **Severity:** 🟢 Nit
- **Reviewer Lens:** `egm-design`
- **Affected Scope:** `Line 180` (FR-018), `Line 362`, `Line 741`; `src/services/promptBuilder.ts:8,32–38`
- **Discrepancy Description:** FR-018 defines `topPatterns` as `selectActiveErrors(memory).slice(0, 3)`, and `selectActiveErrors` truncates to `MAX_ACTIVE_ERRORS = 5`, a prompt-budget constant. The verification plan pins the equality (`741`), which locks telemetry to that constant rather than protecting the top-three guarantee.
- **Rationale & Recommendation:** If the prompt budget ever drops to 2, telemetry silently under-reports and the pinned test still passes. **Recommendation:** either expose an uncapped selector and slice in `telemetry.ts`, or add an assertion that `MAX_ACTIVE_ERRORS >= 3` alongside the pin.

### Nit 5 — `invalid_llm_request` introduces a second TypeError convention
- **Severity:** 🟢 Nit
- **Reviewer Lens:** `egm-design`
- **Affected Scope:** `Line 216` (FR-048), `Line 220` (FR-052), `Line 483`; `src/services/llmClient.ts:37–39`
- **Discrepancy Description:** Config failures throw `TypeError("invalid_llm_config: <field> is not valid")`. FR-048 mandates `TypeError("invalid_llm_request: maxTokens ...")` — a new prefix and a new message shape — while FR-052 claims the “same `TypeError` boundary as the configured client factory”.
- **Rationale & Recommendation:** Two prefixes for one error class means callers cannot pattern-match one convention, and the “same boundary” claim is literally false. **Recommendation:** either adopt `invalid_llm_config: maxTokens is not valid` for symmetry or state that request and config failures are deliberately distinct and add `invalid_llm_request` to the documented error catalog.

### Nit 6 — “Thrown” vs “rejected” is ambiguous for an `async` function
- **Severity:** 🟢 Nit
- **Reviewer Lens:** `egm-style`
- **Affected Scope:** `Lines 219–220` (FR-051/FR-052), `Line 486`
- **Discrepancy Description:** `testLLMConnection` is declared `Promise<LLMClientResult<…>>` (474–477), so a `TypeError` inside it surfaces as a rejected promise. The text says “a thrown `TypeError`” and “MUST reject an invalid client configuration”, using both verbs for the same channel.
- **Rationale & Recommendation:** The test author must choose between `expect(fn).toThrow()` and `await expect(fn()).rejects`, and only one is correct. **Recommendation:** state “rejects with `TypeError`” once and use it consistently.

### Nit 7 — FR-003 requires rejecting an input the type system already excludes
- **Severity:** 🟢 Nit
- **Reviewer Lens:** `egm-design`
- **Affected Scope:** `Line 162` (FR-003), `Lines 282–298`
- **Discrepancy Description:** The signatures accept `string | null | undefined`; FR-003 additionally requires rejecting “non-string” values, which cannot be passed without a cast.
- **Rationale & Recommendation:** Either the parameter should be `unknown` (as `assertLanguageCode` does) or the requirement is untestable through the public API. **Recommendation:** drop “non-string” from FR-003, or type the parameter `unknown` and narrow inside.

### Nit 8 — Assumption 709 misattributes the language-code guard
- **Severity:** 🟢 Nit
- **Reviewer Lens:** `egm-style`
- **Affected Scope:** `Line 709`, `Line 204` (FR-039); `src/config/languagePresets.ts:75–85`; `src/services/googleDrive.ts`
- **Discrepancy Description:** The text says “The target-language code is already validated by Feature 004.” Feature 004 validates only codes typed into the custom-language control; `assertLanguageCode` guards file names in Feature 003's `memoryFileName`, and Feature 004's own review found the *persisted* code path unvalidated (`specs/004-bilingual-ui/review/critic_report.md:156`).
- **Rationale & Recommendation:** The defence-in-depth argument rests on a guard that is not where the text says it is, so a future reader may remove the local check. **Recommendation:** cite `assertLanguageCode` in `src/config/languagePresets.ts` and Feature 003's `memoryFileName` as the precedent for throwing rather than sanitizing.

### Nit 9 — The key tree's `…` leaves cannot fail the “no empty leaf” rule
- **Severity:** 🟢 Nit
- **Reviewer Lens:** `egm-structural`
- **Affected Scope:** `Lines 592–650`, `Line 233` (FR-062), `Lines 689–690` (SC-010)
- **Discrepancy Description:** Every leaf is shown as the literal `…`, described as “a localized leaf; it is not literal content”. FR-062 forbids empty leaves and FR-064 forbids verbatim copies, but no requirement pins any actual English or Spanish wording, and `…` is non-empty in both dictionaries.
- **Rationale & Recommendation:** An implementation can ship `"…"` for every new key and pass the parity and literal audits. **Recommendation:** state the minimum semantic content each new leaf must carry (e.g. the English label list in the contract) or add a test that rejects the placeholder character.

### Nit 10 — “Compliant TSV reader” has no standard behind it
- **Severity:** 🟢 Nit
- **Reviewer Lens:** `egm-style`
- **Affected Scope:** `Line 95` (US4.7), `Line 201` (FR-036), `Line 439`, `Line 685` (SC-006)
- **Discrepancy Description:** RFC 4180 governs CSV only. TSV has no quoting standard, and readers differ on whether a leading `"` is a quote or data. The requirements repeatedly assert what “a compliant TSV reader” returns without naming one.
- **Rationale & Recommendation:** The only oracle that matters is Anki's importer; an unfalsifiable conformance claim cannot be tested. **Recommendation:** define the oracle as Anki's importer (or the Rust `csv` crate with `delimiter = '\t'` and default quoting) and state it in assumption 708.

### Nit 11 — `downloadTextFile` is cited without path or role
- **Severity:** 🟢 Nit
- **Reviewer Lens:** `egm-style`
- **Affected Scope:** `Line 452` (recurring from `review/comprehension_report.md:40–43`)
- **Discrepancy Description:** The download-port section extends `DownloadPort` in `src/types/ui.ts` and then says “`downloadTextFile` MUST use the supplied MIME type” without stating that this is the default port implementation at `src/services/downloadTextFile.ts:1–2`.
- **Rationale & Recommendation:** Unfixed from the prior stage; a fresh reader cannot tell whether the named function is the default implementation or a separate service. **Recommendation:** add the path and the sentence “`downloadTextFile` is the default `DownloadPort` implementation”.

---

## Notes for the Elephant

- The document is unusually strong on determinism, reuse, and testability; most of its 80 FRs are mechanically assertable. The failures above are concentrated in **provenance** (no alternatives/risks/plan), **locale plumbing** (Blockers 3–4), and **probe fidelity** (Blocker 5) — not in the contract prose.
- Four findings are recurrences of defects graded Blocker/Major in earlier feature reviews (Alternatives, Risks, P1 ordering of the last story, `downloadTextFile` provenance). Fixing them in the shared template would stop the repetition.
- No source file or target document was modified during this review.
