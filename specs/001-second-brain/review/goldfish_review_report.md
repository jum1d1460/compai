# Goldfish Annotated Review Report

**Target:** `specs/001-second-brain/spec.md` (lines 1–220, full file)
**Findings source:** `specs/001-second-brain/review/zoom_out_report.md` (Stage 5, revised round)
**Resolution mode:** Elephant evaluation of each finding; no finding was escalated.
**Status:** resolved — 9 fixes applied, 4 contested, 2 declined, Stage 6 majors 1–3 applied

## Resolution log

| Finding | Decision | Applied |
| --- | --- | --- |
| M1 speculative migration | PROPOSE FIX | FR-021–024 rewritten as legacy normalization; registry removed; US2.4/2.5, SC-005, edge case, Assumptions, FR-017 aligned |
| M3 locale default contradiction | PROPOSE FIX | FR-013 now delegates to FR-031; resolver is the single source; Assumptions updated |
| M4 plural parity | PROPOSE FIX | FR-029/FR-030 scoped to keys with plural suffixes |
| M7 ledger entry policy | CONTEST | No change: load-time shape validation, not ledger lifecycle |
| M8 i18next reinvention | PROPOSE FIX | FR-031/FR-032 require i18next configuration and forbid a parallel resolver |
| M9 bundled subsystems | CONTEST | No change: AGENTS.md §4 and the feature name define the scope |
| N-M2 wiki in dictionaries | CONTEST | No change: AGENTS.md §4.A mandates it |
| N-M5 parity build gate | PROPOSE FIX | FR-035 now names a Vitest test, no new script |
| N-M6 zero writes metric | PROPOSE FIX | SC-001/SC-006 restated as "calls no write API" |
| N1 duplicate JSON keys | DECLINE | No change: deliberate contract statement |
| N2 audit success criteria | DECLINE | No change: both are auditable by review |
| N3 test-count metric | PROPOSE FIX | SC-001 tied to FR-017 reason codes |
| N4 same_language_pair | CONTEST | No change: valid learner configuration, warning is correct |
| N5 alignment source | PROPOSE FIX | Assumptions now names AGENTS.md |
| N6 diagnostic payload | PROPOSE FIX | `Diagnostic` entity added; FR-015 references it |
| S6-1 fallback ambiguity | PROPOSE FIX | FR-031 defines matching, unsupported-as-absent, fallback reporting; US3.5 and edge case aligned |
| S6-2 preset_source contradiction | PROPOSE FIX | US1.3 and FR-011 report `generic_preset` through the loader |
| S6-3 factory rejection contract | PROPOSE FIX | US1.4 and FR-009 define the `TypeError` contract and `invalid_target_language_code` |

## Summary

| Category | Count |
| --- | --- |
| PROPOSE FIX | 9 |
| CONTEST | 4 |
| DECLINE | 2 |
| ESCALATE | 0 |

The proposed edits keep the specification's intent and shrink it where it specifies machinery for states that cannot exist yet. Contests cite evidence a reviewer can read (`AGENTS.md`, the spec's own FRs) rather than intent.

---

## Prioritized Findings & AI Suggestions

