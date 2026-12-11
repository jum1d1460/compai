# Goldfish Annotated Review Report

**Status:** resolved
**Target:** `specs/006-pwa-shell-deployment/spec.md` (full file, L1–464)
**Date:** 2026-12-11
**Findings source:** `review/critic_report.md` + `review/intermediate_zoom_out_report.md`

## Prioritized Findings & AI Suggestions

---

### B1 — Deep-link acceptance claims require routing that does not exist

- **Affected Scope:** L49, L57, L61, L66, L127, L201, L257, L265 (US2 AC6, US3 intro/AC2, edge case, FR-033, Key Entities, SC-003).
- **Discrepancy Description:** The spec says a cold `/wiki` or `/studio/anything` request returns the shell **and the route renders**. Feature 004 FR-003 excludes deep-link routing, and `AppShell.tsx:56` holds the view in `useState<ViewId>('studio')` with no router.
- **Rationale:** The host can rewrite any unknown path to `index.html`, but the app has no URL-to-view mapping. The acceptance criterion cannot pass.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** The user brief requires a SPA fallback in `_redirects`, not routing. Rewriting the claim preserves the mandated fallback and removes an impossible acceptance surface.
- **Proposed Edit:**
  - Location: US2 AC6 (L49).
  - Change: "**Given** a same-origin navigation to an unknown path such as `/wiki` while offline, **When** the request is handled, **Then** the precached SPA shell is returned, the app boots to its default Written Studio view, and the path is not mapped to a view; the service worker does not return 404."
  - Location: US3 intro (L57).
  - Change: "deep links work on hard reload" → "unknown paths return the SPA shell on hard reload".
  - Location: US3 Independent Test (L61) and AC2 (L66).
  - Change: replace `/studio/anything` with an unknown path such as `/wiki`; add "the app boots to its default view; the path is not mapped to a route".
  - Location: Edge case (L127).
  - Change: "**Unknown path `/wiki` offline**: the precached shell is returned and the app boots to its default view; the path is not mapped to a view."
  - Location: FR-033 (L201).
  - Change: append "URL paths are not mapped to views: the app always boots to its default view."
  - Location: Key Entities (L257).
  - Change: "**Unknown path**: A same-origin URL that is not a physical file and receives the SPA shell; it is not mapped to a view."
  - Location: SC-003 (L265).
  - Change: "100% of tested unknown paths return HTTP 200 with the app shell on a cold request; the app boots to its default view; 0 existing static assets are rewritten to HTML."

---

### B2 — The single `_redirects` catch-all cannot satisfy the 404 requirement

- **Affected Scope:** L67, L146–147, L199–202, L265, L415–421, L459 (US3 AC3, edges, FR-031–034, redirect contract, packaging table).
- **Discrepancy Description:** Cloudflare Pages serves existing assets first and applies `_redirects` to everything else. A missing `/assets/oldhash.js` matches `/* /index.html 200` and returns HTML 200, while FR-034 requires 404 and FR-032 forbids another rule.
- **Rationale:** The 404 requirement has no implementation under the mandated single-rule file. The packaging test would lock in the contradiction.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** The user did not ask for a missing-asset 404. Deleting that requirement is smaller and safer than building an ordered rule set, a `404.html`, ordering assertions, and a rollback apparatus. The Stage 8 reviewer's third-order claim that a missing `/sw.js` strands clients is contested: FR-055 already preserves the active worker when an update fetch fails.
- **Proposed Edit:**
  - Location: FR-034 (L202). Delete the requirement.
  - Location: US3 AC3 (L67). Replace with: "**Given** a request for an existing static asset, **When** the SPA fallback rule exists, **Then** the asset bytes are returned unchanged."
  - Location: SC-003 (L265). Remove "and 0 static assets are rewritten to HTML"; keep "0 existing static assets are rewritten to HTML" only.
  - Location: Edge case (L147). Delete "**Missing asset under `/assets/`**: returns 404…".
  - Location: Edge L146. Replace with: "**`_redirects` and existing assets**: existing assets take precedence; the catch-all applies only to unmatched paths. A missing path returns the shell with 200; this is an accepted limitation."
  - Location: FR-031/FR-032 (L199–200) and normative block (L417–421).
  - Change: "`_redirects` MUST contain `/* /index.html 200` as the only rewrite rule. The rule MUST be a 200 rewrite, not a 301/302. Missing paths, including missing files under `/assets/`, are not promised a 404."
  - Location: Assumptions. Add: "Cloudflare Pages serves existing assets before `_redirects`; unmatched paths receive the shell with 200."

---

### B3 — `autoUpdate` reloads clear the in-memory Drive session and API key

