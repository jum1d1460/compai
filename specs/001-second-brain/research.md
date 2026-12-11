# Phase 0 Research — Second Brain Core & i18n Foundation

**Feature:** `001-second-brain` | **Date:** 2026-12-10 | **Plan:** [plan.md](./plan.md)

Each decision below resolves a `NEEDS CLARIFICATION` from the plan's Technical Context or a design fork that would otherwise be settled ad hoc during implementation.

---

## R1. Validation without a schema library

**Decision:** Hand-written TypeScript type guards and field readers in `src/services/memoryValidator.ts`. No Zod, no Ajv, no `io-ts`.

**Rationale:** The record has six top-level fields and five nested shapes. The constitution forbids adding a competing library without an amendment, and the bundle is a zero-backend SPA where a schema runtime is dead weight. Hand-written guards also give the exact diagnostic payload (`field_path`) that the spec requires, which generic libraries make awkward.

**Alternatives considered:**
- *Zod:* good DX, but adds a dependency and produces its own error shape that must be translated into `Diagnostic[]` anyway.
- *Ajv + JSON Schema:* duplicates the TypeScript types in a second source of truth and adds a runtime compiler.
- *TypeScript `satisfies` only:* no runtime validation; cannot inspect untrusted JSON.

---

## R2. Immutability model

**Decision:** Every interface field is `readonly`; arrays are `readonly T[]`; factories and repairs return new objects and never mutate inputs. The factory deep-freezes the record it returns.

**Rationale:** Purity is a stated constraint. `readonly` catches accidental mutation at compile time; freezing catches it at runtime for JavaScript callers and tests. Repair code that copies only the changed branch keeps the validator O(n) and predictable.

**Alternatives considered:**
- *Immutable.js / Immer:* new dependency for a small record; Immer's proxies complicate Vitest equality snapshots.
- *No freezing:* cheaper, but a shared preset object could be mutated by a caller and poison every later record.

---

## R3. JSON edge handling

**Decision:** Strip one leading UTF-8 BOM (`\uFEFF`) before parsing; `JSON.parse` inside `try/catch`; reject non-plain objects (`null`, arrays, strings, numbers, booleans) as `invalid_shape`; duplicate keys resolve last-wins by parser behavior and are documented, not policed.

**Rationale:** The spec enumerates these cases. `JSON.parse` already implements last-wins; adding duplicate detection would invent a failure mode the spec does not define. BOM stripping is a one-line preprocess that prevents a valid file from being rejected.

**Alternatives considered:**
- *Custom JSON tokenizer:* unnecessary; the standard parser is deterministic.
- *Rejecting duplicate keys:* contradicts the documented contract and adds a code path with no user benefit.

---

## R4. Reason-code typing

**Decision:** A single string-literal union `ReasonCode` in `src/types/memory.ts`, with the code list mirrored in `FR-017`. Tests use an exhaustive `switch` with a `never` check so adding a code without a test fails compilation.

**Rationale:** A union gives autocomplete, prevents typos, and makes the diagnostic vocabulary finite in code even though the spec says "at least these". The `never` check turns a missing test into a type error.

**Alternatives considered:**
- *Enum:* emits runtime objects and clashes with `erasableSyntaxOnly` in `tsconfig.app.json`.
- *Plain `string`:* loses exhaustiveness and invites drift from FR-017.

---

## R5. i18next v27 initialization

**Decision:** Use the core `i18next` instance with `init({ resources, lng, fallbackLng, parseMissingKeyHandler, missingKeyHandler, interpolation: { escapeValue: false }, returnNull: false })`. React binding is installed separately in the app shell; this phase tests the instance directly.

**Rationale:** Verified against the i18next v27 documentation. `fallbackLng` provides the FR-032 dictionary fallback; `parseMissingKeyHandler` returns the key path when a key exists in neither dictionary; `missingKeyHandler` is the single reporting hook the spec demands. No parallel resolver is written.

**Alternatives considered:**
- *Custom lookup over the two JSON files:* duplicates i18next behavior and violates FR-031's prohibition.
- *`i18next-browser-languagedetector`:* not in the pinned stack; browser detection is handled by the pure resolver over a caller-supplied `navigator.languages` value.

