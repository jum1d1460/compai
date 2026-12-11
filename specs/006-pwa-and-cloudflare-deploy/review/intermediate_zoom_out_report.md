# Stage 8 — Intermediate Zoom Out Report

**Target**: `specs/006-pwa-shell-deployment/spec.md` (L1–464)
**Reviewer**: Skeptical Architect (Zoom Out Goldfish)
**Standard applied**: `specs/001-second-brain/review/standards/zoom-out-standard.md` (workspace copy, 60 lines; read in full)
**Inputs read**: target spec; prior Stage 5–7 reports; `AGENTS.md`; `.specify/memory/constitution.md`; specs 001–005 (targeted); `index.html`; `package.json`; `vite.config.ts`; `vitest.config.ts`; `tsconfig{,.app,.node}.json`; `AppShell.tsx`; `useMemoryStore.ts`; `useSettingsStore.ts`; `googleIdentity.ts`; `googleDrive.ts`; `useStartupLanguage.ts`; `memoryCache.ts`; `public/`; `src/assets/`; `feature-spec-standard.md`.
**Date**: 2026-12-11

Read-only. No files modified.

---

## 1. Verdict on the consolidated blockers and majors (code-verified)

### Blockers

**B1 — Deep links render a route that does not exist. REAL. Blocker.**
Confirmed: `AppShell.tsx:56` keeps the view in `useState<ViewId>('studio')`; `package.json` has no router; `specs/004-bilingual-ui/spec.md:179` excludes URL routing. L49 ("the route renders"), L66 (`/wiki`, `/studio/anything`), L127, L201, L257, L265 are unsatisfiable. Additional point the prior stages did not make: the user brief (L9) never asked for deep links — it asked for a `_redirects` file. The honest minimum claim is "any unknown path returns the shell with 200; the app boots to Written Studio; the path is not mapped to a view." That keeps the mandated SPA rewrite and deletes a whole acceptance surface. Cheap fix, no design loss.

**B2 — Single `_redirects` rule vs. `/assets/*` 404. REAL contradiction, but the prescribed remedy is overbuilt. Blocker (as written).**
The contradiction is real (L67/L201–202/L415–421). Two things in the consolidated report are wrong, though:
- Third-order claim "a missing `/sw.js` served as HTML 200 strands installed clients until site data is cleared" is false and contradicts the spec's own FR-055 (L226): a failed update fetch leaves the existing worker and its precache in service.
- The recommended fix (ordered rule set + `404.html` + rule-ordering assertions + smoke checks + rollback runbook) builds a second contract to satisfy a criterion with no user-visible value. A missing hashed chunk is already a broken deploy; HTML-200 and 404 produce the same browser-side failure. The minimal fix is to delete FR-034 (L202), the second half of US3 AC3 (L67), the second clause of SC-003 (L265), and edge L147. If the team wants diagnosability, one extra rule is fine — but it must not be sold as fixing deploy skew (see §2.1).

**B3 — `autoUpdate` reload destroys in-memory credentials. REAL. Blocker (as written), narrow rather than redesign.**
Confirmed: `useSettingsStore.ts:28` and `partialize` (L132–139) exclude `apiKey`; `useMemoryStore.ts:659` holds the token in memory only. FR-054 (L225) and US4 AC2's "rehydrates the same … endpoint configuration" (L89) are false by construction. The user's actual mandate ("actualización … sin perder el estado en localStorage", L9) *is* satisfied — the SW never touches `localStorage`. So the fix is to delete the overreach, not the mechanism. Also: the reload requires no app code — `vite-plugin-pwa`'s auto-update registration performs it. Comprehension #10's worry that an implementer must write a `controllerchange` listener is unfounded; the spec should simply name the plugin default.

**B4 — CSP. PARTIALLY REAL. Major, not Blocker.**
Real parts: normative directives with no FR (`style-src`, `form-action`, `worker-src`, `Permissions-Policy` at L431–432 vs FR-037–042 and FR-064); FR-041 (L209) is open-ended while the block answers it with `img-src … https:`; and `injectRegister: 'auto'` (L385) may emit an inline registration script that L206/L432 would block — that must be pinned to `'script-defer'` before coding.
Overstated parts: "GIS needs a separate Google style/connect/frame source" — a CSP host-source without a path (`https://accounts.google.com`) already matches every path, so script/frame/connect to `/gsi/*` are covered. `style-src 'unsafe-inline'` is asserted, not evidenced: the app ships no inline styles (`index.html` has none; the only `style={{}}` in `src/` is `TelemetrySummary.tsx:86`, which React applies via CSSOM and CSP does not block). Either cite Google's current GIS CSP guidance or drop it.
Wrong remedy: adding `wrangler pages dev` to the gate adds a tool outside the fixed stack and pushes toward network/browser-dependent verification the constitution forbids (`constitution.md:121–123`).