- **Affected Scope:** L80–94, L183–184, L220–228, L267 (US4, FR-018/049–058, SC-005).
- **Discrepancy Description:** `autoUpdate` with `skipWaiting`/`clientsClaim` reloads the page. The Drive token is memory-only (`useMemoryStore.ts:659`, no `persist`), and `apiKey` is excluded from persisted settings (`useSettingsStore.ts:28`, `partialize` 132–139). FR-054 and US4 AC2 therefore claim the opposite of what happens.
- **Rationale:** A reload is a sign-out and an API-key wipe. The user requires `autoUpdate`, so the contract must describe the real consequence rather than pretend otherwise.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** The user's mandated outcome is that `localStorage` survives, and it does. The overreach is the claim that in-memory credentials survive. Correct the text; do not add app-level reload guards, which would introduce new copy and runtime state.
- **Proposed Edit:**
  - Location: US4 intro (L80) and Why (L82).
  - Change: "every persisted setting, language configuration, and memory record in `localStorage` survives; the in-memory Drive session and API key are cleared by the activation reload, and the learner reconnects and re-enters the key." Replace "only local copy" with "local working copy; Drive remains the source of truth."
  - Location: US4 Independent Test (L84).
  - Change: "the persisted `localStorage` keys and values are unchanged; the in-memory Drive session and API key are cleared; the consumer sees the new build; Cache Storage contains only the new precache."
  - Location: US4 AC2 (L89).
  - Change: "every persisted key and value is unchanged; the app rehydrates the same target language, UI locale, persisted `baseUrl`, `model`, `timeoutMs`, `googleClientId`, and memory record. The in-memory Drive session and API key are cleared."
  - Location: FR-051 (L222).
  - Change: "Activation MUST delete outdated precaches and MUST NOT delete, rewrite, or namespace `localStorage` keys. Persisted-schema migration remains application-owned and is not performed by the service worker."
  - Location: FR-052 (L223).
  - Change: "The update process MUST perform no writes to `localStorage`. The activation reload clears the in-memory Drive session and API key; this is expected and MUST NOT be described as preserving them."
  - Location: FR-054 (L225).
  - Change: "An update MUST NOT duplicate a memory record or mark a sync as completed when it was not. An activation reload clears the in-memory Drive session and API key."
  - Location: FR-058 (L229).
  - Change: "Open tabs may require one reload after activation. The app MUST NOT claim seamless multi-tab convergence."
  - Location: SC-005 (L267).
  - Change: "After a release, returning online clients reach the new version by their second launch; the service worker alters 0 persisted `localStorage` values; in-memory credentials are excluded from this guarantee."
  - Location: Edge L140 and Assumptions L286–287.
  - Change: remove "byte-identically"; state "the service worker performs no writes to `localStorage`."

---

### B4 — The CSP directive set is partly untraced and the registration script may be blocked

- **Affected Scope:** L57, L69, L203–210, L238, L282, L430–448 (FR-035–042, FR-064, assumptions, header block).
- **Discrepancy Description:** `style-src`, `form-action`, `worker-src`, and `Permissions-Policy` appear in the header but not in FR-037–042; FR-041 is open-ended; `injectRegister: 'auto'` may emit an inline script that `script-src` blocks.
- **Rationale:** Copying the header and following the FR list produce different policies, and the test cannot assert an open set. Inline registration would prevent the service worker from registering at all.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Keep the policy minimal and traceable. Pin registration to an external same-origin script. Enumerate image and font sources. Drop `style-src 'unsafe-inline'` because no inline style requirement is demonstrated; the GIS button renders in its own frame.
- **Proposed Edit:**
  - Location: FR-035 (L203).
  - Change: add "and `Permissions-Policy: camera=(), microphone=(), geolocation=()`".
  - Location: FR-037 (L205).
  - Change: add "`style-src 'self'`, `worker-src 'self'`, and `form-action 'self'`".
  - Location: FR-041 (L209).
  - Change: "The CSP `img-src` MUST be `'self' data: https://*.googleusercontent.com`; `font-src` MUST be `'self' data:`."
  - Location: FR-038 (L206) and header block (L432).
  - Change: ensure `script-src 'self' https://accounts.google.com`; remove `style-src 'unsafe-inline'`; use `style-src 'self'`; use `img-src 'self' data: https://*.googleusercontent.com`; use `font-src 'self' data:`; remove `http://[::1]:*`.
  - Location: `vite.config.ts` contract (L385).
  - Change: `injectRegister: 'script-defer'` and add note "registration MUST be an external same-origin script; no inline registration script is emitted."
  - Location: FR-018 (L183) and FR-030 (L195).
  - Change: add "registration MUST be an external same-origin script" and "the test MUST assert no inline registration".
  - Location: Assumption L282.
  - Change: delete the `style-src 'unsafe-inline'` justification; state "no inline styles are required; GIS renders its button in its own frame."
  - Location: FR-064 (L238) and packaging table (L460).
  - Change: "parse the CSP into a directive map and assert the exact directives defined by FR-037–FR-042 and the header contract; no new parser dependency."

---

### B5 — Precache contract and glob disagree

- **Affected Scope:** L44, L184–185, L264, L387–389 (FR-019/020, US2 AC1, config).
- **Discrepancy Description:** FR-019 promises "any self-hosted font or static asset", but `globPatterns` omits `woff`, `woff2`, `ttf`, `otf`, `wasm`, and `json`. No fonts are currently emitted, so the mismatch is inert but real.
- **Rationale:** A future self-hosted font would be promised by the FR and skipped by the config.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Align the text to the build. Do not add a precache byte budget or a `dist` differ: no evidence of a size problem, and those add verification surface the feature does not need.
- **Proposed Edit:**
  - Location: FR-019 (L184).
  - Change: "The precache MUST contain the build-emitted files matching the configured glob: `index.html`, JavaScript, CSS, web manifest, SVG and PNG icons, and, if present, self-hosted `woff`/`woff2` fonts. Files larger than the precache tool's limit are excluded by that tool; the project currently emits none."
  - Location: `globPatterns` (L389).
  - Change: `['**/*.{js,css,html,svg,png,ico,webmanifest,woff,woff2}']`.
  - Location: US2 AC1 (L44).
  - Change: "self-hosted fonts, if emitted" rather than an unconditional font claim.
  - Location: FR-020 (L185).
  - Change: "The JavaScript glob MUST cover emitted chunks. Completeness of emitted chunks is verified in the manual post-build check, not by the repository-only suite."

