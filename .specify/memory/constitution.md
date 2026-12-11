<!--
Sync Impact Report
==================
Version change: 1.0.0 → 1.1.0
Bump rationale: MINOR. This amendment adds a new constraint section (Product Voice and
Register) and materially expands existing mandatory guidance: every principle is now
explicitly labeled NON-NEGOTIABLE, the technology stack is elevated to a non-negotiable
constraint with pinned majors, the "zero hardcoded UI text" rule names the exact locale
files and its parity test, and the Goldfish audit is named explicitly. No principle was
removed or redefined, so MAJOR does not apply.

Modified principles:
  - I. Zero-Backend Client-Side Architecture (NON-NEGOTIABLE): added explicit prohibition
    on self-hosted edge functions / workers / hosted APIs.
  - II. Language and Model Agnosticism (NON-NEGOTIABLE): added explicit "zero hardcoded
    UI text" rule naming src/locales/es.json and src/locales/en.json plus key-parity test.
  - III. Spec-Driven Development (NON-NEGOTIABLE): named the mandatory "Goldfish" cold
    audit explicitly and required it before the first test.
  - IV. Test-First Engineering (NON-NEGOTIABLE): unchanged in substance; wording tightened.
  - V. Verification Gate and Definition of Done (NON-NEGOTIABLE): added NON-NEGOTIABLE
    label and made pnpm the sole permitted package manager explicit.

Added sections:
  - Product Voice and Register (under Additional Constraints)
  - Repository alignment rules for the pinned stack (under Technology Stack)

Removed sections: none

Follow-up TODOs:
  - None for template placeholders; all placeholder tokens were resolved.

Known repository drift (non-governance; MUST be fixed in a separate change, not here):
  - package.json declares `vite ^8.4.0`, while this constitution and AGENTS.md pin
    Vite 6. Either the dependency MUST be aligned to Vite 6 or this constitution MUST be
    amended; both MUST NOT remain inconsistent.
  - tsconfig.app.json does not set `"strict": true`, while the constitution mandates
    TypeScript strict mode. The compiler options MUST be corrected in a separate change.

