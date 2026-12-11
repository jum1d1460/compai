# Stage 7 — Consolidated Critic Report

**Target**: `specs/006-pwa-shell-deployment/spec.md`
**Feature range**: lines 1–464
**Date**: 2026-12-11
**Reviewers**: `egm-design`, `egm-structural`, `egm-style`
**Standards**: `feature-spec-standard.md` (design, structural); style persona rubric
**Source reports**:
- `review/design_critic_report.md`
- `review/structural_critic_report.md`
- `review/style_critic_report.md`
- Cross-checked against `review/zoom_out_report.md` and `review/comprehension_report.md`

## Executive summary

The document is well-formed Markdown, consistently numbered (FR-001–FR-074, SC-001–SC-010), and the static file contents are precise enough to copy. It is not certifiable as written.

Consolidated after deduplication: **7 blockers, 16 majors, 8 nits (31 action items)**.

The blockers are not stylistic. They are either unsatisfiable contracts (deep links that no router can render, a single catch-all that cannot produce a 404, a CSP the static test cannot validate) or guarantees contradicted by the repository (automatic update reloads versus memory-only credentials, precache completeness versus Workbox defaults, a GIS tag that does not exist). Two standard-mandated sections are also absent.

## Constraints on remediation (user-mandated, do not silently change)

The original feature request fixes several decisions. Remediation must correct contradictions **inside** these constraints or ask the user before changing them:

1. `registerType: 'autoUpdate'` is explicitly required. Do not switch to `'prompt'` without approval; instead correct the state-loss claims and document the reload consequences.
2. The suite path `src/config/pwaManifest.test.ts` is explicitly required. Do not relocate it to `src/test/` without approval; add the tsconfig/test-environment mechanism that makes the path compile.
3. Cloudflare Pages, `generateSW`, a hand-authored manifest, and the exact `_headers`/`_redirects` contracts were requested. Keep them, but fix their internal contradictions and single-source them.
4. The Google Identity Services loader must remain non-blocking in `index.html`. Keep the eager tag, but correct the false "still loads" premise and record the third-party-load privacy consequence as a risk.

---

## Blockers

### B1 — Deep-link acceptance claims require routing that does not exist

**Affected**: L49, L57, L66, L127, L201, L257, L265; US2 AC6, US3 AC2, SC-003.
**Sources**: ZO Blocker 1; Comprehension 1; Structural 3; Design 3; Style B5.

**Finding**: The spec says a cold `/wiki` or `/studio/anything` request returns the shell **and the route renders**. Feature 004 (FR-003) explicitly excludes deep-link routing, and `AppShell.tsx:56` holds the view in `useState<ViewId>('studio')` with no router, no `pushState`, and no `location.pathname` use. The shell will load; the Wiki view will not.

**Required action**: Narrow the guarantee to what the host can do: unmatched paths return the shell with 200, and the app boots to its default view. Remove "the route renders" and path-specific view claims. If URL-to-view mapping is wanted, it is a separate feature that amends Feature 004, not this deployment feature.

### B2 — The single `_redirects` catch-all cannot satisfy the 404 requirement and converts deploy skew into a white screen

**Affected**: L67, L146–147, L199–202, L265, L415–421, L459.
**Sources**: ZO Blocker 2; Comprehension 2; Structural 2; Design 2; Style B2.

**Finding**: Cloudflare Pages serves matching static assets first and applies `_redirects` to everything else. A missing `/assets/oldhash.js` therefore matches `/* /index.html 200` and returns HTML with status 200. The spec simultaneously requires a 404 (FR-034) and forbids any additional rule (FR-031/FR-032, "this single rule"). The packaging test asserts the exact single line, locking in the contradiction.

Second-order: an open tab that requests a removed hashed chunk receives HTML 200 instead of 404, producing "expected a JavaScript module script but the server responded with text/html" — a white screen, not the recovery path US4 claims.

Third-order: a missing `/sw.js` served as HTML 200 strands installed clients until site data is cleared.

**Required action**: Replace "single rule" with an ordered rule set: a specific `/assets/*` → 404 (with a shipped `404.html`), guards for `/sw.js` and `/manifest.webmanifest`, then the SPA catch-all last. Add rule ordering to the packaging test. Add a post-deploy smoke check for a missing asset and a rollback/kill-switch runbook. Keep the user-mandated SPA fallback as the final rule.