---

### B6 — Alternatives Considered section is missing

- **Affected Scope:** Whole document; expected between Success Criteria and Assumptions.
- **Discrepancy Description:** `feature-spec-standard.md` makes an alternatives evaluation mandatory. The spec commits to one path without recording rejected options.
- **Rationale:** The standard fails a single-path proposal, and the alternatives explain why the chosen tradeoffs are acceptable.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** A five-row table is cheap and records the decisions already made.
- **Proposed Edit:**
  - Location: New `## Alternatives Considered` after `## Success Criteria`.
  - Change: add a table with:
    - `autoUpdate` vs `prompt`: `autoUpdate` per brief; residual: activation reload clears in-memory credentials.
    - `generateSW` vs `injectManifest`/hand-written: `generateSW` per brief; least configuration; residual: less control over Workbox internals.
    - Cloudflare Pages vs Netlify/Vercel: Pages per brief; static files portable; residual: host-specific `_headers`/`_redirects` semantics.
    - Hand-authored manifest vs plugin-generated: hand-authored for one source and exact icons; residual: manual parity with build.
    - Eager GIS tag vs on-demand injection: eager per brief and Feature 003 R1; residual: third-party request on first load; recorded risk.
    - Static CSP headers vs meta/nonce: headers for the whole origin; residual: cannot vary per deployment without a new deploy.

---

### B7 — Verification contract cannot certify its success criteria

- **Affected Scope:** L19, L40, L61, L84, L104, L242, L244–245, L263–272 (Independent Tests, FR-068/070, SC-001–010).
- **Discrepancy Description:** FR-068 forbids browser, network, service worker, and deployment; SC-001/002/004/005/006/007/010 require them. Timings, device profiles, and the mutation harness are undefined.
- **Rationale:** A gate cannot certify what it refuses to run.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Split deterministic repository checks from a manual post-deploy checklist. Keep the automated gate small and reproducible; move install/offline/CSP/cache checks to a named, recorded manual pass.
- **Proposed Edit:**
  - Location: New `### Verification Plan` under Requirements (after Key Entities).
  - Change: add two subsections:
    - **Automated gate**: `pnpm test:run` (packaging suite), `pnpm tsc --noEmit`, `pnpm oxlint`, `pnpm build` exit 0. The suite reads repository files only and does not depend on the runner time zone.
    - **Manual post-deploy checklist**: reference profiles (desktop Chrome latest, Android Chrome latest, iOS Safari latest; offline via DevTools; broadband ≥ 10 Mbps). Steps: install eligibility, offline launch, existing asset 200, unknown path shell 200, header dump, Google authorization + Drive round-trip, model connection test, two-tab update, Cache Storage inspection. Record pass/fail.
  - Location: SC-001.
  - Change: "Eligibility: HTTPS, valid manifest with 192/512 `any` and `maskable` icons, `standalone`, root `start_url`/`scope`. Install prompt visibility is browser-controlled and is checked in the manual checklist, not timed."
  - Location: SC-002.
  - Change: "After one online load, the installed app renders an interactive shell offline within 2 seconds on the reference Android profile; 100% of shell assets come from the precache. Manual."
  - Location: SC-004.
  - Change: "Manual checklist: 0 CSP violations for Google authorization, Drive save/load, and the model connection test on the deployed origin."
  - Location: SC-005.
  - Change: as in B3.
  - Location: SC-006.
  - Change: "Manual checklist: after sign-in, Drive sync, and one lesson, 0 API responses and 0 learner records exist in Cache Storage."
  - Location: SC-007.
  - Change: "The packaging suite fails for each of the six seeded defects (missing field, missing icon, wrong icon size, removed header, altered redirect, permissive CSP) when applied manually; record the results."
  - Location: SC-010.
  - Change: merge into SC-002 or state "Repeat visit serves the shell from precache and reaches interactivity within 1 second on the reference desktop profile. Manual."
  - Location: FR-068 (L242).
  - Change: "MUST NOT depend on the runner's time zone."
  - Location: FR-070 (L244).
  - Change: keep the three commands; add "The manual post-deploy checklist is a release step, not a CI gate."

---

### M1 — No Risks & Mitigations section or threat model

- **Affected Scope:** L120–152, L274–289.
- **Discrepancy Description:** The standard requires failure modes and mitigations; the document has edge cases and assumptions but no risk register.
- **Rationale:** Security tradeoffs (`https:`, loopback, third-party GIS, SW compromise) have no owner or residual-risk statement.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Add a compact table; no code impact.
- **Proposed Edit:**
  - Location: New `## Risks & Mitigations` after Alternatives.
  - Change: table with 8 rows: service-worker compromise and blast radius; deploy skew of hashed chunks; update reload credential loss; per-learner OAuth origin; storage eviction; header regression; GIS availability and third-party load; loopback SSRF and `connect-src https:` exfiltration. Columns: Risk, Trigger, Impact, Mitigation, Residual risk.

