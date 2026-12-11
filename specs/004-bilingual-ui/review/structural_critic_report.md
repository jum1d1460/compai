# Stage 7 — Structural Critic Report

**Target**: `specs/004-bilingual-ui/spec.md`
**Range**: Full file, lines 1–682
**Reviewer**: `egm-structural`
**Standard**: Feature Specification Standard / project spec template
**Date**: 2026-12-11

**Heading skeleton observed:** H1 (L1) → H2 *User Scenarios & Testing* (L11) with H3 user stories + *Edge Cases* (L132) → H2 *Requirements* (L171) with H3 *Functional Requirements* (L173, H4 groups A–I), H3 *Normative UI Contracts* (L300, H4 subsections), H3 *Key Entities* (L613), H3 *Out of Scope* (L627) → H2 *Success Criteria* (L644) with H3 *Measurable Outcomes* (L646) → H2 *Assumptions* (L664). No skipped heading levels.

---

**Severity: Blocker**
**Affected Scope:** Whole document — no `## Alternatives Considered` anywhere (would sit before `## Success Criteria`, L644).
**Discrepancy Description & Rationale:** The Feature Specification Standard (`specs/001-second-brain/review/standards/feature-spec-standard.md`, L13–18) makes evaluation of alternatives mandatory and states the spec *fails* without it. A grep for `alternative|trade-off` returns zero matches; the document proposes a single path (tabbed shell, in-memory transcript, client-only Drive, `validateAndMigrateMemory`) with no rejected options. A fresh engineer cannot see that other viable designs were weighed.

**Severity: Blocker**
**Affected Scope:** Whole document — no `## Risks & Mitigations` anywhere.
**Discrepancy Description & Rationale:** The standard (L20–24) requires explicit failure modes, security implications, scalability limits, and mitigations. The spec has no `risk|mitigat` text. Assumptions (L664–682) state boundaries but not risks or mitigations (e.g., secret exposure, prompt/transcript length growth, Drive quota, GIS script blocking). The checklist claims this is complete, but the requirement is unaddressed.

**Severity: Major**
**Affected Scope:** Gap between metadata (L9) and `## User Scenarios & Testing` (L11); also `### Out of Scope` (L627).
**Discrepancy Description & Rationale:** The standard (L30–31) requires a Problem Statement and Goals & Non-Goals. The document jumps straight into user stories. Motivation exists only inside per-story "Why this priority" lines (L17, L37, L57, L84, L109), and non-goals exist only as a nested H3 under *Requirements*. There is no explicit statement of the business/user problem or of the feature's goals.

**Severity: Major**
**Affected Scope:** `### Normative UI Contracts` (L300–611).
**Discrepancy Description & Rationale:** The standard (L32–33) calls for a Proposed Architecture (component layout, data flows, ecosystem integration). The contract blocks (Component boundaries L304, View state L327, store actions L361, prompt/validator L374, backup L391) supply component layout and integration, but the section is not presented as architecture and contains no explicit data-flow narrative (memory → prompt builder → LLM client → validator → UI/store). Architecture is discoverable only by reading an appendix.

**Severity: Major**
**Affected Scope:** L300–611, specifically the placement between `### Functional Requirements` (L173) and `### Key Entities` (L613).
**Discrepancy Description & Rationale:** The project template (`spec-template.md` L88–104) orders Requirements as *Functional Requirements* followed immediately by *Key Entities*. The H3 *Normative UI Contracts* appendix is inserted between them, displacing the required *Key Entities* section. It is not at the end of the document, so the checklist’s description of it as "an appendix to the behavioural requirements" (`checklists/requirements.md` L44–45) is structurally false. A reader must traverse ~310 lines of TS/JSON contracts before reaching Key Entities.

**Severity: Major**
**Affected Scope:** `checklists/requirements.md` L12 ("All mandatory sections completed") and L38 ("Iteration 1 — all items pass").
**Discrepancy Description & Rationale:** The body lacks *Alternatives Considered* and *Risks & Mitigations* (mandatory under the standard) and has no *Problem Statement* / *Goals* section. Yet the checklist marks every item complete and records an all-pass iteration. This bypasses the gate described at checklist L34 before `/speckit.clarify` or `/speckit.plan`.

**Severity: Major**
**Affected Scope:** `checklists/requirements.md` L9 (`No implementation details (languages, frameworks, APIs)`) and L30 (`No implementation details leak into specification`).
**Discrepancy Description & Rationale:** The spec explicitly names React 19 / TypeScript strict / Tailwind v4 (L9), ships `tsx`/`ts` code fences and interfaces (L306–406), and names concrete APIs (`i18next.changeLanguage` L25/L184, `navigator.clipboard.writeText` L92/L242, `URL.createObjectURL` L410). The checkbox criterion is objectively false; the validation record’s justification (L40–43) explains why the author permitted it but does not make the literal criterion true.

**Severity: Major**
**Affected Scope:** `checklists/requirements.md` L11 (`Written for non-technical stakeholders`).
**Discrepancy Description & Rationale:** The Input at L9 is a dense technical sentence, and L306–611 are TypeScript interfaces plus a JSON locale contract. Large parts are unreadable to non-technical stakeholders, so the `[x]` is contradicted by the body.

**Severity: Major**
**Affected Scope:** `checklists/requirements.md` L19 (`Success criteria are technology-agnostic (no implementation details)`); spec SC-001 (L648), SC-011 (L658), SC-015 (L662).
**Discrepancy Description & Rationale:** SC-001 names `src/components/`; SC-011 specifies locale key-tree, placeholder, and plural mechanics; SC-015 names "strict TypeScript compilation, and lint". These are implementation/tooling-specific and contradict the technology-agnostic criterion.

**Severity: Nit**
**Affected Scope:** `### Out of Scope` (L627).
**Discrepancy Description & Rationale:** This H3 is nested under *Requirements*, whereas the template has no such section under Requirements and scope exclusion is a document-level statement. It is also the document’s only Non-Goals content. It sits between *Key Entities* (L613) and *Success Criteria* (L644). Promote to a top-level `## Non-Goals` / `## Out of Scope` H2 and cross-link it from the missing Goals section.

**Severity: Nit**
**Affected Scope:** L274 (`#### G. Minimum memory-store support actions`) and L361 (`#### Memory-store support actions`).
**Discrepancy Description & Rationale:** Two H4 headings describe the same `setErrorStatus` / `removeError` / `replaceMemory` contract (FR-082–086 vs. the `MemoryUiActions` block L363–372). Near-duplicate labels create two normative locations for one contract and invite drift; the template expects a single requirements/entity source.

**Severity: Nit**
**Affected Scope:** L245 (FR-057).
**Discrepancy Description & Rationale:** "a translated character-free empty state" is not a recognizable UI state and "character-free" reads as a typo/truncation. The requirement is not testable as written; reword to name the intended empty-state behavior.

**Coverage note (no findings):** Heading levels are sequential with no skipped levels; FR-001–FR-098 and SC-001–SC-015 are continuous with no duplicates or gaps; the error-to-action table (L414–427) is well formed; all six code fences are balanced and the JSON block is syntactically consistent; every user story carries a priority, Why, Independent Test, and Given/When/Then scenarios.
