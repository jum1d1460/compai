# Stage 5 — Initial Zoom Out Review

**Target:** `specs/001-second-brain/spec.md` (lines 1–220, full file)
**Standard:** `zoom-out-standard.md`
**Baseline:** `AGENTS.md` (project constitution; the repo has no README/context doc)
**Reviewer:** `egm-zoom-out` (round 2 after one retry for standard access)
**Codebase state verified:** `src/` holds only `App.tsx`, `main.tsx`, `test/setup.ts`; deps are `i18next ^27`, `react-i18next ^18`, `zustand ^5`. No schema library, no existing validator, migration, or parity utility. New components are legitimate; the findings are about scope and platform reuse.

## §0 Context Sufficiency — PASS
Objective and motivation are determinable: isolated memory per target language (US1), recovery from corrupt Drive files (US2), translatable shell (US3), pedagogy as data (US4). A naive reader can state what is being built and why.

## §1 Root Problem Focus — PASS, with one alignment defect (M3)

## Blockers

None. Round 1's blocker (standard unreadable) is withdrawn; the standard was applied in full.

## Major findings

### M1 — Speculative migration subsystem
- **Scope:** FR-021–FR-024 (L154–157), US2.4–US2.5 (L43–44), SC-005 (L204), Assumption L212.
- **Issue:** No version has shipped, so no legacy or `0` file can exist in any Drive account. The spec specifies a migrate/abort-registry/idempotence pipeline, including "if any migration step is unavailable… abort" (FR-024), which presupposes a registry of versioned steps.
- **Recommendation:** Keep `schema_version` as the constant required by FR-002. Delete the migrator until a second schema version or a real v0 artifact exists.

### M3 — `ui_locale` default contradiction; Spanish hardcoded in two layers
- **Scope:** FR-013 (L143) vs FR-031 (L167), Assumptions L211.
- **Issue:** FR-013 has the factory default `ui_locale` to `es`, so a stored value always exists and FR-031's "else browser preferred language" branch is unreachable as written. Spanish appears both as a factory default and as the terminal fallback, while the constitution mandates "NEVER hardcode English or Spanish".
- **Recommendation:** Resolve in one place. A single locale-resolution function whose terminal default is the only literal; derive the factory value from it. Highest-value fix in the document.

### M4 — Bespoke plural-category parity
- **Scope:** FR-029/FR-030 plural clauses (L165–166), SC-004 (L203).
- **Issue:** Detecting "same plural categories per pluralized key" requires parsing i18next `_one`/`_other` suffixes and consulting `Intl.PluralRules` per locale, for a feature that ships zero pluralized keys.
- **Recommendation:** Validate key set and placeholder sets now. Add the plural clause with the first pluralized key.

### M7 — Producer-owned error/collocation policy placed in the loader
- **Scope:** FR-006/FR-007 (L125–126), Edge Cases L104–L107, reason `dropped_entries` (FR-017 L150).
- **Issue:** Drop-on-missing-field, first-occurrence-wins dedupe, and `occurrences` numeric policing are entry-lifecycle rules owned by the future error-tracking producer, which the same document excludes at L190.
- **Recommendation:** Loader validates shape only; per-entry policy belongs to the ledger owner. This also removes about five mandatory test cases.

### M8 — Reinventing i18next platform behavior
- **Scope:** FR-031 (L167), FR-032 (L168), US3.5 (L62), Edge Cases L109–L110.
- **Issue:** `i18next` is already a dependency, and its `fallbackLng`, `missingKeyHandler`/`saveMissing`, and `parseMissingKeyHandler` cover locale fallback, rendering the key path when missing from both dictionaries, and missing-key diagnostics. The spec instead specifies an ordered custom resolver and custom missing-key rendering.
- **Recommendation:** State the behavior ("fallback to `es`; report missing keys through the i18n runtime's missing-key hook") and forbid a parallel resolver. Verify the exact v27 API during planning.

### M9 — Two independent subsystems bundled in one spec
- **Scope:** Whole document; boundary visible at the Success Criteria split (SC-001/002/005/006 memory core vs SC-003/004/008 i18n foundation).
- **Issue:** The i18n foundation consumes nothing from `CompAIMemory` except the `ui_locale` token; the memory core needs no locale machinery. Bundling them makes one gate cover four subsystems, which is the mechanical cause of the 23 reason codes × 20+ malformed inputs × parity matrix in one document.
- **Recommendation:** Split into `001-second-brain` (model + factory + defensive load) and a separate i18n-foundation spec, or record the bundling rationale in Assumptions so reviewers stop re-litigating it.