---

### M2 — The GIS baseline is false and the offline error path is misstated

- **Affected Scope:** L28, L46, L131, L171, L193, L239, L281, L371–377 (US1 AC6, US2 AC3, edge, FR-012/028/065, assumption, document head).
- **Discrepancy Description:** `index.html` has no GIS script and no module injects one. Feature 003 R1 decided the shell ships the tag, but it was never implemented. Offline sign-in returns `GIS_NOT_LOADED`, not `NETWORK_ERROR`.
- **Rationale:** "Still loads" describes a non-existent state, FR-065 would fail on day one, and the error catalogues are conflated.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** The user requires the non-blocking GIS loader, so add it explicitly. Record the Feature 003 decision instead of claiming the tag exists. Separate GIS absence from fetch failure.
- **Proposed Edit:**
  - Location: US1 AC6 (L28).
  - Change: "**Given** the built `index.html`, **When** the document head is parsed, **Then** exactly one script tag points to `https://accounts.google.com/gsi/client`, it carries `async` and `defer`, it is not bundled, inlined, or replaced by a blocking loader."
  - Location: FR-012 (L171).
  - Change: "`index.html` MUST include exactly one non-blocking GIS loader… The tag is absent in the current revision; this feature adds it. It MUST NOT be bundled, inlined, or replaced by a blocking loader."
  - Location: Assumption L281.
  - Change: "Feature 003 R1 decided the application shell ships the GIS tag, but the tag was never added. This feature adds it. The tag causes a third-party request on first load; see Risks."
  - Location: US2 AC3 (L46), edge L131, FR-028 (L193).
  - Change: "Offline Drive and model calls surface the existing typed errors: `GIS_NOT_LOADED` when the GIS global is unavailable, `NETWORK_ERROR` when a request fails. The service worker never synthesizes success or a stale response."
  - Location: FR-065 (L239).
  - Change: "assert the added tag" rather than a preserved tag.
  - Location: Assumption L282.
  - Change: delete the inline-style claim (also B4).

---

### M3 — Update and storage guarantees are overstated

- **Affected Scope:** L51, L82, L89–90, L222–223, L264, L267.
- **Discrepancy Description:** `localStorage` is rewritten on startup (`useStartupLanguage.ts:55`, settings persist; `memoryCache.ts:72` writes `savedAt`), so "byte-identical" is false even without an update. Browsers can evict script-writable storage.
- **Rationale:** The guarantee is not a property of the service worker and cannot be observed as written.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Restate the SW-boundary property and label Drive the source of truth. Remove the byte-equality claim.
- **Proposed Edit:**
  - Covered by B3 edits; additionally:
  - Location: Assumption L286.
  - Change: "`localStorage` is origin-scoped and may be evicted by the browser. The service worker performs no writes to it. Drive is the durable source of truth; `localStorage` is a local working copy."
  - Location: SC-005.
  - Change: "0 persisted `localStorage` values are altered by the service worker" rather than "because of the update" byte equality.

---

### M4 — Cache-header and service-worker paths are wrong

- **Affected Scope:** L65, L73, L211–213, L434–446 (FR-043/044/045, header contract).
- **Discrepancy Description:** `no-cache` is on `/index.html`, but browsers request `/`; rewritten HTML and unhashed `/registerSW.js` have no rule; `/sw.js` is not pinned; `Content-Type` is text-checked only.
- **Rationale:** The deployed entry point and registration script escape revalidation.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Add the missing paths, pin the filename, drop the unverifiable `Content-Type` FR, and state that HTTP caching is rollout hygiene, not the installed-client update mechanism.
- **Proposed Edit:**
  - Location: FR-043 (L211).
  - Change: "`Cache-Control: no-cache` for `/`, `/index.html`, `/sw.js`, `/registerSW.js`, and `/manifest.webmanifest`; immutable caching for hashed `/assets/*`; a short revalidating cache for `/icons/*` and `/favicon.svg`."
  - Location: Header block (L434–446).
  - Change: add `/` and `/registerSW.js` no-cache; add `/icons/*` and `/favicon.svg` `Cache-Control: public, max-age=86400`; remove the `/manifest.webmanifest` `Content-Type` line.
  - Location: FR-044 (L212).
  - Change: delete; add a manual checklist item "the deployed manifest is parsed as JSON/manifest".
  - Location: Config (L382–404).
  - Change: add `filename: 'sw.js'` and note it is the path `_headers` targets.
  - Location: US3 AC9 (L73).
  - Change: "revalidated on every use (`no-cache`), while hashed `/assets/*` are immutable. For installed clients the document comes from the precache, not the HTTP cache."

---

### M5 — Vite/plugin/Node/pnpm versions are unowned

- **Affected Scope:** L183, L244, L413; `package.json:39`; constitution L157.
- **Discrepancy Description:** Repo runs Vite 8 while the constitution pins Vite 6; `vite-plugin-pwa` is not installed; no `packageManager`/`engines`.
- **Rationale:** `pnpm build` is in the DoD, so an incompatible plugin blocks GREEN.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** The spec can declare prerequisites without pinning the implementation; the plan's Constitution Check owns the exact version.
- **Proposed Edit:**
  - Location: Assumptions.
  - Change: add "`vite-plugin-pwa` and its Workbox range are pinned in the plan to a version compatible with the repository's Vite major. The existing Vite 6/8 drift is resolved or explicitly tracked in the plan's Constitution Check. `package.json` gains `packageManager` and an `engines.node` range before deployment."