**B5 — Precache completeness. OVERSTATED. Major-low, arguably Nit.**
No self-hosted font exists (`src/index.css:5` is `system-ui`), and `src/assets/{hero.png,vite.svg,react.svg}` plus `public/icons.svg` are unreferenced — Vite never emits them, so there is no silent >2 MiB skip and no emitted font to miss. The FR-019 (L184) vs `globPatterns` (L389) mismatch is a real textual inconsistency but currently inert. Fix by adding `woff2` to the glob or narrowing FR-019. Do **not** add `maximumFileSizeToCacheInBytes`, a precache budget, and a dist differ on this evidence.

**B6 — Alternatives section missing. REAL. Blocker against the project standard.**
`feature-spec-standard.md:13–18` makes it mandatory. A five-row table (autoUpdate vs prompt; generateSW vs injectManifest; Pages vs one host alternative; eager vs on-demand GIS; hand-authored vs generated manifest) is cheap and is exactly where the YAGNI decisions belong.

**B7 — Verification cannot certify the success criteria. REAL. Blocker.**
FR-068 (L242) forbids browser/network/SW/deployment; SC-001/002/004/005/006/007/010 require exactly those. Split into (a) deterministic repository suite and (b) a named manual post-deploy checklist. Note also SC-008 (L270) claims "no secret material" in `dist`, which no FR or suite owns.

### Majors

- **M1 Risks — REAL, Major.** Cheap table; no code impact.
- **M2 GIS premise — REAL, Major, but one of its sub-claims is wrong.** `index.html:1–13` has no GIS script. However, `specs/003-drive-persistence-stores/research.md:7` and `plan.md:141` explicitly decided "the application shell ships the `<script>` tag", so 006's assumption is traceable — the structural report's "cross-reference inaccuracy" is incorrect. The real defects are: 003's decision was never implemented, and offline sign-in surfaces `GIS_NOT_LOADED` (`googleIdentity.ts:100–103`), not `NETWORK_ERROR` (`googleDrive.ts:109`), so L46 and L131 disagree.
- **M3 localStorage byte-identical — REAL, Major.** The app rewrites state on every boot: `useStartupLanguage.ts:55` → settings persist write; `memoryCache.write` stores a `savedAt` timestamp (`memoryCache.ts:72`). "Byte-identical" is false even without an update. Restate as the SW-boundary invariant the user actually asked for.
- **M4 Cache-header paths — REAL but impact overstated.** Add a `/` rule and pin `filename: 'sw.js'`. But for installed clients the document comes from the Workbox precache, not the HTTP cache, so `/` caching is *not* the update mechanism; say so, or FR-049/SC-005 readers will misattribute it. FR-044's `Content-Type` in `_headers` should move to the post-deploy checklist or be deleted.
- **M5 Versions — REAL, Major, and the highest practical risk to the gate.** `vite ^8.4.0` (`package.json:39`), no `vite-plugin-pwa`, no `packageManager`/`engines`; constitution pins Vite 6 and already records the drift. `pnpm build` is in the DoD, so an incompatible plugin blocks GREEN.
- **M6 OAuth origin — REAL but MIS-FRAMED. This is the most important correction in this report.** See §2.2. `googleClientId` is learner-supplied and learner-persisted (`specs/004-bilingual-ui/spec.md:211, 678`; `useSettingsStore`), so there is no maintainer-owned OAuth client to update. The constraint falls on *every learner using a public deployment*, and every preview origin is a distinct origin.
- **M7 Icons — REAL, Major-low.** `public/` holds only `favicon.svg` (48×46, filtered, glyph fills the viewBox) and `icons.svg`; `public/icons/` does not exist. FR-015 already permits dev-time tooling, so the gap is naming the method (one-time external rasterise, commit PNGs) and the review owner, plus the `icons.svg` vs `icons/` name collision.
- **M8 Constitution/amendments — REAL, but one paragraph.** 004:641 and 005:810 both put "offline service workers" out of scope; 006 reverses that and never says so. Separately, `plan.md`/`tasks.md` are absent, so Gate 1 is unsatisfied — procedural Blocker for starting implementation.
- **M9 Runbook — PARTLY REAL.** A five-line post-deploy smoke checklist in `plan.md` is proportionate. A "kill-switch service worker" is not: shipping a fixed build auto-updates clients, which is exactly the recovery path FR-055 already assumes.
- **M10 Duplication — REAL, Major-low.** Single-source each contract.
- **M11/M12/M13/M14 — REAL, editorial/structural.** M15 (FR-069, L243) is a genuine contradiction. M14's hierarchy drift (contracts as H2 after Assumptions) is real and cheap.
- **M16 Test path/mechanism — PARTLY REAL, OVERSTATED.** The mechanism objection does not hold: the repo already reads files as text via `?raw` imports (`noLiteralAudit.test.ts:4–7`), `@types/node` is installed, and Vitest's `jsdom` environment still runs on Node, so `node:fs` works. No tsconfig surgery or shared `pwaOptions` module is needed. One sub-point is right: **do not import `vite.config.ts` from the test** — `tsc -b` would pull Vite and its plugins into the DOM project. And the path itself is not evidenced as user-mandated (§3.1).