### M1 — Speculative migration subsystem
**Reviewer:** `egm-zoom-out` — Severity: Major
- **Affected Scope:** FR-021–FR-024 (L154–157), US2.4–US2.5 (L43–44), SC-005 (L204), Edge Cases L94–L95, Assumptions L212.
- **Discrepancy Description:** No version has shipped, so no legacy/`0` file exists in any Drive account. The spec specifies a migrate/abort-registry/idempotence pipeline, including "if any migration step is unavailable… abort" (FR-024), which presupposes a versioned-step registry.
- **Rationale:** YAGNI. A framework for data that cannot exist adds tests and code with no failure mode to prevent.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** The legacy branch is still worth one normalization rule, because a hand-written file with no `schema_version` is plausible. The fix keeps that single rule and deletes the registry, abort rule, and idempotence contract that only a multi-version migrator needs.
- **Proposed Edit:**
  - Location: FR-021–FR-024 (L154–157) — replace the four FRs with two:
    - **FR-021**: A record whose `schema_version` is missing, `null`, or `0` MUST be validated as version 1: every valid known field is preserved, genuine gaps are filled from the preset, and each filled field is reported as `repaired_field`. No versioned migration registry ships in this feature.
    - **FR-022**: A future schema version MUST add an explicit migration step in the feature that introduces it; this specification defines no migration path beyond the legacy-to-1 normalization above.
  - Location: US2.4 (L43) — reword to "Given a legacy file with no `schema_version` but valid known fields, the loader normalizes it to version 1, preserves every valid known field, fills only the missing ones, and reports `repaired_field` per filled field."
  - Location: US2.5 (L44) — replace with "Given a record already at version 1, re-validating it yields a deeply equal record and no diagnostics."
  - Location: SC-005 (L204) — reword to "Re-validating an already-current memory produces a deeply equal record and reports no `repaired_field` or migration diagnostic."
  - Location: Edge Cases L94/L95 — keep "missing or `null` version treated as unversioned"; drop the "migrated" reason in favor of `repaired_field`.
  - Location: Assumptions L212 — replace with "The only legacy shape that must be normalized is the unversioned/`0` shape; versioned migration starts with the second schema version."
  - Location: FR-017 (L150) — remove `migrated` from the required reason-code list.

### M3 — `ui_locale` default contradiction; Spanish hardcoded twice
**Reviewer:** `egm-zoom-out` — Severity: Major
- **Affected Scope:** FR-013 (L143) vs FR-031 (L167), Assumptions L211.
- **Discrepancy Description:** FR-013 has the factory default `ui_locale` to `es`, so a stored value always exists and FR-031's "else browser preferred language" branch is unreachable. Spanish also appears both as a factory default and as the terminal fallback, against the constitution's "NEVER hardcode English or Spanish".
- **Rationale:** One fact with two sources of truth produces dead code and a constitution violation.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Keep the factory parameter optional, but have it call the same resolver that FR-031 defines. The resolver's terminal `es` is the single literal.
- **Proposed Edit:**
  - Location: FR-013 (L143) — replace the default clause with: "when absent it MUST obtain `ui_locale` from the locale resolver defined in FR-031 and the native language from the language configuration layer; the terminal `es` literal appears only inside that resolver."
  - Location: FR-031 (L167) — append: "The resolver MUST be the only place that names a default locale."
  - Location: Assumptions L211 — append "and the resolver in FR-031 is the single source of the default."

### M4 — Bespoke plural-category parity
**Reviewer:** `egm-zoom-out` — Severity: Major
- **Affected Scope:** FR-029/FR-030 plural clauses (L165–166), SC-004 (L203).
- **Discrepancy Description:** Detecting "same plural categories per pluralized key" requires parsing i18next `_one`/`_other` suffixes and consulting `Intl.PluralRules` per locale, while this feature ships zero pluralized keys.
- **Rationale:** YAGNI. The check has nothing to check until a pluralized key exists.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Keep the parity contract, but scope the plural clause to keys that actually carry plural suffixes. The rule then costs one conditional, not a subsystem.
- **Proposed Edit:**
  - Location: FR-029 (L165) — append: "Plural-category comparison applies only to keys that carry i18next plural suffixes; the shipped dictionaries contain none in this feature."
  - Location: FR-030 (L166) — append: "A plural-category mismatch is reported only for keys that carry plural suffixes."

### M7 — Producer-owned error/collocation policy in the loader
**Reviewer:** `egm-zoom-out` — Severity: Major
- **Affected Scope:** FR-006/FR-007 (L125–126), Edge Cases L104–L107, `dropped_entries` (FR-017 L150).
- **Discrepancy Description:** Drop-on-missing-field, first-occurrence-wins dedupe, and `occurrences` policing are called entry-lifecycle rules owned by a future producer.
- **Rationale:** Separation of concerns; the same document excludes ledger update rules at L190.
- **AI Suggestion:** CONTEST
- **Justification:** The out-of-scope item is *updating* ledger entries from model feedback (changing occurrences, status, last_seen), not *validating* the record on load. FR-001, FR-006, and FR-007 define the record shape; FR-015 requires a usable `CompAIMemory`; a loader that keeps structurally invalid entries cannot satisfy either. Shape validation and entry triage are the same load-time work. No file the reviewer can read assigns entry validation to a different owner.