---

### M6 — OAuth origin prerequisite is missing and mis-framed

- **Affected Scope:** L57, L61, L266, L289, L300.
- **Discrepancy Description:** `googleClientId` is learner-supplied (`specs/004-bilingual-ui/spec.md:211, 678`; settings store). Each learner must authorize the deployment origin on their own OAuth client. Every preview origin is distinct. This is not a maintainer-owned client.
- **Rationale:** A public deployment does not make Drive work for users until each learner's client allows the origin.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** State the per-learner prerequisite and keep OAuth client provisioning out of the repository.
- **Proposed Edit:**
  - Location: US3 intro (L57).
  - Change: "Google authorization and Drive calls are allowed for a learner whose own OAuth client lists the deployment origin."
  - Location: Assumptions.
  - Change: add "Each learner supplies `googleClientId` and MUST add the deployment origin (and any preview origin) to that client's authorized JavaScript origins. The repository does not provision OAuth clients."
  - Location: Out of Scope.
  - Change: add "Per-learner Google OAuth client provisioning and origin registration."
  - Location: Verification Plan.
  - Change: checklist step "confirm the learner's OAuth client allows the deployment origin; `origin_mismatch` is an OAuth configuration error, not a CSP violation."

---

### M7 — Icon production and verification are undefined

- **Affected Scope:** L164–168, L176–178, L279, L318–358 (FR-005–009, 014–016, assumptions, manifest).
- **Discrepancy Description:** `public/icons/` does not exist; `public/icons.svg` is a legacy sprite; no raster method is stated; "faithful derivative" is undefined; FR-008's safe zone is deferred to an unnamed review; Apple touch icon opacity is not required.
- **Rationale:** An implementer cannot start without a source and method, and the strongest icon requirement has no owner.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Name the source, the one-time rasterization, the committed outputs, and the manual review owner. Do not add runtime image tooling.
- **Proposed Edit:**
  - Location: FR-014 (L176).
  - Change: "reuse the path geometry and colours of `public/favicon.svg`".
  - Location: FR-015 (L177).
  - Change: "produce the PNGs once during implementation from `public/favicon.svg` with an external rasterizer; commit the PNGs; no runtime or build-time image dependency."
  - Location: FR-009 (L168).
  - Change: add "with an opaque background".
  - Location: Assumptions.
  - Change: add "`public/icons.svg` is an unrelated legacy sprite; the `public/icons/` directory is new and does not overwrite it. FR-008 safe-zone compliance is reviewed by the maintainer during the manual icon review."
  - Location: Verification Plan.
  - Change: add "manual icon review: maskable safe zone and Apple icon opacity."

---

### M8a — Constitution compliance and prior-spec amendments are not declared

- **Affected Scope:** L274–289 (Assumptions).
- **Discrepancy Description:** Prior specs end Assumptions with a constitution line; 006 omits it and silently reverses Feature 004/005's "offline service workers out of scope" and adds Feature 003's GIS tag.
- **Rationale:** Compliance review has no declared basis.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** One paragraph closes the governance gap.
- **Proposed Edit:**
  - Location: End of Assumptions.
  - Change: add "This specification complies with `.specify/memory/constitution.md` Principles I–V. It reverses the offline-service-worker exclusion in Features 004 and 005 and implements the GIS document tag decided in Feature 003 R1. No memory, prompt, Drive, or model contract is redefined."

### M8b — `plan.md` and `tasks.md` do not exist

- **Affected Scope:** `specs/006-pwa-shell-deployment/`.
- **Discrepancy Description:** Constitution Principle III requires all three artifacts before coding; only `spec.md`, `checklists/`, and `review/` exist.
- **Rationale:** Gate 1 is incomplete; tests must not start.
- **AI Suggestion:** ESCALATE
- **Justification:** The missing artifacts are outside this document's text. They are the next workflow step (`/speckit.plan` and `/speckit.tasks`), not a spec edit.
- **Proposed Edit:** None. Record as an open process item.

---

### M9 — No deploy smoke or rollback runbook

- **Affected Scope:** L146–150, L226, L248, L304.
- **Discrepancy Description:** Static files are called normative because they cannot be fixed at runtime, but no post-deploy checks or rollback steps exist.
- **Rationale:** A bad service worker survives a host rollback.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Add a short checklist; no kill-switch worker, because shipping a corrected build is the recovery path FR-055 already assumes.
- **Proposed Edit:**
  - Location: Verification Plan.
  - Change: add deployment checklist: `pnpm build`; deploy `dist`; check `/`, `/manifest.webmanifest`, `/sw.js`, `/assets/*`, an unknown path, and an existing asset; dump headers; install and launch offline; two-tab update; Cache Storage audit. Rollback: redeploy the previous commit; installed clients update on a later launch; do not delete `/sw.js` from a deployment.

---

### M10 — Contract duplication and drift