### B3 — `autoUpdate` reloads destroy the in-memory Drive session and API key, contradicting the update guarantees

**Affected**: L88–89, L183–184, L220–221, L225, L228, L267; FR-018, FR-049/050, FR-054, FR-057; US4 AC1–2; SC-005.
**Sources**: Design B1; cross-checked Comprehension 10; Structural 10.

**Finding**: `registerType: 'autoUpdate'` with `skipWaiting`/`clientsClaim` reloads the page without asking. The Drive access token exists only in `useMemoryStore` memory (`useMemoryStore.ts:659`, no `persist`), and the model API key is deliberately excluded from persisted settings (`useSettingsStore.ts:28`, `partialize` 132–139). Every automatic update reload therefore signs the learner out and wipes the API key. FR-054 ("MUST NOT force a sign-out") and US4 AC2 ("rehydrates the same … endpoint configuration") are false by construction. The spec never states what triggers the reload, so an implementer cannot guard it.

**Required action**: Since `autoUpdate` is user-mandated, keep it and correct the contract: state that an activation reload clears the in-memory Drive session and API key, that the learner must reconnect, and that persisted `localStorage` state survives. Remove or qualify FR-054. Add a manual "update while connected" acceptance check. If the user prefers preserving credentials, the only honest alternative is `registerType: 'prompt'` — ask before changing.

### B4 — The CSP contract is internally inconsistent, partly untraced, and weaker than its "restrictive" claim

**Affected**: L57, L69, L205–210, L238, L282, L430–448; FR-037–FR-042, FR-064.
**Sources**: Design B4; Comprehension 7; Structural 7 and 9; Style B3 and M22; ZO Major (CSP/injectRegister).

**Finding**:
- The normative header contains `style-src 'unsafe-inline'`, `form-action`, `worker-src`, and `Permissions-Policy`, but no FR defines them, and FR-064 only mandates "the exact CSP directives from FR-037 to FR-042." Copy-the-block and follow-the-FRs produce different files.
- FR-041 ("sources required by the interface and Google avatar rendering") is open-ended and cannot be asserted exactly; the block resolves it with a blanket `img-src … https:`, which is broader than the requirement.
- `style-src 'unsafe-inline'` is justified only by an assumption that GIS needs inline styles; GIS renders in its own frame. The assumption is unverified and may be unnecessary.
- `connect-src https:` plus `img-src https:` plus inline styles removes the exfiltration boundary the story calls "restrictive." This is a defensible BYO-endpoint tradeoff, but it is not recorded as a risk.
- Loopback wildcards grant any injected script SSRF into local services; not recorded as a security risk.
- `injectRegister: 'auto'` may emit an inline registration script that `script-src 'self' https://accounts.google.com` would block, preventing service-worker registration entirely. The spec must pin a non-inline registration mechanism or add a compliant hash/nonce.
- `http://[::1]:*` may be an invalid CSP source and be silently dropped; the substring test would still pass.

**Required action**: Single-source the directive list; add FRs for every directive or delete the extras; enumerate `img-src`/`font-src`; verify GIS CSP requirements against current Google documentation; pin `injectRegister` to a same-origin external script and test that no inline registration is emitted; parse the CSP with a parser rather than substring matching; add the `https:`/loopback tradeoffs to the risk register.

### B5 — "Precache the whole shell" is not enforceable with the declared configuration

**Affected**: L44, L184–185, L264, L387–389; FR-019, FR-020; US2 AC1; SC-002.
**Sources**: Design B5; Structural 8; Style M14; ZO Nit (build output).

**Finding**:
- Workbox's default `maximumFileSizeToCacheInBytes` is 2 MiB; larger emitted files are silently skipped, so FR-019 can be false with all tests green. No limit or size budget is specified.
- `globPatterns` omits `woff`, `woff2`, `ttf`, `otf`, `wasm`, `json`, `avif`, `webp`, while FR-019 promises "any self-hosted font or static asset." US2 AC1 promises fonts from cache.
- "Every emitted chunk" is a `dist` property, and the repository-only test never builds, so dropped chunks are unobservable.