Notes:
  - RATIFICATION_DATE remains 2026-12-10 (initial adoption; the repository's first commit).
  - This comment block is temporary review material and MUST be deleted before the amended
    constitution is committed.
-->

# CompAI Constitution

## Core Principles

### I. Zero-Backend Client-Side Architecture (NON-NEGOTIABLE)

CompAI MUST ship as a single-page application with no application server, no server-side
session store, and no shipped secrets.

- All application state MUST live in the browser (`localStorage` for settings and connection
  parameters) or in the user's own Google Drive. CompAI MUST NOT operate a database, an edge
  function, a worker, or any hosted API of its own that persists learner data.
- Google access MUST use OAuth2 via Google Identity Services with the least-privilege scope
  `https://www.googleapis.com/auth/drive.file`. Access tokens MUST NOT be transmitted to any
  host other than Google APIs.
- API keys supplied through the UI MUST be treated as user-owned local configuration; they
  MUST NOT be embedded in source, build output, analytics, or telemetry.
- Adding any first-party backend — even a "thin" proxy — is a MAJOR constitutional change and
  MUST NOT be introduced as an implementation detail.

Rationale: a zero-backend design is the product's privacy guarantee and its entire
operational model. Any server component would turn a private learning journal into
third-party custody of personal data.

### II. Language and Model Agnosticism (NON-NEGOTIABLE)

No human language, no LLM vendor, and no user-facing copy may be hardcoded anywhere in the
product.

- Every visible UI string — labels, buttons, placeholders, tooltips, status badges, error
  messages, `aria-label`/`alt` text, and Wiki documentation — MUST resolve through `i18next`
  from `src/locales/es.json` or `src/locales/en.json`. Literal user-facing text MUST NOT
  appear in components or stores.
- Both locale files MUST maintain identical key structures. A test MUST assert key parity
  between `es.json` and `en.json`, and it MUST fail when a key is added to only one file.
- `ui_locale`, `native_language`, and `target_language` MUST be runtime parameters. No code
  path may assume a specific language beyond the neutral presets in `src/config/`.
- All model traffic MUST go through a generic OpenAI-compatible client targeting
  `/v1/chat/completions`, configured by `baseUrl`, `apiKey`, and `model`. No module, prompt,
  or conditional branch may name a specific vendor.
- Pedagogy parameters (`register`, `domain_context`, `strictness`, `current_level`,
  `target_level`, `focus_areas`) MUST be read from the active memory record at runtime, never
  duplicated as literals in UI components or prompt templates.

Rationale: the product is defined by pairing arbitrary language pairs with arbitrary
OpenAI-compatible endpoints. Coupling to one vendor, one locale pair, or one hardcoded string
destroys that premise and silently breaks every other user.

### III. Spec-Driven Development (NON-NEGOTIABLE)

No test or implementation code may be written before a specification exists.

- Every feature, service, store, or component MUST have `specs/<NNN>-<feature>/` containing
  `spec.md`, `plan.md`, and `tasks.md` before coding begins.
- `spec.md` MUST state functional requirements, input/output contracts, edge cases, and
  acceptance criteria in Given / When / Then form.
- Before the first test is written, `spec.md` and `plan.md` MUST pass the mandatory
  **Goldfish cold audit**: a context-free review that removes hidden assumptions, unhandled
  error states, ambiguous TypeScript types, and any UI string not mapped to an i18n key.
- `tasks.md` MUST be an atomic, ordered checklist that maps one-to-one onto the TDD loop in
  Principle IV.

Rationale: an AI pair-programmer with no durable memory produces plausible-but-wrong code
unless intent is written down and reviewed before implementation. The spec is the contract
that both the human and the model are held to.

### IV. Test-First Engineering (NON-NEGOTIABLE)

Implementation follows tests, always.

- Each task MUST execute the full cycle: **RED** — write tests derived from the Given / When /
  Then criteria and confirm they fail for the expected missing behavior; **GREEN** — write the
  minimal implementation that makes them pass; **REFACTOR** — remove duplication, enforce
  strict types, verify i18n coverage, and re-run until green.
- A test MUST NOT be strengthened, loosened, or deleted to make an implementation pass. If the
  criterion was wrong, the spec MUST be amended first.
- Unit and component tests MUST run under Vitest with React Testing Library and `jsdom`. No
  test may depend on live network access, a real Google Drive account, or a real model
  endpoint; those boundaries MUST be injected and stubbed.
- Pure logic (`src/services/promptBuilder.ts`, stores, validators) MUST be covered by
  deterministic unit tests that require no DOM.

Rationale: the red step is the only evidence that a test can actually fail. Without it, the
suite accumulates assertions that pass unconditionally and certify nothing.

### V. Verification Gate and Definition of Done (NON-NEGOTIABLE)

A task or feature is complete only when all verification commands exit with code `0`.

- Required gate, run from the repository root:
  1. `pnpm test:run` — all unit and component tests pass.
  2. `pnpm tsc --noEmit` — zero TypeScript errors under `strict: true`.
  3. `pnpm oxlint` — zero lint warnings or errors.
- `pnpm` is the only permitted package manager. `package-lock.json`, `yarn.lock`, or
  `bun.lockb` MUST NOT be introduced.
- `any` is forbidden in `src/`. Escape hatches require an explicit, reviewed reason at the
  boundary where they are used.
- A change that leaves any gate failing MUST NOT be reported as complete, merged, or
  deployed, regardless of how much of the feature works.

Rationale: a single reproducible gate removes judgement calls about "done" and prevents
partially verified work from accumulating in a zero-backend product where the browser is the
only runtime.

## Additional Constraints

### Technology Stack (NON-NEGOTIABLE)

The following stack is fixed. It is not a suggestion and not a starting point for
substitution.

- **Package manager**: `pnpm` only. Never `npm`, `yarn`, or `bun`.
- **Core**: React 19, TypeScript with `strict: true`, Vite 6.
- **Styling and icons**: Tailwind CSS v4 (`@import "tailwindcss";`) and `lucide-react`.
- **State**: Zustand v5 under `src/store/`.
- **Internationalization**: `i18next` and `react-i18next` under `src/locales/`.
- **Testing**: Vitest, React Testing Library, and `jsdom` per `vitest.config.ts`.
- **Quality**: Oxlint per `.oxlintrc.json`, plus the TypeScript compiler.

Changing the major version of a pinned tool, adding a competing state/i18n/testing library, or
substituting the package manager requires a constitution amendment, not an ad-hoc install.
Repository drift from any pinned major MUST be reported and fixed; a rule and the repository
MUST NOT remain inconsistent.

### Second Brain Persistence

- Memory MUST be stored as one isolated JSON file per target language, named
  `compai_memory_<lang_code>.json` in the user's Drive (for example,
  `compai_memory_en-US.json`, `compai_memory_de-DE.json`).
- Operations MUST NOT read or write a language file other than the active target language, and
  MUST NOT maintain a single shared memory file across languages.