- **Affected Scope:** L188–189, L199–202, L246–248, L291–300, L302–464.
- **Discrepancy Description:** Redirect, CSP, cache, and manifest rules live in acceptance, edges, FRs, contracts, and the packaging table. `Permissions-Policy` is in the block but not the FRs; manifest prohibitions differ between the contract and Out of Scope.
- **Rationale:** Four or five sources of truth invite drift.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Do not delete the user-requested exact contracts. Make the normative block the single source and fix the known drift; trim only restatements that add no coverage.
- **Proposed Edit:**
  - Location: FR-037–042 and header block.
  - Change: align directive list (B4).
  - Location: Out of Scope (L298) and manifest contract (L359).
  - Change: align prohibited manifest members; include `file_handlers` and `protocol_handlers` in both, or remove them from both.
  - Location: Edge cases.
  - Change: remove exact duplicates of US/FR rules (L124–125, L128–129, L139–145, L146–150); keep unique boundary cases.
  - Location: Packaging table.
  - Change: reference FR-059–068 rather than restating every assertion.

---

### M11 — Terminology and actors are unstable

- **Affected Scope:** L1, L17, L36–57, L84, L100, L124, L165, L184, L201, L208, L254–257, L276, L283.
- **Discrepancy Description:** "App shell", "SPA shell", "installed shell", and "shell" are interchangeable; cache layers are conflated; "endpoint" means base URL, origin, path prefix, and loopback service; "consumer", "maintainer", and "cold client" are undefined; "sign in" is an OAuth authorization.
- **Rationale:** Acceptance criteria use different terms, so implementers can satisfy different objects.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Define terms once and standardize the high-impact ones.
- **Proposed Edit:**
  - Location: New `### Terminology` after Functional Requirements heading.
  - Change: define "app shell" (the precached `index.html`, emitted JS/CSS, manifest, and icons rendered by React), "precache" (the versioned Workbox cache), "runtime cache" (empty), "Cache Storage" (the browser API), "endpoint" (the configured OpenAI-compatible base URL), "origin" (scheme + host + port, the CSP unit), "learner", and "maintainer". Replace "sign in with Google" with "authorize Google Drive access."

---

### M12 — Acceptance scenarios use non-executable terms and compound steps

- **Affected Scope:** L19, L23–24, L61, L65–67, L109.
- **Discrepancy Description:** "Browser's installability audit" has no standard instrument; "every icon" includes an SVG with no raster dimensions; "cold client" is undefined; "correct content type" is unenumerated; US1 AC1 conjoins seven assertions; US3 AC3 fuses two cases.
- **Rationale:** These criteria cannot be executed consistently.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Scope the checks and split the compound scenarios. The user's required Given/When/Then format remains.
- **Proposed Edit:**
  - Location: US1 Independent Test (L19).
  - Change: "run the current Chrome/Edge install eligibility check and the iOS Add to Home Screen flow".
  - Location: US1 AC1 (L23).
  - Change: split into (a) required identity/layout fields and (b) icon set.
  - Location: US1 AC2 (L24).
  - Change: "every PNG icon"; add a separate SVG assertion (valid XML, `sizes: "any"`, `type: image/svg+xml`).
  - Location: US3 Independent Test (L61).
  - Change: define "cold browser profile: a fresh profile with no service worker and an empty HTTP cache".
  - Location: US3 AC1 (L65).
  - Change: enumerate expected media types (`text/html`, `application/manifest+json`, `text/javascript`, `image/png`, hashed JS/CSS as served).
  - Location: US3 AC3 (L67).
  - Change: split existing-asset and missing-asset cases; delete the missing-asset case per B2.
  - Location: US5 AC2/FR-061/table (L109, L235, L457).
  - Change: one MIME rule: manifest `type` equals the media type detected from the file signature; extension is a secondary check.

---

### M13 — Normative sentences with no observable failure mode

- **Affected Scope:** L28, L91, L125, L134, L141, L150, L167, L191, L224, L228, L377.
- **Discrepancy Description:** "MUST NOT claim", "ordinary online website", "owned by the app's precache", "in a way that delays it", "reported as installable", and "the release is blocked" identify no artifact or owner.
- **Rationale:** They cannot be audited.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Replace each with a named artifact or move it to the manual checklist; keep the requirements measurable.
- **Proposed Edit:**
  - L91/L141/L228: "No user-facing string, update prompt, install hint, or documentation may state that unsaved in-memory input is preserved."
  - L125: "No user-facing string may indicate offline availability before the first successful precache."
  - L134: "the packaging suite fails".
  - L150: "the packaging suite fails".
  - FR-008: prefix "Manual icon review MUST confirm…".
  - FR-026: "until the first install completes, requests are served from the network and no response is served from Cache Storage."
  - FR-053: "cleanup is limited to caches whose names start with `workbox-precache-`".
  - L377: delete "in a way that delays it"; require the three tags before the GIS script.

---

### M14 — Structural hierarchy and section symmetry

- **Affected Scope:** L231–257, L291–302, L450–464.
- **Discrepancy Description:** Normative contracts are an H2 after Assumptions/Out of Scope; packaging is governed twice; Group F mixes tests, i18n, and gates; Key Entities lacks a fallback-rule entity; the title overstates provisioning.
- **Rationale:** The family template puts contracts under Requirements and keeps one source per concern.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Reorder sections and add the missing entity; do not change the user's feature title unless asked.
- **Proposed Edit:**
  - Move `## Normative Technical Contracts` under `## Requirements` as `### Normative Technical Contracts`, before Key Entities.
  - Add `### Verification Plan` under Requirements.
  - Place `## Alternatives Considered`, `## Risks & Mitigations`, `## Out of Scope`, `## Success Criteria`, `## Assumptions` in that order after Requirements (matching 005).
  - Rename "SPA route" to "SPA fallback rule"; add its status (200), target (`/index.html`), and exclusion semantics.
  - Split Group F into `F. Packaging validation` and `G. Internationalization and pipeline`.
  - Leave the title unchanged to match the user's feature name.