**Required action**: Pin `maximumFileSizeToCacheInBytes`, add the omitted extensions (or narrow FR-019), add a total precache budget, and add a post-build artifact check that diffs the generated precache manifest against `dist/`.

### B6 — The standard's mandatory Alternatives evaluation is absent

**Affected**: Whole document; expected section between Success Criteria/Assumptions and the normative contracts.
**Sources**: Structural 1; Design B6.

**Finding**: `feature-spec-standard.md` makes an alternatives evaluation mandatory and states that a single-path proposal fails. The spec commits to `vite-plugin-pwa`/`generateSW`/`autoUpdate`, Cloudflare Pages, a static-header CSP, and a hand-authored manifest without comparing `injectManifest`, a hand-written worker, `registerType: 'prompt'`, manifest generation, other static hosts, or lazy GIS loading. Several alternatives would dissolve B3, B4, and B5. "Out of Scope" lists things not built, not things rejected for reasons.

**Required action**: Add a compact Option / Rejected because / Residual cost table covering at least: prompt vs autoUpdate, generateSW vs injectManifest vs hand-written SW, Pages vs one alternative, eager vs on-demand GIS, and hand-authored vs generated manifest.

### B7 — The verification contract cannot certify the success criteria it declares

**Affected**: L19, L40, L61, L84, L104, L242, L244–245, L263–272; FR-068, FR-070; SC-001, SC-002, SC-004, SC-005, SC-006, SC-007, SC-010.
**Sources**: Style B4 and M1; Design B4 and M15; Structural 10; Comprehension 11 and 13; ZO Major (verification).

**Finding**:
- FR-068 forbids the suite from using a browser, network, real service worker, or live deployment. SC-001 (install affordance), SC-002/SC-010 (timed cold start and interactivity), SC-004 (zero CSP violations on the deployed origin), SC-006 (Cache Storage audit after live traffic), and SC-007 (mutation harness) all require exactly those.
- No FR defines the timing budgets, the observation method, or the mutation harness. SC-007 names six seeded defects while the Independent Test seeds four.
- SC-005 ("100% of returning clients reach the new version") is unmeasurable because FR-072 forbids analytics.
- "The install affordance appears within 5 seconds" is controlled by browser engagement heuristics, not the build.
- "Mid-range mobile device," "interactive shell," and "broadband" are undefined.

**Required action**: Split the Definition of Done into (a) deterministic repository/build checks and (b) a named manual post-deploy acceptance checklist with device/network profiles and pass/fail records. Rewrite SC-001/002/005/007/010 as eligibility or observable conditions, or move them to the manual checklist. Align the seeded-defect set with the tests. Add a `wrangler pages dev`-based local check for headers/redirects if the tool is acceptable under the fixed stack.

---

## Majors

### M1 — No Risks & Mitigations section or threat model

**Affected**: L120–152, L274–289. **Sources**: Structural 4; Design 7.

The standard requires failure modes, security implications, and mitigations. The document has edge cases and assumptions but no risk register. Missing risks: service-worker compromise blast radius, deploy skew, token/key exposure, cache and localStorage eviction, header regression, host configuration drift, GIS availability, loopback SSRF, third-party load on every page view. Add a 6–8 row risk table with mitigation and residual risk, plus a short threat model.

### M2 — The GIS baseline is false and the offline error path is misstated

**Affected**: L28, L46, L131, L171, L193, L239, L281, L371–377; FR-012, FR-028, FR-065; US1 AC6. **Sources**: Comprehension 3 and 4; Structural 11; Style M5; Design 18; ZO Major.

`index.html` has no GIS script and no module injects one; `googleIdentity.ts:100–103` returns `GIS_NOT_LOADED` when the global is absent. So "still loads" is false, "MUST preserve" describes a non-existent tag, and FR-065 will fail on day one. Offline, sign-in surfaces `drive.errors.gisNotLoaded`, not `NETWORK_ERROR`; FR-028 conflates the Drive and model error catalogues. The spec also never acknowledges that an eager third-party script contacts Google on every page load. Fix the premise, make FR-012 an explicit add-or-preserve rule, distinguish GIS/Drive/model errors, and add the third-party-load risk (keeping the tag because the user requires it).

### M3 — Update and storage guarantees are overstated or false

