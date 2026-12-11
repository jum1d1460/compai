# Stage 7 — Structural Critic Report

**Target**: `specs/006-pwa-shell-deployment/spec.md`
**Range**: lines 1–464 (feature range)
**Reviewer**: `egm-structural`
**Standard**: `specs/001-second-brain/review/standards/feature-spec-standard.md`
**Date**: 2026-12-11

## Structural Map & Template Delta

Heading hierarchy of the target scope (H1 → H2 → H3 → H4), compared with the mandatory/standard sections and the sibling-spec baseline:

| Template element | 001–005 baseline | 006 target | Status |
|---|---|---|---|
| Metadata block + `**Input**` | present | present (L1–9) | OK |
| `## User Scenarios & Testing *(mandatory)*` | present | present (L11) | OK |
| `### User Story N … (Priority: Pn)` + Why + Independent Test + Acceptance Scenarios | present | present (L13–116) | OK |
| `### Edge Cases` | present | present (L120) | OK |
| `## Requirements *(mandatory)*` → `### Functional Requirements` → `#### A–N.` | present | present (L154–248, groups A–F) | OK |
| Normative/Type Contracts inside Requirements as **H3** (002 L228, 003 L273, 004 L300, 005 L259) | present | promoted to **H2** at L302, placed *after* Assumptions/Out of Scope | DRIFT |
| `### Key Entities` (child of Requirements) | present | present (L250) | OK |
| `## Out of Scope` position | 001 L191 & 005 L797 *before* Success Criteria | L291 *after* Assumptions | DRIFT |
| `## Success Criteria *(mandatory)*` → `### Measurable Outcomes` | present | present (L259–272) | OK |
| `## Assumptions` | present | present (L274) | OK |
| `## Alternatives Considered` (standard-mandated; 005 L764) | present in 005 | absent | MISSING |
| `## Risks & Mitigations` (standard-mandated; 005 L784) | present in 005 | absent | MISSING |
| `### Verification Plan` (005 L746; not standard-mandated, symmetry only) | present in 005 | absent | DRIFT |

No heading level is skipped inside the target scope (H1→H2→H3→H4 only). There are no unclosed code fences, no broken table borders, and no malformed list markers. Requirement numbering is clean: `FR-001`…`FR-074` contiguous with no duplicates or gaps (L160–248); `SC-001`…`SC-010` contiguous (L263–272). Sub-IDs in the normative tables (`FR-037 to FR-042`, L238) resolve.

---

## Blocker

### 1. The Alternatives Rule is not satisfied — the mandated section is absent

- **Affected scope**: Whole document; expected position between `## Success Criteria` (L259) and `## Assumptions` (L274), mirroring 005 L764–783.
- **Discrepancy & Rationale**: `specs/001-second-brain/review/standards/feature-spec-standard.md` L13–18 states the specification "fails this standard if it proposes a single path without proving that other viable designs were considered and rejected". 006 proposes exactly one path with zero rejection rationale for the load-bearing decisions: `vite-plugin-pwa` `generateSW` vs `injectManifest` vs a hand-written worker; hand-authored manifest vs plugin `manifest: true`; Cloudflare Pages vs any other static host; static `_headers` CSP vs hash/nonce injection; runtime-caching-empty vs origin-scoped runtime rules. The only near-alternative statements are `manifest: false` (L409) and denylist-as-defense-in-depth (L189), neither of which is a rejected design. This is a template-level structural omission, not a content nit: the standard's pass condition cannot be met.

### 2. Self-contradictory hosting contract: `_redirects` catch-all vs the 404 requirement