---

## R6. Locale resolution

**Decision:** `resolveUiLocale({ cached, browser, stored })` is a pure function returning `{ locale, fallback: boolean }`. Browser language lists are passed in by the caller; the function does exact or primary-subtag matching (`en-GB` → `en`).

**Rationale:** Purity means no `navigator` access inside the module. The three sources match FR-031's order. Returning a `fallback` flag lets the caller emit `ui_locale_fallback` without re-deriving the reason.

**Alternatives considered:**
- *Reading `navigator.language` inside the resolver:* impure, untestable without stubbing globals, and couples the module to the DOM.
- *Storing the resolved locale only in the record:* creates the bootstrap problem the spec review flagged; the cached value handles first paint.

---

## R7. Dictionary parity check

**Decision:** One Vitest test (`src/test/localeParity.test.ts`) imports both JSON files, flattens them to leaf paths, and asserts: identical path sets, identical `{{placeholder}}` sets per path, every leaf a non-empty string, and identical plural-suffix sets where present. It fails `pnpm test:run`.

**Rationale:** FR-035 requires the gate, not a new tool. A test needs no extra CI script and runs in the same command the constitution already mandates.

**Alternatives considered:**
- *Standalone Node script in `package.json`:* fourth verification command, second failure surface.
- *Lint rule:* cannot express placeholder-set comparison.

---

## R8. Legacy schema handling

**Decision:** Normalize a missing, `null`, or `0` `schema_version` to version 1 by validating fields and filling gaps, each reported as `repaired_field`. Ship no migration registry. A future version is rejected as `unsupported_future_version`.

**Rationale:** No version has shipped, so no real legacy artifact exists. The normalization rule covers hand-written and truncated files without inventing versioned steps.

**Alternatives considered:**
- *Versioned migration registry:* code and tests for states that cannot exist.
- *Rejecting unversioned files:* loses otherwise valid hand-edited data the spec says to preserve.

---

## R9. Language labels

**Decision:** Labels live in `src/config/languagePresets.ts`: `English (US)`, `Deutsch`, `Français`, `中文`; the generic preset uses the target code itself; the default native language uses `Español`.

**Rationale:** Presets are the data layer; labels are data. `Intl.DisplayNames` would introduce a locale-dependent runtime result that differs across browsers and cannot be asserted exactly.

**Alternatives considered:**
- *`Intl.DisplayNames`:* convenient, but output varies by ICU version and would make SC-002's expected values unstable.
- *Hardcoding labels in components:* violates FR-014 and the constitution.

---

## R10. Time and identifiers

**Decision:** The validator never calls `Date`, `crypto.randomUUID`, or any clock. `LoadContext.today` supplies the ISO date used if a `last_seen` must be filled; ids are expected in stored data and never generated on load.

**Rationale:** Determinism. Two runs of the same input must produce the same record and the same diagnostics; a clock call breaks that.

**Alternatives considered:**
- *Defaulting `last_seen` to `new Date()`:* non-deterministic and untestable without fake timers.
- *Generating ids for dropped/kept entries:* changes stored identity and violates first-occurrence-wins.

---

## R11. File naming and language codes

**Decision:** Accept the target code exactly as supplied (non-empty string, no trimming), use it verbatim in `compai_memory_<code>.json`, and compare stored codes case-sensitively for `language_mismatch`.

**Rationale:** The filename convention is an external contract fixed by the constitution; normalizing case would make the in-memory code disagree with the file name. The spec does not define trimming, so the plan does not invent it.

**Alternatives considered:**
- *Case-insensitive matching:* friendlier for `en-us`, but diverges from the exact file name and from preset keys. If product wants it, the spec must say so first.

---

## R12. Where the modules live

**Decision:** Types in `src/types/`, presets and factory in `src/config/`, validator and locale resolver in `src/services/`, i18n init in `src/config/i18n.ts` with dictionaries in `src/locales/`.

**Rationale:** Matches the constitution's Directory Boundaries and the spec's assumptions. Services import no React; config holds data and pure factories.

**Alternatives considered:**
- *A single `src/lib/memory.ts`:* conflicts with the constitution's directory contract.
- *Putting the factory in `services/`:* it is configuration data, not an adapter.