**Affected**: L51, L82, L89–90, L222–223, L264, L267; FR-051, FR-052, FR-053; US4 AC2–3; SC-005. **Sources**: Design 11 and 12; Structural 12; Style M9.

`localStorage` is not byte-identical across launches: startup rewrites `compai_settings_v1`, and `memoryCache` writes on load/save. Browsers/OSes can evict script-writable storage, so "the learner's only local copy" is not guaranteed. FR-051's ban on SW "migration" also freezes schema evolution. Restate the property at the SW boundary ("the update process performs no writes to `localStorage`; cleanup is limited to Workbox-owned caches"), keep semantic rehydration rather than byte equality, label Drive the source of truth, and add an unsynced-work warning before an update reload. Remove the migration ban or move it to the persistence owner.

### M4 — Cache-header and service-worker path contracts key on the wrong paths

**Affected**: L65, L73, L211–213, L434–446; FR-043, FR-044, FR-045. **Sources**: Design 9 and 10; Structural 12; Comprehension 9 and 18; ZO Major.

`no-cache` is attached to `/index.html`, but browsers request `/`; rewritten deep links also match only `/*` and receive no directive. `/registerSW.js`, `/icons/*`, and `/favicon.svg` have no rule. `/sw.js` is hardcoded in four criteria but never pinned in the config. `Content-Type` in `_headers` may be ignored by the host and is only text-checked, not wire-checked. Add a `/` rule, define the policy for rewritten HTML (or a `/*` fallback with an `/assets/*` override), pin the SW filename, add rules for the unhashed registration script and icons, and verify the deployed headers rather than only the file text.

### M5 — Vite/plugin/Node/pnpm versions are unowned prerequisites of the gate

**Affected**: L183, L244, L413; `package.json:39`; constitution lines 32–37 and 157. **Sources**: Design 8; Comprehension 6; ZO Major.

The repo runs Vite 8 while the constitution pins Vite 6; the drift is recorded but unresolved. `vite-plugin-pwa` is not a dependency and has no version or peer-range decision. Pages also chooses Node/pnpm because `package.json` has no `engines` or `packageManager`. Since `pnpm build` is part of done, an incompatible plugin blocks GREEN. Add the plugin and Workbox range, resolve or explicitly track the Vite major in the plan's Constitution Check, and pin `packageManager`/`engines`.

### M6 — The Google OAuth origin prerequisite is missing

**Affected**: L61, L266, L289, L300. **Sources**: Design 13; Comprehension 12.

Sign-in on the new origin requires the Cloudflare hostname (and each preview origin) on the OAuth client's authorized JavaScript origins. The spec lists account/DNS/TLS/CI as out of scope but not this. Add it to prerequisites and the post-deploy checklist, including preview-origin behavior.

### M7 — Icon production, provenance, safe-zone verification, and the `icons.svg` collision are unresolved

**Affected**: L164–168, L176–178, L279, L318–358; FR-005–FR-009, FR-014–FR-016. **Sources**: Comprehension 5; Design 17; Structural 17; Style M11; ZO Nit.

There is no raster artwork or stated generation method; `public/icons/` does not exist; `public/icons.svg` is a file that collides conceptually with the proposed directory. "Faithful derivative" is undefined. The favicon has heavy filters and wide-gamut fills and is unaudited for provenance. FR-008's safe zone is declared unverifiable and deferred to "review" with no owner. The Apple touch icon is not required opaque, though iOS renders transparency black. Name the source artwork, the exact generation command, whether PNGs are committed, the review owner for FR-008, and resolve the `icons.svg` vs `icons/` collision.

### M8 — Constitution compliance, prior-spec amendments, and the SDD bundle are not declared

**Affected**: L274–289; `specs/006-pwa-shell-deployment/` contents. **Sources**: Structural 5 and 16.

Prior specs close Assumptions with a line naming the constitution and the satisfied principles; 006 omits it. It also silently amends Feature 005's "offline service workers out of scope" and Feature 003's GIS boundary. State the amendments explicitly and add the constitution compliance line. Separately, this feature currently has no `plan.md` or `tasks.md`; Gate 1 is incomplete until they exist. This review can certify the spec's content only after the findings above, not the SDD bundle.

### M9 — No deploy, smoke, or rollback runbook

**Affected**: L146–150, L226, L248, L304. **Sources**: Design 16; Style M12; Structural 14.