---

## 2. Architecture-level findings the prior stages missed

### 2.1 Two fallback layers, one story — Major (real)
The spec never states which layer covers which client state. The host rewrite covers uncontrolled/cold clients; the SW's `navigateFallback` covers installed clients. Consequences the document gets wrong:
- The update lifecycle (FR-049–FR-058) is governed by the SW version, not by `_headers` cache rules. US3 AC9 (L73) and FR-043 (L211) are hygiene for first-load/rollout, not the update mechanism.
- Deploy skew (edge L139, FR-058) cannot be fixed by `_redirects`; the only in-app remedies are a `vite:preloadError` reload handler or accepting a manual refresh. The spec claims convergence with no mechanism (L229) — either state the limitation or drop FR-058/US4 AC5.
- Because `start_url` is `/`, deep links have no product value today (§1, B1). The `_redirects` file exists to satisfy the requested host configuration, not to unlock routes. Say that; it removes the temptation to invent routing.

### 2.2 The OAuth client is per learner, so "deployable" ≠ "Drive works for users" — Major (real, unmodelled)
`googleClientId` is entered in Settings and persisted (`specs/004-bilingual-ui/spec.md:211, 678`). A public Cloudflare deployment therefore requires **each learner** to add the deployment origin to the authorised JavaScript origins of their own OAuth client. Every `<hash>.pages.dev` preview is yet another origin. This is not a maintainer TODO (M6's framing) and it is not covered by "Cloudflare account, DNS, TLS, CI" (L289). It belongs in Assumptions and in the deployment section, because it determines whether the headline story ("a maintainer connects the repository … Google sign-in and Drive calls are allowed", L57) is true for anyone except the person who ran the test.

### 2.3 Precache completeness has no owner in the Definition of Done — Minor/Major boundary
`FR-019/FR-020` (L184–185) are `dist` properties; the mandated suite never builds (FR-068), and `pnpm build` only proves the build ran. Either accept the residual risk explicitly or add one build-time assertion — but the spec currently claims both enforcement and non-enforcement.

### 2.4 The worker inherits the page CSP — Nit
`_headers` applies `/*` to `/sw.js`, so the worker global is governed by `default-src 'self'; connect-src 'self' …`. Same-origin `importScripts` and precache fetches are allowed, so nothing breaks today, but it is an unstated coupling worth one sentence (or a path exclusion) so a future CDN import does not fail silently.

### 2.5 Speculative configuration is still present — Nit
`navigateFallbackDenylist` (L188–189, L391–397): with `runtimeCaching: []` and no same-origin API paths in this app, the list is inert; `/^\/oauth/` already subsumes `/^\/oauth2\//`; and FR-066/L462 asserts the exact five-regex list, which is a pure change-detector. `includeAssets` (L387) is redundant with `globPatterns` (public assets are copied into `dist` and match `**/*.{svg,png}`). Both can go.

### 2.6 Two "user-mandated" constraints in the consolidated report are not in the user's brief — see §3.1

---

## 3. Overcorrections and unnecessary complexity that remediation would introduce

### 3.1 The remediation is artificially constrained by invented user mandates — Major
The only user text available is L9. It mandates: manifest + iconography; offline-first SW *without API caching*; `public/_headers` and `public/_redirects`; packaging validation tests; and Given/When/Then cases for offline launch and SW update without losing `localStorage`. It does **not** mandate `registerType: 'autoUpdate'`, `generateSW`, the test path `src/config/pwaManifest.test.ts`, or an eager GIS tag. The critic report's "constraints on remediation (user-mandated, do not silently change)" therefore over-constrains the fix: relocating the suite to `src/test/` and choosing `'prompt'` are both available without asking the user. Keeping `autoUpdate` is still defensible — but justify it in the required Alternatives table, not as an untouchable premise.

### 3.2 B2 remedy: rule-set expansion
Ordered rules + `404.html` + ordering assertions + smoke checks + rollback runbook to satisfy a criterion whose failure mode is indistinguishable from a 404 at the browser. Delete the criterion instead.

### 3.3 B4/B7 remedy: browser and host tooling
`wrangler pages dev`, Lighthouse, Playwright, and a `securitypolicyviolation` listener inside the app are all new dependencies, new code, and (for the listener) new copy. The constitution's test model is deterministic, network-free Vitest. Use a manual DevTools checklist with named steps and a pass/fail record; do not add an execution framework to a static-file feature.

### 3.4 B3 remedies: app-level guards
A "defer the reload while a lesson is in flight" rule, an unsynced-work prompt, or a `vite:preloadError` reload handler all add runtime code, new i18n keys, and new state coupling — against FR-069 (L243) and the user's "no new copy" stance. The proportionate remedy is a truthful sentence in US4 and the removal of FR-054.

### 3.5 M16 remedy: shared config module and tsconfig surgery
A dependency-free `pwaOptions` module imported by both `vite.config.ts` and the test looks tidy but adds a new module whose types must compile in two TS projects and is imported by the Vite node project. With `?raw` (or `node:fs` + `import.meta.url`) the test needs no production code change at all. Prefer the zero-module option.

### 3.6 B5 remedy: precache budgets and dist differ
No evidence of a size problem; no fonts; the large assets in `src/assets` are unreferenced. Fix the glob text, defer the budget.

### 3.7 Nit: icon set
192/512 `any`, one maskable 512, and the 180 apple icon cover the target platforms this feature names. The 192 maskable and the SVG `any` (L164) are optional; each extra file is another artefact to generate, test, and keep on-brand. Keep them only if the user asked for the SVG explicitly — they did ask for "Iconografía", not for six files.

---

## 4. Does the spec still solve the actual deployment problem?

Yes — in outline. The four mandated deliverables are all present and the core contracts are factually consistent with the repository: `#863bff` is the favicon colour, `bg-slate` matches `#f8fafc`, there is no router (so no deep-link surface exists), Drive/model errors are already typed and translated, and the no-runtime-cache boundary is the right primary defence. Nothing in the blocker set requires redesigning the feature; every one is a claim that overreaches the mechanism.

The remaining scope is justified only after trimming. Roughly a third of the document — US4's lifecycle micro-guarantees (multi-tab convergence, no cache accumulation, eviction self-heal, update-check retry, failed-install retention), the unmeasurable half of the success criteria, and the duplicated normative blocks — adds text, not capability. Those are Workbox defaults or platform behaviours nobody can enforce from this repository, and the user did not ask for them. Cut them and the feature is: manifest + icons + head tags, one SW config, two host files, one deterministic test suite, one short manual checklist.

---

## 5. Must change before implementation (priority order)

### P0 — Contradictions and false premises (blockers)

1. **Decide the redirect contract in one sentence.** Recommended: delete FR-034 (L202), US3 AC3's second half (L67), SC-003's second clause (L265), and edge L147; state that unmatched paths return the shell and that assets are always served as themselves when present. Alternative (only if diagnostics are wanted): one `/assets/* → 404` rule and drop "single rule" (L421). Either way, do not add a rule-ordering/smoke/rollback apparatus.
2. **Narrow deep links**: L49, L66, L127, L201, L257, L265 — shell returned, app boots to Written Studio, path not mapped. Remove `/wiki` and `/studio/anything`.
3. **Correct the state contract**: FR-052 (L223) → "the update process performs no writes to `localStorage`; cleanup is limited to Workbox-owned caches"; delete or qualify FR-054 (L225); change US4 AC2's "endpoint configuration" to "persisted `baseUrl`/`model`/`timeoutMs`/`googleClientId`; state that the activation reload clears the Drive session and API key; drop FR-058/US4 AC5 or state that an open tab may need a reload.
4. **Fix the GIS story**: L28 "still loads" → this feature adds the tag (or states it was decided in 003 R1 and was never implemented); L46 vs L131 → offline sign-in is `GIS_NOT_LOADED`, offline Drive/model calls are `NETWORK_ERROR`; FR-028 (L193) names both catalogues.
5. **Pin `injectRegister: 'script-defer'`** (L385) and add the matching FR + assertion; single-source the CSP directive list and add FRs for `style-src`, `form-action`, `worker-src`, `Permissions-Policy` (or delete them from L432); drop `style-src 'unsafe-inline'` or cite Google's GIS CSP documentation; verify Google host coverage is `https://accounts.google.com` (it already covers `/gsi/*`).

### P1 — Verification model

6. Split the DoD: deterministic suite (manifest, icons, `_headers`, `_redirects`, `index.html`, config values) vs. a named manual post-deploy checklist (`/`, `/sw.js`, `/manifest.webmanifest`, `/assets/*`, a missing asset, a deep path, header dump, install + offline launch, two-tab update, Cache Storage inspection). Rewrite SC-001/002/004/005/006/007/010 as either structural or manual-with-profile; align the seeded-defect set with the tests (SC-007 names six, US5's test seeds four).
7. Decide the suite mechanism and location. Recommended: `src/test/pwaPackaging.test.ts` (the path at L233 is not user-mandated), using the existing `?raw` pattern; do not import `vite.config.ts`; move `dist`/secret assertions to the manual checklist or delete them.

### P2 — Required standard sections

8. Add **Alternatives Considered** (five rows) and **Risks & Mitigations** (6–8 rows: SW compromise, deploy skew, token/key loss on update, per-learner OAuth origin, storage eviction, header regression, GIS availability/third-party load, loopback SSRF). Add the constitution compliance line and one sentence naming the 004/005 out-of-scope reversal.

### P3 — Deployment correctness

9. Pin `vite-plugin-pwa` and its Workbox range against Vite 8; add `packageManager` and `engines`; record the Vite-major drift resolution in the plan's Constitution Check.
10. `_headers`: add a `/` rule (or make `/*` no-cache and override `/assets/*`), pin `filename: 'sw.js'`, drop or relocate FR-044.
11. Icons: name the source artwork, the one-time rasterise method, whether PNGs are committed, the FR-008 review owner, and resolve `public/icons.svg` vs `public/icons/`.
12. Prune: denylist regex list (FR-023/024, L391–397, L462), `includeAssets`, optional icon sizes, US2 AC8 eviction self-heal, US4 AC3 "no cache accumulation".

### P4 — Process

13. Write `plan.md` and `tasks.md`. Gate 1 is not satisfied; no test may be written before they exist (`constitution.md:97–104`).

---

## Verdict

Not ready, but close. The four mandated deliverables survive every finding; the blockers are false or unsatisfiable claims layered on top of correct static contracts. Resolve P0 (roughly ten edits), split the verification model (P1), and add the two standard-mandated sections (P2) — after that the spec is implementable, and the trimmed scope is smaller than the current document, not larger. The main risk to avoid during remediation is trading one overreach for another: the prior reports' remedies (ordered redirect rule set, `wrangler`/browser tooling, in-app update guards, shared config modules, precache budgets) would each add a layer the deployment problem does not need.

---

## Orchestrator reconciliation note (not part of the reviewer report)

The Stage 8 reviewer's §3.1 and recommendation 7 are factually wrong about the user brief. The original request at L9 explicitly requires:

- `vite-plugin-pwa` with `estrategia generateSW` and `registerType: 'autoUpdate'`;
- the packaging test at `src/config/pwaManifest.test.ts`;
- preserving the non-blocking `https://accounts.google.com/gsi/client` load.

Therefore those three constraints remain in force unless the user changes them. The reviewer's mechanism point still applies: use the existing `?raw` pattern or a Node `fs` read, do **not** import `vite.config.ts`, and keep the mandated path with a per-file Node environment if needed. Its corrections to B2 (delete the 404 criterion rather than build a rule apparatus), B4 (host-source path coverage; `style-src` unproven), B5 (no emitted fonts today), M6 (per-learner OAuth client), and M16 (simpler test mechanics) are accepted and should guide remediation.
