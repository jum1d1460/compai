# Comprehension Test — Feature 007: Mobile-First App Shell, Hidden Navigation & Session History Calendar

**Stage**: 6 (Comprehension Test)
**Target**: `specs/007-mobile-app-shell-calendar/spec.md` (lines 1–255)
**Standard**: none
**Context**: None supplied; reader used only the target document and the files it references.

**What this proposes**

The author proposes a mobile-first redesign of the CompAI app shell, plus a per-date history layer. A returning learner should land directly in today's practice session (a composer, the conversation, and three-tier corrections) and reach everything else through a hidden drawer opened from a minimal header (logo + name, compact target-language selector, Google Drive status pill, menu button). A footer exposes four translated help entries; the drawer holds Today's Session, Voice Bridge, Second Brain & Anki, Settings, and the interface-language selector. Practice turns are persisted additively as `sessions` inside the existing per-language memory file via a backward-compatible migration, and a compact week/month calendar marks days with sessions and lets the learner review past days read-only, with an obvious return to today. Everything must be bilingual through `es.json`/`en.json` with no hardcoded copy, keyboard-accessible, and covered by Given/When/Then tests.

**How the existing system works, per this document**

CompAI is an existing single-page app with a "tabbed workspace" of four work areas (a writing studio, Voice Bridge, Second Brain/Wiki including an Anki export, and Settings), per-language memory records stored in a JSON file in the learner's Google Drive, and existing save, cache, backup, offline-fallback, parity-check, status-announcement, and pedagogy-update paths. The document states that all of this stays untouched except for an additive `sessions` field and the routing of turns into it, and it defines most new requirements by contrast with these existing pieces ("exactly as the existing studio does", "the existing synchronization states"). A fresh reader's takeaway is therefore: a working app exists whose internals I must not break, but whose internals I cannot see, inspect, or verify from this document, and whose concrete TypeScript contracts are deferred to a `plan.md` that is not supplied. The document is behaviorally legible, but a large share of its acceptance criteria can only be checked by someone who already knows the codebase.

### Findings

#### Blocker

1. **The baseline system being redesigned is never described; acceptance criteria are defined only relative to it.**
   Affected scope: lines 15, 19, 25, 60, 80–82, 131–132, 145, 180, 193, 195, 228, 247–248.
   Undefined project-specific terms used as the reference point for MUST criteria: "the compa"/tutor persona (15, 208, 226), "the existing studio" (25), "existing pedagogy update path" (180), "error ledger", "collocations", "pedagogy", "profile" (80, 228, 240), "Second Brain" (60, 228, 248), "Voice Bridge" (34, 43, 156), "Anki" (34, 43, 156, 248), "the existing parity check" (111, 193), "the existing status-announcement pattern" (195), "existing synchronization states (local-only, syncing, saved, offline, error)" (145), and "the existing save, cache, backup, and restore paths" (173). A reader with zero institutional knowledge cannot evaluate, e.g., US1 AC3, US1 AC5, FR-005, FR-031, or FR-043, because the required behavior is "the same as X" where X is never defined. This is not a missing link to external docs; no document anywhere in the supplied scope defines these.

#### Major

2. **Normative data contracts are delegated to a file that does not exist.**
   Affected scope: lines 198–200, 255.
   The document says the "exact TypeScript declarations and file placement are defined in `plan.md`" and repeats this at the end, but `specs/007-mobile-app-shell-calendar/` contains only `spec.md`; there is no `plan.md`. The conceptual shapes in lines 202–221 are paraphraseable, but anything requiring the exact declarations (field optionality, naming, placement) cannot be verified, and the reference has no path or link.

3. **The "one session per date" rule contradicts the "multiple sessions per date" concept, and no rule tells the reader how multiple sessions arise.**
   Affected scope: US4 AC4 (line 91), Edge Cases (line 123), Key Entities (line 225), SC-007 (line 242), FR-025 (line 171).
   Line 91 says a new turn is appended to the same session "rather than creating a second session for the same date", and FR-025 says exactly one session is created if none exists. Yet line 225 says "multiple sessions may exist for the same date", line 123 specifies how to group them, and SC-007 requires rendering "20 sessions of 10 turns each" for one day. The document never explains how a second session for a date can come into being (import, merge, clock change?). A reader cannot decide which invariant to implement or test.

4. **Ordering "most recent first inside a date" is impossible with the declared session fields.**
   Affected scope: line 74 against lines 202–210, 225.
   `StudySession` carries only `id`, `date`, and `turns`; there is no timestamp on sessions or turns, and `date` cannot order two sessions on the same day. The acceptance criterion nevertheless requires deterministic "most recent first inside a date" ordering. The ordering key is missing from the contract.

5. **A data-loss behavior is specified as an undecided disjunction.**
   Affected scope: line 124, against FR-023 (line 169).
   For a malformed or missing correction tier, the edge case says "the affected turn is dropped or the correction is omitted" — two different, mutually exclusive outcomes with different data-loss consequences. FR-023 only says malformed entries are dropped. A reader cannot determine which entry is dropped or whether a turn with one bad correction survives.

6. **Drawer behavior on target-language change is untestable as written.**
   Affected scope: line 129, against FR-039 (line 188).
   "The drawer closes or remains consistent" leaves the observable outcome open. FR-039 only addresses the calendar. No acceptance criterion resolves whether the drawer stays open; a test cannot assert an "or".