The spec calls the static files normative because they cannot be fixed at runtime, then ships no post-deploy smoke procedure, rollback steps, or kill switch. A bad service worker survives host rollback. Add a short operations section: smoke checks for `/`, `/manifest.webmanifest`, `/sw.js`, `/assets/*`, a missing asset, and a deep link; header dump; install/offline check; Cache Storage inspection; rollback with SW recovery; emergency unregistering worker.

### M10 — The same contracts live in four or five places and have already drifted

**Affected**: L188–189, L199–202, L246–248, L291–300, L302–464; FR vs Out of Scope; manifest prohibition list. **Sources**: Structural 7, 13, 14, and 24; Style N3.

Redirect, CSP, cache-header, and manifest rules appear in US acceptance, Edge Cases, FRs, the normative blocks, and the packaging table. Scope exclusions are encoded both as FRs (FR-048, FR-072, FR-074) and in Out of Scope, with drift (protocol/file handlers appear in one list but not the other). `Permissions-Policy` appears in the block but not the FRs. Consolidate each contract to one normative source and reference it; keep Out of Scope as the only scope-exclusion list; make Edge Cases carry only boundary cases not expressible elsewhere.

### M11 — Terminology and actors are unstable

**Affected**: L1, L17, L36–57, L84, L100, L124, L165, L184, L201, L208, L254–257, L276, L283. **Sources**: Style M2, M3, M4, M7, M25; Comprehension 14.

One canonical term is needed for the shell (contents defined), for the cache layers (versioned precache, empty runtime cache, Cache Storage), and for "endpoint" (configured base URL vs origin). "Consumer," "maintainer," and "cold client" are undefined or shift. "Sign in" should be "authorize Google Drive access," since the app requests an OAuth2 token and does not authenticate identity. Define terms once and use them consistently.

### M12 — Acceptance scenarios contain non-executable terms and compound steps

**Affected**: L19, L23–24, L61, L65–67, L109; US1 AC1–2, US3 AC1–3. **Sources**: Style M6, M17; Structural 17–19; Comprehension 15.

"Browser's installability audit" has no standard instrument; "cold client" has no defined cache/profile state; "correct content type" is unenumerated; "every icon" includes an SVG with no raster dimensions. US1 AC1 conjoins seven assertions, and US3 AC3 fuses two contradictory scenarios. Scope IHDR checks to PNG, name the audit tool/version, define cold state, enumerate media types, and split compound scenarios. Align the MIME check (signature vs extension) across the scenario, FR, and table.

### M13 — Several normative sentences have no observable failure mode

**Affected**: L28, L91, L125, L134, L141, L150, L167, L191, L224, L228, L377; FR-008, FR-026, FR-053, FR-057; US1 AC6. **Sources**: Style M10, M11, M15, M16, M23; Structural 23.

"MUST NOT claim," "ordinary online website," "owned by the app's precache," "in a way that delays it," "reported as installable," and "the release is blocked" identify no artifact or owner. FR-008's safe zone is manual-only but not labelled. Replace each with a concrete observable (named string location, cache-name prefix, tag order, build check, review owner) or move it to the manual checklist.

### M14 — Structural hierarchy and section symmetry drift from the family template

**Affected**: L231–248, L250–257, L291–302, L450–464. **Sources**: Structural 6, 14, 21–22, 24.

Normative contracts are an H2 after Assumptions/Out of Scope instead of `###` under Requirements. The packaging suite is governed twice (group F and the appendix) at different depths. Group F mixes tests, i18n, and pipeline gates. Key Entities has no routing-rule entity for the contested redirect contract. Align with specs 002–005: contracts under Requirements, a single packaging-suite section, a single-concern group for i18n, and a routing-rule entity. Add the standard sections (B6/M1). The title also overstates "Production Deployment" while provisioning is out of scope.

### M15 — FR-069 contradicts itself on new user-facing copy

**Affected**: L243. **Sources**: Style B1.

It forbids new user-facing copy, then specifies localization "if implementation adds" offline/update/install copy. Feature 004 already defines `drive.status.offline`. Choose one rule: either no new copy, or explicitly allow the named surfaces with i18n keys in both dictionaries.

### M16 — The mandated test path needs a stated compile/test mechanism