---

### M15 — FR-069 contradicts itself on new user-facing copy

- **Affected Scope:** L243.
- **Discrepancy Description:** It forbids new copy, then describes localization if offline/update/install copy is added.
- **Rationale:** The implementer cannot tell whether such copy is allowed.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Choose the no-new-copy rule; Feature 004 already has `drive.status.offline`.
- **Proposed Edit:**
  - Location: FR-069.
  - Change: "The feature MUST NOT add user-facing copy. Offline status reuses the existing `drive.status.offline` key. No update prompt, install hint, or new banner is introduced."

---

### M16 — Test path needs a concrete compile/test mechanism

- **Affected Scope:** L195, L233, L240–242, L412.
- **Discrepancy Description:** `src/config/pwaManifest.test.ts` is user-mandated, but `src/config/` has no tests, `tsconfig.app` lacks Node globals, and importing `vite.config.ts` would pull plugins into the app program. The spec offers "importable or otherwise statically inspectable" without choosing.
- **Rationale:** A test that cannot compile fails the gate.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Keep the mandated path. Use a pure `src/config/pwaOptions.ts` consumed by both `vite.config.ts` and the test, and read files with `?raw`/`node:fs`; do not import `vite.config.ts`. This is cleaner than text-parsing the Vite config and avoids tsconfig surgery.
- **Proposed Edit:**
  - Location: FR-030 (L195) and contract note (L412).
  - Change: "PWA options MUST be exported from a dependency-free `src/config/pwaOptions.ts` consumed by `vite.config.ts` and the packaging test. The test MUST NOT import `vite.config.ts`."
  - Location: FR-059 (L233).
  - Change: "The suite lives at `src/config/pwaManifest.test.ts`, imports `pwaOptions`, and reads text with `?raw` and PNG bytes with `node:fs` using `import.meta.url`. No tsconfig change and no shared test setup change are required."
  - Location: FR-068 (L242).
  - Change: "MUST not depend on the runner's time zone" (also B7).

---

### N1 — Copy polish

- **Affected Scope:** L17, L36, L38, L59, L80, L82, L102, L130, L137, L152, L283.
- **Discrepancy Description:** Decorative idioms in rationale sections.
- **Rationale:** They add tone, not testable information.
- **AI Suggestion:** DECLINE
- **Justification:** Cosmetic; the user asked for resolution of substantive findings. A few phrases will be neutralized incidentally during the rewrite, but no dedicated copy pass.

---

### N2 — Notation and casing

- **Affected Scope:** L149, L186, L194, L213, L287.
- **Discrepancy Description:** `index.html` vs `/index.html`, `dist` paths vs served URLs, lowercase normative "must".
- **Rationale:** Exact-path tests can fail on notation.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Normalize root-absolute paths in requirements and uppercase normative keywords.
- **Proposed Edit:**
  - Location: FR-045 and L149/L186/L194/L287.
  - Change: use `/index.html` for served paths, `dist/index.html` for file paths, and uppercase MUST/MAY.

---

### N3 — Redundant rules

- **Affected Scope:** L112, L188, L200, L391–397, L448, L462.
- **Discrepancy Description:** `/^\/oauth/` already matches `/^\/oauth2\//`; "no conflicting earlier catch-all" is impossible with the single-rule file; CSP prohibitions are restated.
- **Rationale:** Redundancy creates ambiguous test expectations.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Remove the redundant pattern and restatement; keep `/api/`, `/v1/`, `/oauth`, `/drive/`.
- **Proposed Edit:**
  - Location: FR-023, config denylist, FR-066, packaging table.
  - Change: remove `/^\/oauth2\//`; state the four patterns once.
  - Location: FR-032.
  - Change: remove "no conflicting earlier catch-all".
  - Location: L448.
  - Change: "The script-src MUST NOT contain `'unsafe-eval'`, `'unsafe-inline'`, `data:`, `blob:`, or a wildcard source."

---

### N4 — Undefined micro-terms

- **Affected Scope:** L50, L93, L109, L122, L132, L150, L264.
- **Discrepancy Description:** IHDR, "interactive", "routine background check", "destructive update", "environment secret file".
- **Rationale:** Fresh readers cannot act on them.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** One-line definitions are cheap.
- **Proposed Edit:**
  - IHDR: "the PNG header chunk at byte offset 16 containing width and height".
  - "interactive": "the shell is painted and the first input handler is attached".
  - "routine background check": "the browser's periodic service-worker update check".
  - "destructive update": "an update that deletes or rewrites persisted learner state".
  - "environment secret file": "`.env*`, `*.pem`, `client_secret*`, or a file containing `sk-` keys".

---

### N5 — Small correctness items