### M8 — Reinventing i18next platform behavior
**Reviewer:** `egm-zoom-out` — Severity: Major
- **Affected Scope:** FR-031 (L167), FR-032 (L168), US3.5 (L62), Edge Cases L109–L110.
- **Discrepancy Description:** The spec specifies an ordered custom resolver and custom missing-key rendering, while `i18next` already provides `fallbackLng`, `missingKeyHandler`, and `parseMissingKeyHandler`.
- **Rationale:** Platform reuse; a parallel resolver is a second failure surface.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** The behavior contract is correct; only the implementation boundary is unclear. One sentence forbids the parallel resolver without weakening the acceptance criteria.
- **Proposed Edit:**
  - Location: FR-031 (L167) — append: "The implementation MUST configure i18next (`fallbackLng`, `missingKeyHandler`) to deliver this order; a parallel locale resolver MUST NOT be built."
  - Location: FR-032 (L168) — append: "Missing-key rendering MUST use the i18next missing-key hook."

### M9 — Two independent subsystems bundled in one spec
**Reviewer:** `egm-zoom-out` — Severity: Major
- **Affected Scope:** Whole document; Success Criteria split at SC-001/002/005/006 vs SC-003/004/008.
- **Discrepancy Description:** The i18n foundation consumes only the `ui_locale` token; the memory core needs no locale machinery. One gate covers four subsystems.
- **Rationale:** Simplicity; the bundling is the mechanical cause of the document's size.
- **AI Suggestion:** CONTEST
- **Justification:** `AGENTS.md` §4 defines memory, services, and locale dictionaries as parts of one architecture, and the feature is named "Second Brain Core & i18n Foundation". Nothing in the constitution requires one subsystem per spec, and the user already selected this scope. Splitting is a product decision, not a defect; the spec's Assumptions can record the rationale if desired.

### N-M2 — Wiki/Markdown content in i18n dictionaries
**Reviewer:** `egm-zoom-out` — Severity: Nit
- **Affected Scope:** FR-034 (L170).
- **Discrepancy Description:** Forcing Wiki/Markdown content through `es.json`/`en.json` invites unbounded dictionary growth and parity failures on doc edits.
- **Rationale:** Architectural dead-end for long-form content.
- **AI Suggestion:** CONTEST
- **Justification:** `AGENTS.md` §4.A explicitly lists "Wiki documentation" among the strings that must reside in the locale dictionaries. FR-034 conforms to the constitution. Long-form wiki content is not in this feature's scope, so the sequencing concern does not apply here.

### N-M5 — "Parity check in the build"
**Reviewer:** `egm-zoom-out` — Severity: Nit
- **Affected Scope:** FR-035 (L171).
- **Discrepancy Description:** A separate build-gating script adds a fourth command and a second failure surface.
- **Rationale:** The constitution already runs `test:run`, `tsc`, and `oxlint`.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** State the implementation as a test in the existing suite so nobody adds a bespoke CI script.
- **Proposed Edit:**
  - Location: FR-035 (L171) — replace with "The parity check MUST be a test in the existing Vitest suite, so `pnpm test:run` fails when parity is broken; no separate build script is introduced."

### N-M6 — "Zero destructive writes" as a measured outcome
**Reviewer:** `egm-zoom-out` — Severity: Nit
- **Affected Scope:** SC-001 (L200), SC-006 (L205), US2.1/US2.3.
- **Discrepancy Description:** With Drive writes out of scope (L188), "zero destructive writes" is unmeasurable as written.
- **Rationale:** A success criterion must be observable in the implemented surface.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Keep FR-026 as a guardrail, restate the metrics as load purity.
- **Proposed Edit:**
  - Location: SC-001 (L200) — replace "zero destructive writes" with "the load path calls no write API".
  - Location: SC-006 (L205) — replace "triggers zero writes and zero data loss on the original file" with "is returned as an unsupported record while the load path calls no write API".