**Affected**: L195, L233, L240–242, L412. **Sources**: Design 14; Comprehension 8; ZO Major; Structural 15.

`src/config/pwaManifest.test.ts` is user-mandated, but `src/config/` is not a test location, and `tsconfig.app` has no Node globals; importing `vite.config.ts` would pull plugin instantiations into the app program. The spec offers "importable or otherwise statically inspectable" without choosing. Keep the path as required, but specify a dependency-free shared PWA options module, a per-file Node environment pragma, and the tsconfig inclusion/exclusion that keeps `pnpm tsc --noEmit` green. If the path proves unworkable, ask the user before relocating.

---

## Nits

### N1 — Copy polish

Decorative phrases and idioms appear in rationale sections (L17, L36, L38, L59, L80, L82, L102, L130, L137, L152, L283). Replace with neutral statements. Fix wordiness and ambiguous attachments at L23, L67, L84, L88, L214, L221, L371, L464. **Source**: Style N1–N2.

### N2 — Notation and casing

Normalize `index.html` vs `/index.html`, `dist` paths vs served URLs (L213), "Web App Manifest," "home screen," "Google OAuth2," `localStorage`, and uppercase normative MUST/MAY (L149, L186, L194, L287). **Source**: Style N4, N5, N7; Structural 20.

### N3 — Redundant rules

`/^\/oauth/` already matches `/oauth2/`, `/*` makes "no conflicting earlier catch-all" impossible with a single rule, and CSP prohibitions are restated at L133 and L448. Consolidate. **Source**: Style N3, N8; Structural 24; ZO Nit.

### N4 — Undefined micro-terms

Expand or reference IHDR, define "interactive," "routine background check," "destructive update," and "environment secret file." **Source**: Style N6, N10; Comprehension 15.

### N5 — Small correctness items

Apple touch icon should be opaque; add cache rules for `/registerSW.js`, `/icons/*`, `/favicon.svg`; enumerate secret patterns for the `dist` scan; note COOP is an external dependency with a redirect fallback; `X-Frame-Options` is redundant with `frame-ancestors` but retained for legacy clients; state a supported browser matrix. **Source**: Design 22–23; Style N6.

### N6 — CSP parsing

Validate `http://[::1]:*` and all sources with a real parser; substring assertions will not catch dropped sources. **Source**: Design 21; Structural 7.

### N7 — Title precision

"Production Deployment" overstates the deliverable; "PWA Packaging & Cloudflare Pages Hosting Contract" matches the files and the out-of-scope list. **Source**: Style N8.

### N8 — CSP rejection error mapping

L132 asserts a CSP-blocked request surfaces "the existing typed network error," but Features 002/003 do not map CSP rejection. Either define the mapping and test it, or state only that the request is rejected and the UI remains navigable. **Source**: Style N9.

---

## Traceability matrix