- **Affected scope**: FR-031/FR-032/FR-033/FR-034 (L199–202), normative `_redirects` block (L415–421), US3 Acceptance Scenario 3 (L67), SC-003 (L265), packaging table row "Redirects" (L459), Edge Cases L146–147.
- **Discrepancy & Rationale**: FR-031 fixes the *only* rule as `/* /index.html 200`; FR-032 forbids a preceding catch-all; FR-033 restricts the shell to "unmatched navigation requests" without any rule that can distinguish a navigation from an asset request; FR-034 then mandates HTTP 404 for a missing `/assets/*` file. Under Cloudflare Pages semantics, a nonexistent `/assets/*` path is precisely an "unmatched" request and therefore matches `/*` → 200 + `index.html`. Three normative statements (FR-031, FR-033+FR-034) cannot hold simultaneously, and the packaging assertion in L459 ("`Exact /* /index.html 200` line; no 301/302 fallback") is structurally incapable of validating FR-034. US3 AC3 additionally packs two contradictory requests into one numbered scenario. SC-003 ("0 static assets are rewritten to HTML") therefore inherits an unsatisfiable criterion. The spec must either add an explicit exclusion rule/404 rule or delete FR-034, US3 AC3, and SC-003's second clause.

### 3. Deep-link scenarios contradict Feature 004's architecture (no routing exists)

- **Affected scope**: US2 Acceptance Scenario 6 (L49), US3 Acceptance Scenario 2 (L66), Edge Case "Deep link `/wiki` offline" (L127), US3 Independent Test (L61).
- **Discrepancy & Rationale**: `specs/004-bilingual-ui/spec.md` FR-003 (L179) states "The active view MUST be client-side UI state only; deep-link routing, browser-history entries, and shareable view URLs are out of scope", and FR-004 (L180) makes the default view Written Studio. 006's acceptance criteria assert that `/wiki` and `/studio/anything` "return the SPA shell … and the route renders, not a 404" (L49, L66). With no router, the shell loads but no `/wiki` route renders — the scenario's **Then** clause is unsatisfiable, and the "PRESERVED Features 001–005 behaviour" claim in FR-073 (L247) is not what these criteria test. Either the spec must state that deep links land on the default view (not "the route renders"), or Feature 004 must be amended first. The cross-reference is internally inconsistent and unverifiable.

---

## Major

### 4. Risks & Limits section absent; failure modes are described but never mitigated or owned

- **Affected scope**: Whole document; expected after Alternatives Considered, mirroring 005 L784–796.
- **Discrepancy & Rationale**: The standard L20–24 requires identified failure modes, security implications, scalability limits **and how they will be mitigated**. 006's Edge Cases (L120–152) describe *behaviour*, not risk + trigger + impact + mitigation + verification. 005 demonstrates the required shape (a five-column risk table). Concrete risks that currently have no mitigation owner: (a) CSP source `connect-src … https:` plus `img-src … https:` (L432) turns the "restrictive security policy" promise of US3 (L57, L69) into an exfiltration-capable policy with no risk entry; (b) the `style-src 'unsafe-inline'` justification in Assumption L282 ("GIS needs inline styles for its rendered button") is technically unsound — a cross-origin GIS button is rendered inside an iframe governed by its own document, not by the embedding page's `style-src` — yet it is the only stated rationale for weakening the policy.

### 5. Faithfulness to the constitution is never asserted (family-wide convention broken)

- **Affected scope**: `## Assumptions` (L274–289) — compare 001 L222, 002 L420, 003 L616, 005 L856.
- **Discrepancy & Rationale**: Every prior spec closes Assumptions with a governance line naming `.specify/memory/constitution.md` and the principles it satisfies. 006 omits it, so the constitution's mandatory "compliance review" (constitution L233–241, L258–261) has no declared basis in this document. Additionally the spec never states which prior-spec assumptions it amends, although it plainly amends two: Feature 005 Out of Scope L810 ("offline service workers … out of scope") and Feature 003's GIS boundary (L164, L149), which never required a document-level script tag. 005 handled the same situation explicitly (005 Assumptions L837, L850); 006 has no equivalent clause.

### 6. Normative Technical Contracts promoted to H2 and buried after Assumptions/Out of Scope