- Every read MUST tolerate a missing, empty, or partially valid file by falling back to the
  default memory factory in `src/config/` rather than throwing.

### Prompt Compiler Purity

- `src/services/promptBuilder.ts` MUST expose pure, deterministic functions with zero side
  effects and zero I/O, so they are fully unit-testable without mocks.
- The compiler MUST produce two distinct artifacts from the same memory record:
  1. the **Written Studio system prompt**, enforcing the "compa" register plus the configured
     `register`, active `error_ledger` priorities, and a structured JSON schema for three-tier
     corrections;
  2. the **Voice Bridge system prompt**, portable to external real-time voice tools, carrying
     phonetics and prosody guidance adapted to `target_language.code` and the top active
     errors.
- Neither prompt may embed a vendor name, a language literal, or a pedagogy value that is not
  sourced from the memory record.

### Product Voice and Register

- The interface speaks as an informal, supportive peer ("compa"): friendly, direct, and
  non-condescending in every locale.
- That supportive register MUST NOT weaken technical or professional accuracy when a domain
  context and strictness level are configured in the Second Brain. Correction severity MUST be
  driven by the stored memory record, not by the tone of the copy.
- UI copy and generated prompts MUST be reviewed for both dimensions — warmth and accuracy —
  before a change is accepted.
- No tone rule may be implemented as a hardcoded language string; all copy follows
  Principle II.

### Directory Boundaries

```
src/
├── config/       # Language metadata presets and default memory factory
├── locales/      # i18next JSON dictionaries (es.json, en.json, ...)
├── services/     # Pure and external adapters (promptBuilder, llmClient, googleDrive)
├── store/        # Zustand v5 stores (useMemoryStore, useSettingsStore)
├── types/        # Strict TypeScript interfaces (memory, llm, i18n)
├── components/   # Modular UI (layout, telemetry, studio, voiceBridge, wiki)
└── test/         # Vitest setup and shared fixtures
```

- UI components MUST NOT perform network requests or Drive access directly; they MUST call
  `src/services/`. Services MUST NOT import React.

## Development Workflow and Quality Gates

All work proceeds through four sequential gates; skipping a gate is a process defect, not a
shortcut.

1. **Specification** — author `spec.md`, `plan.md`, and `tasks.md` under
   `specs/<NNN>-<feature>/` in the order defined by Principle III.
2. **Goldfish cold audit** — review the specification from a clean, context-free perspective
   and resolve every ambiguity before writing the first test.
3. **Red-Green-Refactor** — execute Principle IV task by task, confirming RED before GREEN.
4. **Verification** — execute the full gate in Principle V.

Review expectations:

- Every spec, plan, and implementation change MUST be reviewed against all five principles,
  the additional constraints, and the Product Voice and Register rules.
- `plan.md` MUST contain a completed Constitution Check. Any intentional violation MUST be
  justified in its Complexity Tracking section and approved during review.
- `AGENTS.md` is the runtime guidance file for assistants and contributors; when it conflicts
  with this constitution, this constitution prevails and `AGENTS.md` MUST be corrected in the
  same change.

## Governance

- This constitution supersedes all other development practices, personal preferences, and
  tool defaults. Where a conflict exists, this document wins and the conflicting artifact MUST
  be amended.
- **Amendment procedure**: propose the change through the constitution workflow, which MUST
  produce a Sync Impact Report describing the version delta and the affected principles. The
  amendment MUST be reviewed against existing specs for contradictions, MUST update dependent
  guidance (`AGENTS.md`, contracts, templates that encode a rule), and MUST be approved by a
  maintainer before merge.
- **Versioning policy** (semantic):
  - **MAJOR** — removal or redefinition of a principle, or any change that invalidates existing
    compliant code.
  - **MINOR** — a new principle or section, or materially expanded mandatory guidance.
  - **PATCH** — clarifications, wording corrections, and non-semantic refinements.
- **Compliance review**: every change review MUST verify compliance with each principle. A
  change that violates a principle without an approved Complexity Tracking justification MUST
  be rejected. Repeated violations indicate the constitution is stale and MUST trigger an
  amendment rather than silent exceptions.
- **Precedence of evidence**: when a rule and the repository disagree, the repository MUST be
  changed to match the constitution, or the constitution MUST be amended — never both left
  inconsistent.
- The Sync Impact Report at the top of this file is review scaffolding and MUST be removed
  before the amended constitution is committed.

**Version**: 1.1.0 | **Ratified**: 2026-12-10 | **Last Amended**: 2026-12-10