| Consolidated | Finding | Source findings | Lines |
|---|---|---|---|
| B1 | Deep-link rendering unsupported | ZO Blocker 1; Comp 1; Struct 3; Design 3; Style B5 | 49, 57, 66, 127, 201, 257, 265 |
| B2 | Single catch-all vs 404 vs deploy skew | ZO Blocker 2; Comp 2; Struct 2; Design 2; Style B2 | 67, 146–147, 199–202, 265, 415–421, 459 |
| B3 | autoUpdate reload loses session/key | Design B1; Comp 10; Struct 10 | 88–89, 183–184, 220–221, 225, 228, 267 |
| B4 | CSP inconsistent/unverifiable/weak | Design B4; Comp 7; Struct 7, 9; Style B3, M22; ZO Major | 57, 69, 205–210, 238, 282, 430–448 |
| B5 | Precache completeness unenforced | Design B5; Struct 8; Style M14; ZO Nit | 44, 184–185, 264, 387–389 |
| B6 | Alternatives section missing | Struct 1; Design B6 | Whole document |
| B7 | Verification contract unsatisfiable | Style B4, M1; Design B4, M15; Struct 10; Comp 11, 13; ZO Major | 19, 40, 61, 84, 104, 242–272 |
| M1 | Risks/threat model missing | Struct 4; Design 7 | 120–152, 274–289 |
| M2 | GIS premise + offline error semantics | Comp 3, 4; Struct 11; Style M5; Design 18; ZO Major | 28, 46, 131, 171, 193, 239, 281, 371–377 |
| M3 | Update/storage guarantees overstated | Design 11, 12; Struct 12; Style M9 | 51, 82, 89–90, 222–223, 264, 267 |
| M4 | Cache-header/SW paths | Design 9, 10; Struct 12; Comp 9, 18; ZO Major | 65, 73, 211–213, 434–446 |
| M5 | Vite/plugin/Node/pnpm versions | Design 8; Comp 6; ZO Major | 183, 244, 413; package.json:39 |
| M6 | OAuth origin prerequisite | Design 13; Comp 12 | 61, 266, 289, 300 |
| M7 | Icon production/provenance/safe zone | Comp 5; Design 17; Struct 17; Style M11; ZO Nit | 164–168, 176–178, 279, 318–358 |
| M8 | Constitution/amendments/SDD bundle | Struct 5, 16 | 274–289; specs/006 contents |
| M9 | Deploy/smoke/rollback runbook | Design 16; Style M12; Struct 14 | 146–150, 226, 248, 304 |
| M10 | Contract duplication/drift | Struct 7, 13, 14, 24; Style N3 | 188–189, 199–202, 246–248, 291–464 |
| M11 | Terminology/actors unstable | Style M2–M4, M7, M25; Comp 14 | Multiple |
| M12 | Non-executable scenarios | Style M6, M17; Struct 17–19; Comp 15 | 19, 23–24, 61, 65–67, 109 |
| M13 | Unobservable normative sentences | Style M10, M11, M15, M16, M23; Struct 23 | 28, 91, 125, 134, 141, 150, 167, 191, 224, 228, 377 |
| M14 | Structural hierarchy/symmetry | Struct 6, 14, 21–22, 24 | 231–257, 291–302, 450–464 |
| M15 | FR-069 copy contradiction | Style B1 | 243 |
| M16 | Test path compile mechanism | Design 14; Comp 8; ZO Major; Struct 15 | 195, 233, 240–242, 412 |
| N1 | Copy polish | Style N1–N2 | Multiple |
| N2 | Notation/casing | Style N4, N5, N7; Struct 20 | Multiple |
| N3 | Redundant rules | Style N3, N8; Struct 24; ZO Nit | 112, 133, 188, 200, 391, 448, 462 |
| N4 | Undefined micro-terms | Style N6, N10; Comp 15 | 50, 93, 122, 132, 150, 264 |
| N5 | Small correctness items | Design 22–23; Style N6 | 357, 437–446, 215 |
| N6 | CSP parser | Design 21; Struct 7 | 208, 432 |
| N7 | Title precision | Style N8 | 1 |
| N8 | CSP rejection error mapping | Style N9 | 132 |

## Recommended remediation order

1. **Remove unsatisfiable contracts**: B1 (routing claim), B2 (redirect rule set + 404 page + smoke/rollback), B3 (autoUpdate credential loss), B5 (precache size/glob).
2. **Add the standard sections**: B6 (Alternatives), M1 (Risks/threat model), M8 (constitution/amendments).
3. **Fix the verification model**: B7 (split deterministic gate from manual post-deploy checklist, rewrite SCs, define mutation set), M16 (test path mechanism).
4. **Reconcile the GIS and error story**: M2 (add the tag, fix the premise, distinguish GIS/Drive/model errors).
5. **Tighten static contracts**: B4 (CSP single source, `injectRegister`, parser), M4 (cache paths, `/`, SW filename), M12 (executable scenarios), M13 (observable sentences).
6. **Correct state and environment claims**: M3 (SW-boundary state guarantee, eviction), M5 (versions), M6 (OAuth origin), M9 (runbook).
7. **Structural and editorial pass**: M10 (deduplicate), M11 (terminology), M14 (hierarchy), M15 (FR-069), M7 (icons), N1–N8.

## Verdict

Not ready for implementation. The spec correctly identifies the static packaging surface and the no-runtime-cache boundary, and its file-level contracts are precise. It fails on three counts: it asserts behaviours the app and host cannot deliver (B1, B2, B3), it cannot verify its own success criteria (B4, B5, B7), and it omits two sections the review standard requires (B6, M1). Fix the seven blockers before writing tests; the majors can be resolved in the same revision.
