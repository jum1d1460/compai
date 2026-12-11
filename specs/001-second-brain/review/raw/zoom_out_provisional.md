# Zoom-Out Audit — `specs/001-second-brain/spec.md` (PROVISIONAL, round 1)

> Standard `zoom-out-standard.md` was unreadable during this round (external-directory permission). Findings derive from persona audit vectors only. Superseded by the retry in `zoom_out.md` if that round completed.

Baseline: `/home/jumidi/Code/compai/AGENTS.md`. Code search confirms a greenfield `src/` (`App.tsx`, `main.tsx`, `test/setup.ts` only) with deps limited to `i18next`/`react-i18next`/`zustand` — no existing validator, migration, or parity utility to reuse, so "new component" proposals are legitimate at the component level.

## Blocker

**B1 — Standard not applied** (`zoom-out-standard.md`, whole document). Findings below are derived from the persona's audit vectors only; any standard-specific criteria are unverified.

## Major

**M1 — Speculative migration subsystem** (FR-021–FR-024, US2.4–5, SC-005, Assumptions L212). No shipped version, therefore no legacy/`0` files exist in the wild. A full migrate/abort/idempotence pipeline is built for data that cannot exist. Keep `schema_version` as a constant (FR-002) and defer the migrator until a real v0 artifact or a second schema version appears.

**M2 — Documentation routed through i18n dictionaries** (FR-034, and the "Wiki" mention). Forcing Wiki/Markdown content to resolve from `es.json`/`en.json` is an architectural dead-end: unbounded dictionary growth, markdown embedded in JSON leaves, and doc edits become parity-check failures. Reuse: per-locale markdown content files loaded by the future Wiki feature; defer entirely.

**M3 — Contradictory `ui_locale` defaults** (FR-013 vs FR-031; Assumptions L211). FR-013 has the factory default `ui_locale` to `es`, so a stored value always exists and FR-031's "else browser preferred language" branch is unreachable. Worse, Spanish is hardcoded in two layers (factory + resolution chain), directly contradicting the constitution's "NEVER hardcode English or Spanish" and FR-014's own no-duplicated-literals rule. Pick one source of truth (single resolution function) and derive the factory default from it.

**M4 — Bespoke plural-category parity** (FR-029/FR-030 plural clause, SC-004). Requires parsing i18next `_one`/`_other` suffixes against `Intl.PluralRules`; no pluralized key exists in this feature's scope. Premature optimization of a check with nothing to check. Validate key set + placeholders now; add plural validation with the first pluralized key.

**M5 — Parity check as a new build step** (FR-035). The constitution's Gate 4 already runs `test:run`, `tsc`, `oxlint`. A separate build-gating script adds a fourth command and a second failure surface. Reuse: ship parity as a Vitest case under `src/test/` so it fails `pnpm test:run` for free.

**M6 — Success criteria assert behavior that is out of scope** (SC-001, SC-006 "zero destructive writes"; US2.1/2.3 "does not overwrite"). Writing to Drive is explicitly Out of Scope (L188), so these are tautological assertions with no write path to exercise. Restate as "load is pure / returns diagnostics" or move write-safety to the persistence feature.

**M7 — Error-ledger and collocation entry-level repair policy before any producer exists** (FR-006, FR-007, edge cases L104–L107, `dropped_entries`/duplicate-id rules). Out of Scope already excludes ledger update rules, yet drop-on-missing-field, first-occurrence-wins dedupe, and `occurrences` numeric policing are fully specified and must be individually tested. Validate array-of-objects shape only; defer per-entry policy to the error-tracking feature.

## Nit

**N1 — Duplicate JSON key policy** (Edge Cases L93). "Last occurrence wins" is `JSON.parse` behavior, not a product decision. Documentation noise / altitude drop.

**N2 — Repository-audit and changed-file-review criteria in a behavior spec** (SC-007, SC-008). Not automatable and overlapping with the constitution's lint/type gates; belong in a contributor checklist.

**N3 — "at least 20 malformed-input cases"** (SC-001). Counts test cases rather than behaviors, which invites padding. Tie to the enumerated reason codes in FR-017 instead.

**N4 — `same_language_pair` warning** (L101, FR-017). Speculative UX for a state the product arguably should refuse; no consumer defined.

## Dimensions that are sound

- **Context sufficiency**: adequate — priorities, "Why this priority", and Assumptions give a naive reader enough to act; code search confirms the greenfield assumptions.
- **Root problem focus**: the spec targets the actual bottleneck (per-language isolated memory + defensive load in a zero-backend app), not symptoms.
- **Altitude**: predominantly at spec level (observable behavior, reason codes, preset table); only N1 dips into implementation incidental detail.
- **Reuse/anti-wheel**: directory layout aligns with the constitution (`src/config/` presets, `src/services/`), and no external schema library (zod/ajv) is demanded — plain strict-TS guards are the right call, so no dependency should be added here.
- **YAGNI on core model**: the strict `CompAIMemory` shape and preset catalogue are directly required by every downstream feature — not speculative.

## Summary

Counts: 1 Blocker, 7 Major, 4 Nit. Blocker is a process failure (standard unreadable), so the round is not clean regardless of content.