- **Affected Scope:** L215, L357, L437–446, L284.
- **Discrepancy Description:** Apple icon opacity, missing cache rules for `/registerSW.js` and icons, unscannable secret rule, COOP external dependency, XFO redundancy, no browser matrix.
- **Rationale:** These are concrete gaps with cheap fixes.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Fold into M4/M7/Verification Plan rather than separate requirements.
- **Proposed Edit:**
  - Apple icon opaque (M7).
  - Cache rules for `/registerSW.js`, `/icons/*`, `/favicon.svg` (M4).
  - FR-047: enumerate `.env*`, `*.pem`, `client_secret*`, `sk-`.
  - Assumption: "COOP permits the opener relationship; Google must also permit it. If Google changes its policy, the OAuth flow may be severed; no fallback is specified."
  - Keep `X-Frame-Options` with "retained for legacy clients".
  - Verification Plan: supported matrix Chrome/Edge latest, Android Chrome latest, iOS Safari latest.

---

### N6 — CSP test is substring-based

- **Affected Scope:** L208, L432, L460.
- **Discrepancy Description:** Substring assertions cannot detect a dropped or invalid source.
- **Rationale:** The test would pass while the policy is wrong.
- **AI Suggestion:** PROPOSE FIX (folded into B4)
- **Justification:** Parse the CSP into a directive map in the test with plain string splitting; no new dependency.
- **Proposed Edit:**
  - Location: FR-064 and packaging table.
  - Change: "split the policy on `;`, split each directive on whitespace, and assert the exact map."
  - Location: FR-040.
  - Change: remove `http://[::1]:*`; keep `http://localhost:*` and `http://127.0.0.1:*`.

---

### N7 — Title overstates scope

- **Affected Scope:** L1.
- **Discrepancy Description:** "Production Deployment" while provisioning is out of scope.
- **Rationale:** The deliverable is packaging and a hosting contract.
- **AI Suggestion:** DECLINE
- **Justification:** The user named the feature "PWA App Shell & Cloudflare Pages Production Deployment". Keep the title and clarify the scope in the body.

---

### N8 — CSP rejection error mapping is undefined

- **Affected Scope:** L132.
- **Discrepancy Description:** A CSP-blocked request is said to surface "the existing typed network error", but no such mapping exists.
- **Rationale:** The claim is unverified.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** State only the observable outcome.
- **Proposed Edit:**
  - Location: L132.
  - Change: "**CSP too strict for the learner's endpoint**: the request is rejected, the app remains navigable, and the learner sees the existing endpoint failure message for the operation. The policy is not loosened at runtime."

---

### A1 — Two fallback layers are not distinguished

- **Affected Scope:** L57, L61, L66, L201, L265; FR-043/049.
- **Discrepancy Description:** The host rewrite covers cold clients; the service worker fallback covers installed clients. The spec conflates them and implies HTTP cache headers drive updates.
- **Rationale:** Reviewers and implementers can attribute update behavior to the wrong layer.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** One paragraph removes the ambiguity.
- **Proposed Edit:**
  - Location: US3 intro or Verification Plan.
  - Change: "The host rewrite serves cold/uncontrolled clients. Installed clients are served by the service worker's `/index.html` navigation fallback. `_headers` cache rules are rollout hygiene; they do not update installed clients, whose version is controlled by the service worker."

### A2 — Speculative configuration

- **Affected Scope:** L187–189, L387, L391–397, L462.
- **Discrepancy Description:** The denylist is inert with empty runtime caching; `includeAssets` is redundant with the glob.
- **Rationale:** Speculative config becomes a change-detector.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Keep the user-requested `navigateFallbackDenylist` for defense-in-depth, drop the redundant pattern and `includeAssets`.
- **Proposed Edit:**
  - Remove `includeAssets`.
  - Remove `/oauth2/` (subsumed by `/oauth/`).
  - Keep the denylist and its test as the user requested.

### A3 — Reviewer claim that `autoUpdate`, `generateSW`, and the test path are not user-mandated

- **Affected Scope:** Intermediate report §3.1 and recommendation 7.
- **Discrepancy Description:** The Stage 8 reviewer says these are not in the brief. The brief at L9 explicitly requires `generateSW`, `registerType: 'autoUpdate'`, and `src/config/pwaManifest.test.ts`.
- **Rationale:** Acting on the reviewer's claim would violate the user's request.
- **AI Suggestion:** CONTEST
- **Justification:** The evidence is the user input at L9, which the reviewer read but misquoted. Keep all three constraints; use the simpler `?raw`/`node:fs` mechanism instead of relocating the test or switching to `prompt`.
- **Proposed Edit:** None.

---

## Summary

- **PROPOSE FIX:** B1, B2, B3, B4, B5, B6, B7, M1, M2, M3, M4, M5, M6, M7, M8a, M9, M10, M11, M12, M13, M14, M15, M16, N2, N3, N4, N5, N6, N8, A1, A2.
- **CONTEST:** A3 (and the overbuilt parts of B2/B4/B5 noted in their justifications).
- **ESCALATE:** M8b (missing `plan.md`/`tasks.md`).
- **DECLINE:** N1 (copy polish), N7 (title change).
- **Net effect if all accepted:** the spec keeps the user-mandated `generateSW`, `autoUpdate`, Cloudflare Pages, GIS tag, and test path; removes the impossible deep-link and 404 claims; corrects credential-loss and `localStorage` claims; makes the CSP traceable and non-inline; aligns the precache glob; adds Alternatives, Risks, Verification Plan, and the constitution/amendment declaration; and splits automated checks from the manual post-deploy checklist.