## Nit findings

### N-M2 — Wiki/Markdown content in i18n dictionaries (downgraded)
- **Scope:** FR-034 (L170), L192.
- **Revision:** Round 1 called this overreach; it is not. Constitution §4.A explicitly lists "Wiki documentation" among strings that must reside in the locale dictionaries. Residual concern is sequencing: scope FR-034 to shell-level copy and leave long-form doc storage to the wiki feature, or the first wiki page lands in a parity-checked string leaf.

### N-M5 — "Parity check in the build" (downgraded)
- **Scope:** FR-035 (L171).
- **Revision:** A Vitest case under `src/test/` both runs in `pnpm test:run` and fails the build, so no fourth gate is forced. State the implementation as "a test in the existing suite" so nobody adds a bespoke CI script.

### N-M6 — "Zero destructive writes" as a measured outcome (downgraded)
- **Scope:** FR-026 (L159), SC-001 (L200), SC-006 (L205), US2.1/US2.3.
- **Revision:** FR-026 is a legitimate guardrail and should stay. The defect is narrower: with Drive writes out of scope (L188), "zero destructive writes" is unmeasurable as written. Restate SC-001/SC-006 as load purity (side-effect free, returns diagnostics) and keep FR-026.

### N1 — Duplicate-JSON-key policy
- **Scope:** Edge Cases L93.
- "Last occurrence wins" is `JSON.parse` behavior, not a product decision. Noise at the wrong altitude.

### N2 — Repository-audit criteria as success criteria
- **Scope:** SC-007 (L206), SC-008 (L207).
- Not automatable; overlaps the constitution's lint/type gates. Belongs in a contributor checklist.

### N3 — "At least 20 malformed-input cases"
- **Scope:** SC-001 (L200).
- Counts test cases rather than behaviors. Tie it to the FR-017 reason-code list.

### N4 — `same_language_pair` warning
- **Scope:** L101, FR-017.
- Speculative UX for a state with no defined consumer; arguably the product should refuse rather than warn.

### N5 — No stated alignment source
- **Scope:** Whole document; only L216 touches the constitution, and only for the filename convention.
- Add one line naming `AGENTS.md` as the governing constitution and asserting §4.A/§4.B conformance, so reviewers do not have to re-derive it.

### N6 — Diagnostic payload left undefined
- **Scope:** FR-015 (L148) vs US2.2 (L41), US3.2 (L59), FR-030 (L166).
- FR-015 defines only "a stable machine-readable reason code", yet three scenarios require a payload (repaired field, key name, file name). Two implementers would produce two different `Diagnostic` shapes. Fix is one sentence: define `Diagnostic` as `{ code, field_path?, key?, file? }`.

## Dimensions explicitly sound

- **Premature optimization:** none. No caching, sharding, async queues, or background work proposed.
- **Minimalist data flow:** `LoadResult` (memory + origin + ordered diagnostics) is the minimum viable return. The only flow complaint is the feature bundling in M9.
- **No data-model dead-end:** six fixed top-level fields (FR-001), ignorable unknown keys (L98), additive-only evolution (FR-022) form an interface that can grow without breaking readers.
- **Codebase reuse:** no reusable artifact exists yet (verified). Reuse targets are i18next (M8) and the existing Vitest gate (N-M5). Directory placement matches `src/config/` and `src/services/`.
- **Pattern consistency:** preset-as-data (FR-010, FR-014, SC-007) matches the constitution's "pedagogy parameters read dynamically… never hardcoded" rule.

## Severity counts

| Severity | Count |
| --- | --- |
| Blocker | 0 |
| Major | 6 (M1, M3, M4, M7, M8, M9) |
| Nit | 6 (N-M2, N-M5, N-M6, N1–N6) |

## Top three

1. **M3** — the contradiction makes FR-031 dead code and violates the no-hardcoded-language rule.
2. **M1** — a migration pipeline for files that cannot exist before launch.
3. **M8** — a bespoke locale resolver duplicating an existing dependency.