- **Affected scope**: L302 (`## Normative Technical Contracts`), with children L306, L361, L379, L415, L423, L450.
- **Discrepancy & Rationale**: 002 L228, 003 L273, 004 L300 and 005 L259 all place the normative contracts as `###` children of `## Requirements`, i.e. *before* Key Entities and Success Criteria. 006 makes them an H2 sibling of `## Success Criteria`, positioned after `## Assumptions` and `## Out of Scope` (L291, L302). Consequences: (a) the contract that FR-064/L460 calls "exact" (the CSP string, L432) appears ~200 lines after the requirements that reference it, with no forward pointer from FR-037–FR-042; (b) normativity is split across two top-level sections, so a reader scanning `## Requirements` never sees the executable form; (c) the document's last section is an appendix, which is not the family's closing convention. Also, the packaging suite is governed twice at incompatible depths: `#### F. Packaging validation…` (L231, FR-059–FR-068) and `### Packaging validation suite` (L450) restate the same seven assertion areas.

### 7. Untraceable normative CSP content (directives with no requirement and no test mandate)

- **Affected scope**: Normative CSP L432; FR-037 (L205); FR-064 (L238); packaging table row "Headers" (L460); line 448.
- **Discrepancy & Rationale**: The normative policy contains `style-src`, `worker-src`, `form-action` and the `_headers` file contains `Permissions-Policy` (L431). No FR defines `style-src`, `worker-src`, `form-action` or `Permissions-Policy`; FR-064 instructs the test to assert "the exact CSP directives **from FR-037 to FR-042**", a set that excludes all four. So either the normative block exceeds the requirement set (violating the section's own rule, L304, that nothing beyond the described minimum ships) or FR-064 is under-specified. Same defect at L448, whose grammar is ambiguous: "MUST NOT contain `'unsafe-eval'`, `'unsafe-inline'` in `script-src`" can be read as a global ban, which would contradict the normative `style-src 'self' 'unsafe-inline'` two lines earlier.

### 8. Precache manifest contradicts the Build configuration contract (fonts)

- **Affected scope**: FR-019 (L184) vs `globPatterns` in the normative config (L389) and `includeAssets` (L387).
- **Discrepancy & Rationale**: FR-019 requires the precache to contain "any self-hosted font or static asset emitted by the build". `globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}']` matches no `woff`, `woff2`, `ttf`, `otf`, `json`, or other emitted asset, and `includeAssets` lists only svg/png. The stated requirement and the normative implementation directly disagree; a self-hosted font would be excluded from precache and break US2 AC1 ("fonts … load from the service worker cache"). One of the two must be amended.

### 9. `injectRegister: 'auto'` is in unresolved tension with the normative CSP

- **Affected scope**: Normative build config L385; normative CSP `script-src 'self' https://accounts.google.com` L432; FR-038 (L206); US1 AC8/L72 claim that injected inline scripts are blocked.
- **Discrepancy & Rationale**: `injectRegister: 'auto'` may emit an inline registration script into the served HTML. The normative `script-src` (L432) permits neither `'unsafe-inline'` nor a hash/nonce, and no FR permits one; US1 AC8 (L72) and FR-038 (L206) affirm inline scripts are blocked. If registration is inline, the service worker never registers and every offline/update story fails; if it is a same-origin file, the spec must say so. The spec is silent, so the two normative artifacts are incompatible-or-undefined. Required fix: pin `injectRegister: 'script-defer'` (or equivalent same-origin file), add the corresponding FR, and add a packaging assertion that no inline registration script is emitted.

### 10. Success criteria with no requirement owner and no verification vehicle

- **Affected scope**: SC-001, SC-002, SC-004, SC-006, SC-007, SC-010 (L263–272); FR-068 (L242); US2 AC7/AC8 (L50–51); US5 Independent Test (L104).
- **Discrepancy & Rationale**: Traceability is broken in the SC→FR direction: no FR establishes the install-affordance latency (SC-001), the 2 s/1 s interactivity budgets (SC-002, SC-010), the "0 CSP violations / 0 blocked requests on the deployed origin" measurement (SC-004), the post-traffic Cache Storage audit (SC-006), or the mutation harness SC-007 depends on ("its mutation check"). Simultaneously FR-068 forbids the test suite from using "a browser, a real service worker, a live Cloudflare deployment", so the only vehicle for SC-002/SC-004/SC-006/SC-007 is an undefined manual or scripted E2E run that the spec never creates (005 solved this with `### Verification Plan`, L746). SC-007 is the sharpest case: it requires 100% detection of six seeded defects, but no FR requires a mutation harness — US5's Independent Test (L104) describes the exercise manually, and FR-059–FR-068 only require a static suite. US2 AC7 and AC8 likewise have no FR (cache-served repeat visits and post-eviction self-heal are covered only by Edge Case L126), so SC-010 is unenforceable.

### 11. The Google Identity Services premise is factually false, and Assumption L281 misattributes it to Feature 003

- **Affected scope**: US1 Acceptance Scenario 6 (L28), FR-012 (L171), FR-065 (L239), normative "Document head" (L371–377), Assumption (L281).
- **Discrepancy & Rationale**: `index.html` (1–13) contains no `<script src="https://accounts.google.com/gsi/client">`, and no module in `src/` injects it (`src/services/googleIdentity.ts` only reads `globalThis.google` and returns `GIS_NOT_LOADED`, L100–103). US1 AC6's premise ("**Given** `index.html` still loads Google Identity Services") is therefore false against the repository, and the normative statement "The Google Identity Services loader MUST remain exactly non-blocking" (L371) describes a tag that does not exist. Assumption L281 ("The Google Identity Services script tag is required by Feature 003") is a cross-reference inaccuracy: 003 FR-003 (L164) requires an *injectable identity boundary*, and its only document-level statement is the `GIS_NOT_LOADED` failure path (003 L149). Separately, FR-012 is internally self-contradictory — an unconditional "MUST preserve … exactly one `<script>`" followed by "If the tag is absent at implementation time, this feature MUST add it" — and FR-065 (L239) and L377 ("MUST NOT gain `type="module"`, bundling, or a synchronous wrapper") assert on the tag unconditionally while FR-012 allows it not to exist. The conditional branch and the unconditional test assertion must be reconciled.

### 12. `/index.html` cache directive does not cover the path browsers request

- **Affected scope**: FR-043 (L211), normative `_headers` L434–435, US3 Acceptance Scenario 9 (L73), Edge Case L148.
- **Discrepancy & Rationale**: All three texts key revalidation to `/index.html`, but the deployed entry point is `/` (FR-048, US3 AC1 L65, and the manifest `start_url: "/"`). Cloudflare `_headers` matching is against the request path, so the document served at `/` receives only the `/*` block, which sets no `Cache-Control`. The contract therefore does not guarantee what US3 AC9 asserts, and a stale root document would stall the very update lifecycle FR-049–FR-050 depend on. Either add a `/` rule (or `/index`) or state the host-specific assumption explicitly.

### 13. Scope boundaries are encoded in both directions (FR list ↔ Out of Scope), creating duplication and drift

- **Affected scope**: FR-048 (L216, second clause), FR-072 (L246), FR-074 (L248) vs `## Out of Scope` L293–300 and L298.
- **Discrepancy & Rationale**: Scope exclusions belong in Out of Scope, not in the numbered functional requirement list. FR-072 restates Out of Scope L293 (push/background/periodic sync) and L300 (no first-party service); FR-074 restates L300 almost verbatim ("Manual deployment configuration … out of scope"); FR-048 embeds "subpath deployment is out of scope", duplicated at L299. In the reverse direction, Out of Scope L294 restates FR-028, and L295 restates FR-025. Additionally the manifest prohibition list is split with drift: normative L359 forbids `description`, `lang`, `dir`, `shortcuts`, `screenshots`, `share_target`, while Out of Scope L298 forbids `protocol handlers` and `file handlers` that the normative line does not mention. Two normative sources for one prohibition, already out of sync.

### 14. Distribution of edge cases: out-of-scope statements and triple-covered rules inside `### Edge Cases`

- **Affected scope**: L149 ("Deploy at a subpath … out of scope"), L151 ("Browser without service worker support"), L152 ("Dev server"), plus near-verbatim duplicates at L124–147 of US2/US3/US4 criteria.
- **Discrepancy & Rationale**: L149 is an `## Out of Scope` statement (also duplicated at L299), L151 is an assumption (no FR governs non-SW browsers), and L152 duplicates FR-029 (L194). The section also re-states acceptance scenarios: L127 = US2 AC6; L139–145 = US4 AC1–AC7; L146–150 = US3 AC3/AC9/AC10; L124–125 = US2 AC1/AC3. With the same rules now living in US, Edge Cases, FR, normative blocks, and the packaging table, the specification has 4–5 sources of truth for the redirect, CSP, cache-header and manifest contracts, and drift has already occurred (see findings 7, 8, 12). Edge Cases should carry only boundary cases not expressible as an FR or a scenario.

### 15. Packaging suite placement violates the constitution's directory boundaries and the family convention

- **Affected scope**: FR-059 (L233), normative heading L450.
- **Discrepancy & Rationale**: `src/config/` is defined in `.specify/memory/constitution.md` L209 as "Language metadata presets and default memory factory"; it currently contains `defaultMemory.ts`, `i18n.ts`, `languagePresets.ts`. Every existing suite lives under `src/test/` (40 entries, including `gateSmoke.test.ts`, `localeParity.test.ts`, `noLiteralAudit.test.ts`), and 005's Verification Plan (L750–762) places new suites in `src/test/`. FR-059 therefore introduces a test file into a directory whose stated purpose excludes it, without justification. `src/test/pwaPackaging.test.ts` (or equivalent) is the consistent target.

### 16. The SDD bundle for feature 006 is incomplete at review time

- **Affected scope**: `specs/006-pwa-shell-deployment/` (contains only `spec.md`, `checklists/`, `review/`).
- **Discrepancy & Rationale**: Constitution Principle III (L97–98) requires `spec.md`, `plan.md`, and `tasks.md` per feature before coding; 005 ships all three. 006 ships none of the latter two. A spec review that concludes "ready for implementation" would leave Gate 1 unsatisfied. Either the plan/tasks are pending and must be tracked, or this review cannot certify template compliance.

---

## Nit

### 17. US1 Acceptance Scenario 2 is unexecutable for the SVG icon

- **Affected scope**: L24 vs FR-005 (L164) and FR-007 (L166).
- **Discrepancy & Rationale**: "**When** each `src` is resolved … **Then** … its actual raster dimensions match the declared `sizes`" applies to "every icon", but the manifest includes `/icons/icon.svg` with `sizes: "any"` (L343–348). The packaging assertion correctly scopes the IHDR check to PNGs (L457); the scenario does not. Add "PNG" to L24.

### 18. US1 AC1 and FR-005/FR-003 disagree on the required manifest surface

- **Affected scope**: L23 vs FR-003 (L162), FR-005 (L164), packaging table L456.
- **Discrepancy & Rationale**: AC1 never requires `name`, `short_name`, or the SVG entry that FR-003/FR-005 and the test table make mandatory. An acceptance criterion that a conforming implementation could fail, or that passes a non-conforming one, breaks US→FR symmetry.

### 19. Compound Given/When/Then scenarios

- **Affected scope**: US3 AC3 (L67, two **Given** clauses and two **Then** clauses in one item); US1 AC1 (L23, seven conjoined assertions).
- **Discrepancy & Rationale**: 001–005 keep one trigger and one outcome per numbered scenario (e.g. 001 L40–44). L67 in particular fuses the satisfiable half (existing asset served unchanged) with the unsatisfiable half (missing asset → 404, see finding 2), which is why the contradiction is easy to miss. Split into separate criteria.

### 20. `index.html` vs `/index.html` notation is inconsistent

- **Affected scope**: FR-045 (L213, `index.html` without slash) vs FR-043/L434/L22 (`/index.html`).
- **Discrepancy & Rationale**: In a document whose tests assert exact paths (FR-060, FR-063), mixed path notation invites an off-by-one-slash assertion. Normalize to root-absolute in the FR list and file-relative only inside `dist/` enumerations.

### 21. Group F bundles three unrelated concerns and a single i18n requirement

- **Affected scope**: `#### F. Packaging validation, i18n, and verification` (L231).
- **Discrepancy & Rationale**: Groups A–E are single-concern; F mixes packaging tests (FR-059–FR-068), i18n (FR-069 alone), and pipeline gates (FR-070–FR-074). Symmetry in the lettered grouping is the section's main structural device (001–005 follow it), and FR-069 belongs with the metadata/no-copy rules in group A or with FR-013.

### 22. `Key Entities` has no entity for the redirect contract

- **Affected scope**: L250–257 vs FR-031–FR-034.
- **Discrepancy & Rationale**: The entity list models the manifest, icons, cache, worker version, header set and SPA route, but the redirect rule — the subject of a Blocker-level contradiction — is not modelled, so the two conflicting statements (FR-033 vs FR-034) have no entity against which they can be reconciled. Add a **Routing rule** entity with its status/code/target/exclusion semantics.

### 23. "Required by the interface" weakens the normative claim

- **Affected scope**: FR-041 (L209), sentence "the data or remote sources required by the interface and Google avatar rendering".
- **Discrepancy & Rationale**: The normative section asserts (L304) that this feature adds nothing beyond the minimum; FR-041 instead defers to whatever "the interface" requires, which is unbounded and cannot be asserted by a deterministic test (FR-068). Enumerate the permitted `img-src`/`font-src` sources exactly, as FR-040 does for `connect-src`.

### 24. Minor vocabulary drift between requirement, acceptance and normative layers

- **Affected scope**: L48 ("`/oauth`, `/oauth2/`") vs FR-023 (L188) vs config L391–396 (`/^\/oauth/`, `/^\/oauth2\//`).
- **Discrepancy & Rationale**: `^/oauth` already matches `/oauth2/…`, so the denylist contains a redundant entry while FR-023 enumerates both as distinct required prefixes. Harmless at runtime, but the packaging assertion "the required denylist prefixes" (L462) is then ambiguous about whether five or four distinct patterns are expected. State the exact five regexes once and reference them.

---

## Traceability Summary (US → FR → SC)

| User Story | Requirement groups | Success Criteria | Gaps |
|---|---|---|---|
| US1 (L13) | A (FR-001–013), B (FR-014–017) | SC-001 | SC-001 latency has no FR |
| US2 (L34) | C (FR-019–029), FR-030 | SC-002, SC-006, SC-010 | AC7 (L50) and AC8 (L51) have no FR; SC-002/SC-006/SC-010 have no FR or test vehicle |
| US3 (L55) | D (FR-031–048) | SC-003, SC-004, SC-008 | FR-034 unsatisfiable under FR-031 (finding 2); SC-004 unowned |
| US4 (L78) | E (FR-049–058) | SC-005 | — |
| US5 (L98) | F (FR-059–071) | SC-007, SC-009 | SC-007's mutation harness is not required by any FR |
| Unmapped FRs | FR-046, FR-072, FR-073, FR-074 | — | constraints/scope statements encoded as FRs (finding 13) |

Structural verdict: the document is well-formed at the Markdown level and consistently numbered, but it fails the required standard's Alternatives Rule (finding 1) and Risks & Limits (finding 4), and it carries three unsatisfiable or contradictory acceptance contracts (findings 2, 3, 11). Normative content is mis-hierarchised and partly untraceable (findings 6, 7, 9). It is not certifiable against `feature-spec-standard.md` in its current form.