### N1 — Duplicate-JSON-key policy
**Reviewer:** `egm-zoom-out` — Severity: Nit
- **Affected Scope:** Edge Cases L93.
- **Discrepancy Description:** "Last occurrence wins" is `JSON.parse` behavior, not a product decision.
- **Rationale:** Noise at the wrong altitude.
- **AI Suggestion:** DECLINE
- **Justification:** The line is a deliberate contract statement: it stops an implementer from adding duplicate-key detection and a new failure mode. One line is cheaper than an ambiguity.

### N2 — Repository-audit criteria as success criteria
**Reviewer:** `egm-zoom-out` — Severity: Nit
- **Affected Scope:** SC-007 (L206), SC-008 (L207).
- **Discrepancy Description:** Not automatable; overlaps lint/type gates.
- **Rationale:** Success criteria should be measured, not reviewed.
- **AI Suggestion:** DECLINE
- **Justification:** SC-008 is checkable with grep plus review, and the constitution's `oxlint`/`tsc` gates do not detect leaked user-facing string literals. SC-007 is a changed-file review, which is how the constitution's own SDD gate works. Both are auditable as written.

### N3 — "At least 20 malformed-input cases"
**Reviewer:** `egm-zoom-out` — Severity: Nit
- **Affected Scope:** SC-001 (L200).
- **Discrepancy Description:** Counts test cases rather than behaviors; invites padding.
- **Rationale:** Tie the metric to behavior.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Point the metric at the reason codes instead of a count.
- **Proposed Edit:**
  - Location: SC-001 (L200) — replace "at least 20, including every negative case in Edge Cases" with "every reason code in FR-017 that the input can produce, including every negative case in Edge Cases".

### N4 — `same_language_pair` warning
**Reviewer:** `egm-zoom-out` — Severity: Nit
- **Affected Scope:** Edge Cases L101, FR-017.
- **Discrepancy Description:** Speculative UX for a state the product arguably should refuse.
- **Rationale:** No consumer defined.
- **AI Suggestion:** CONTEST
- **Justification:** A heritage speaker or a false beginner can legitimately study their native language; refusing the configuration would block a valid learner. A non-blocking warning is the correct behavior, and it already has a consumer: the diagnostic list returned by the loader.

### N5 — No stated alignment source
**Reviewer:** `egm-zoom-out` — Severity: Nit
- **Affected Scope:** Whole document; only L216 cites the constitution, for the filename convention.
- **Discrepancy Description:** The spec does not name the governing constitution.
- **Rationale:** Future reviewers should not have to re-derive alignment.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** One Assumptions bullet closes the gap.
- **Proposed Edit:**
  - Location: Assumptions, after L216 — add: "The governing constitution is `AGENTS.md` at the repository root; this specification conforms to §4.A (i18n dictionaries) and §4.B (Drive persistence)."

### N6 — Diagnostic payload left undefined
**Reviewer:** `egm-zoom-out` — Severity: Nit
- **Affected Scope:** FR-015 (L148) vs US2.2 (L41), US3.2 (L59), FR-030 (L166).
- **Discrepancy Description:** FR-015 defines only a reason code, yet three scenarios require a field name, key, or file name.
- **Rationale:** Two implementers would produce two `Diagnostic` shapes.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Define the shape once in Key Entities and reference it from FR-015.
- **Proposed Edit:**
  - Location: FR-015 (L148) — append: "Each diagnostic MUST conform to the `Diagnostic` entity defined below."
  - Location: Key Entities (after L183, `LoadResult`) — add: "**Diagnostic**: `{ code, field_path?, key?, file? }` — a stable reason code plus the optional field path, dictionary key, or file name that locates the problem."