7. **The lossless-migration criterion is internally incoherent.**
   Affected scope: US4 AC1 (line 88), FR-022 (line 168), SC-005 (line 240).
   "Every pre-existing field is byte-for-byte equivalent in meaning" mixes a byte-level guarantee with a semantic one. If serialized bytes are compared, key order/whitespace make the test fail for a semantically identical record; if meaning is compared, "byte-for-byte" is not the criterion. Since this is the acceptance test for not damaging learner-owned data, a reader cannot know what is actually being asserted.

8. **The pedagogical controls are named but never defined, while an acceptance criterion requires matching behavior the reader cannot see.**
   Affected scope: lines 15, 24–25, 180–181.
   "Register", "domain context", and "strictness" appear as stored settings, but the document never says what they mean, what values they take (free text, enum, preset list), or what their effect is; US1 AC3 requires the redesign to update memory "exactly as the existing studio does". The reader is asked to reproduce semantics that are not stated.

9. **The assumption that only entry points move contradicts the restructuring required by the today view.**
   Affected scope: line 248, against lines 15, 24, 179–181.
   The assumption says the current four work areas "keep their behavior; only their entry point moves behind the drawer", but FR-030/FR-031 and US1 AC2–AC3 relocate the studio's pedagogical controls into a collapsed secondary bar and make the composer/conversation the primary surface. A reader cannot tell whether the existing writing area is being re-laid-out (and how far it may change) or preserved exactly.

#### Nit

10. **Undefined persona term.** "compa" is used as the tutor's name/role (lines 15, 208) without explanation, and the same actor is called "the tutor" elsewhere (lines 68, 166, 226). Affected scope: 15, 68, 166, 208, 226.

11. **Unexplained acronyms/jargon used as normative requirements.** `rel-noopener-safe` (line 51) and "safe external-link relationship" (line 149); "inline vector asset" (line 141) — the input at line 9 says SVG, the body never does. Affected scope: 51, 141, 149.

12. **Forward references to "three-tier corrections" before any definition, and residual ambiguity about whether all three tiers always appear.** Used at lines 15, 26, 68; defined only at lines 167 and 214; line 166 says "zero-or-more corrections with their three tiers", which can be read as one correction per tier or corrections each carrying a tier. Affected scope: 15, 26, 166–167, 210–214.

13. **Priority scale never defined, and every story is P1.** Lines 13, 32, 56, 78, 99 all say "Priority: P1" with no legend explaining the scale or why nothing is lower. A reader cannot interpret the ranking.

14. **Inconsistent names for the same diagnostics.** "repairable-field notice" (88, 168), "repair notice" (119), "repairable-field diagnostic" (220); "dropped-entries notice" (90, 124, 169) vs "dropped-entries diagnostic" (221). Affected scope: 88, 90, 119, 168–169, 220–221.

15. **`SessionTurn.id` is normative in the data contract but absent from the functional requirement, with no duplicate rule.** Lines 207–208 require a unique turn id; FR-020 (line 166) does not mention it, and unlike sessions (FR-024, line 170) no duplicate-id validation is specified for turns.

16. **`schema_version` is referenced as a requirement subject but is absent from the data contracts.** Line 168 says "The schema version and the migration routine MUST accept records written before history existed", but lines 198–221 never list a version field or its current value, so a reader cannot tell whether a version bump is required.

17. **The `<lang>` filename token and `language_config.target_language.code` are never defined.** Lines 94, 173, 218 use `compai_memory_<lang>.json`; line 218 keys the record by a `language_config.target_language.code` path that is not described anywhere in the document. Affected scope: 94, 173, 218.

18. **"Durable store" vs. "local cache" conflict.** Line 82 says the user's Drive is the "only durable store", while lines 94 and 132 describe a local cache that history is read from when Drive is unavailable. A reader cannot tell whether local data survives a reload.

19. **"Model configuration" is used as a defined object but never defined.** Lines 26 ("complete model configuration"), 49, 131, 147 treat it as a known artifact; the supplied input mentions "LLM/DeepSeek" (line 9), but the body never states its contents (endpoint, key, model name).

20. **The Drive pill's action is specified with an undefined condition.** FR-005 (line 145) requires "an action to connect or open Settings when appropriate" and lists five synchronization states without saying which state maps to which action.

21. **Week-strip boundaries are unspecified.** Line 66 requires a "seven-day strip containing today" but never states the week's first day or whether it follows the interface locale; two implementations will disagree on the test outcome.

22. **"Four work areas" is never enumerated, and the mapping to the drawer's destinations is only partially stated.** Line 248 refers to "the current four work areas" and separately says "Second Brain & Anki" corresponds to "the existing Second Brain/Wiki area"; the other three are only inferable. A reader cannot confirm that "Today's Session" is the existing studio rather than a new area.

23. **Documentation source is optional and ambiguous.** Line 252 says repository documentation "may" back the in-app viewer while all displayed copy must be translated through the dictionaries; the reader cannot tell whether the visible documentation bodies are i18n keys, converted files, or both. ("The project's existing public repository", line 253, is likewise unverifiable from the document.)

24. **Autofocus requirement is implied but conflicts with the interaction count.** US1's Independent Test (line 19) says the composer is already "focused" on open, while SC-001 (line 236) counts "focus the composer" as one of the two interactions. A reader cannot tell whether autofocus is required.

25. **Component and function names in the input are never connected to the body.** Line 9 names `TopBar`, `AppFooter`, `CompAILogo.tsx`, `MobileNavDrawer`, `HomeSessionView`, `SessionCalendar`, and `validateAndMigrateMemory()`; the body refers only to prose entities ("the header", "the drawer", "the migration routine"). A reader cannot tell whether these identifiers are normative or illustrative.
