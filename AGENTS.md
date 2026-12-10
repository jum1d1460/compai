# CompAI — Agent Architectural & Workflow Directives

## 1. Product Vision & Tone
CompAI is a zero-backend, client-side Single Page Application (SPA) acting as an informal, supportive, yet technically rigorous language buddy (*"compa"*).
- **Personality & Register:** Friendly, direct, non-condescending peer tone in UI copy and conversational framing, while strictly enforcing domain-specific technical and professional accuracy when configured in the Second Brain.
- **Language-Agnostic:** NEVER hardcode English or Spanish. Both `ui_locale` and `native_language` / `target_language` are dynamic parameters.
- **LLM-Agnostic:** Communicate with any OpenAI-compatible HTTP endpoint (`/v1/chat/completions`) configured via UI/`localStorage` (`baseUrl`, `apiKey`, `model`). Never couple domain logic to a single LLM vendor.

---

## 2. Tech Stack & Tooling Constraints
- **Package Manager:** `pnpm` ONLY (never use `npm` or `yarn`).
- **Core:** React 19 + TypeScript (`strict: true`) + Vite 6.
- **Styling & Icons:** Tailwind CSS v4 (`@import "tailwindcss";`) + `lucide-react`.
- **State Management:** Zustand v5 (`src/store/`).
- **Internationalization:** `i18next` + `react-i18next` (`src/locales/`).
- **Testing:** Vitest + React Testing Library + `jsdom` (`vitest.config.ts`).
- **Linting & Quality:** Oxlint (`pnpm oxlint`) and TypeScript compiler (`pnpm tsc --noEmit`).

---

## 3. Mandatory Workflow: Spec-Driven Development (SDD) + Strict TDD

Every feature, service, store, or UI component MUST pass through the following 4 sequential gates. Skipping a gate is strictly forbidden.

### Gate 1: Specification (`specs/<NNN>-<feature>/spec.md`)
Before writing ANY test or implementation code, create or read the feature specification under `specs/<NNN>-<feature>/`:
- `spec.md`: Functional requirements, input/output contracts, edge cases, and verifiable acceptance criteria in **Given / When / Then** format.
- `plan.md`: Technical design, affected files, state transitions, and i18n keys required.
- `tasks.md`: Atomic checklist of test-first tasks.

### Gate 2: Goldfish Cold Audit (Before Coding)
Before transitioning to implementation, audit `spec.md` and `plan.md` from a clean, context-free perspective:
- Verify zero hidden assumptions, missing error states, or ambiguous TypeScript types.
- Verify all UI strings are mapped to `i18next` keys rather than hardcoded literals.
- Resolve any ambiguity in `spec.md` before writing the first test.

### Gate 3: Strict Red-Green-Refactor (TDD)
For every task in `tasks.md`, execute the TDD loop strictly:
1. **RED:** Write unit or component tests (`*.test.ts` / `*.test.tsx`) matching the **Given / When / Then** criteria in `spec.md`. Run `pnpm test:run` and confirm the new tests **fail** for the expected missing behavior.
2. **GREEN:** Write the minimal, clean TypeScript/React implementation in `src/` required to make `pnpm test:run` pass.
3. **REFACTOR:** Remove duplication, enforce strict types (no `any`), verify i18n coverage, and re-run `pnpm test:run` until 100% green.

### Gate 4: Verification Gate (Definition of Done)
A task or feature is ONLY complete when all three commands exit with code `0`:
1. `pnpm test:run` (all unit & component tests pass)
2. `pnpm tsc --noEmit` (zero TypeScript errors)
3. `pnpm oxlint` (zero lint warnings/errors)

---

## 4. Architectural Rules & Module Boundaries

### A. Internationalization (`src/locales/`)
- Every visible UI string (labels, buttons, placeholders, status badges, error messages, and Wiki documentation) MUST reside in `src/locales/es.json` and `src/locales/en.json`.
- Both locale files must maintain identical key structures; add a test verifying key parity between `es.json` and `en.json`.

### B. Second Brain Persistence (`src/services/googleDrive.ts`)
- Client-side OAuth2 via Google Identity Services (GIS) using minimum scope `https://www.googleapis.com/auth/drive.file`.
- Store one isolated JSON file per target language: `compai_memory_<lang_code>.json` (e.g., `compai_memory_en-US.json`, `compai_memory_de-DE.json`).
- All pedagogy parameters (`register`, `domain_context`, `strictness`, `current_level`, `target_level`, `focus_areas`) are read dynamically from the active memory file—never hardcoded in UI or prompt templates.

### C. Prompt Compiler (`src/services/promptBuilder.ts`)
- Pure, deterministic functions with zero side effects (100% unit-testable).
- Compiles two distinct outputs from `CompAIMemory`:
  1. **Written Studio System Prompt:** Enforces the "compa" tone + configured `register` + active `error_ledger` priorities + structured JSON response schema for 3-tier corrections.
  2. **Voice Bridge Prompt:** Compiles a portable system prompt for external real-time voice tools (e.g., Gemini Live), injecting phonetics/prosody notes adapted to `target_language.code` and top active errors.

### D. Directory Structure
    src/
    ├── config/          # Language metadata presets & default memory factory
    ├── locales/         # i18next JSON dictionaries (es.json, en.json)
    ├── services/        # Pure/external adapters (promptBuilder, llmClient, googleDrive)
    ├── store/           # Zustand v5 stores (useMemoryStore, useSettingsStore)
    ├── types/           # Strict TypeScript interfaces (memory.ts, llm.ts, i18n.ts)
    ├── components/      # Modular UI (layout, telemetry, studio, voiceBridge, wiki)
    └── test/            # Vitest setup and shared test fixtures
    specs/               # SDD specifications (001-second-brain, 002-prompt-builder, etc.)
    docs/                # Architecture diagrams and contributor guides
