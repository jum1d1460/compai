# Stage 7 — Design Critic Report

**Target**: `specs/006-pwa-shell-deployment/spec.md`
**Range**: lines 1–464 (feature range)
**Reviewer**: `egm-design`
**Standard**: `specs/001-second-brain/review/standards/feature-spec-standard.md`
**Date**: 2026-12-11

Scope note: read-only review. Every claim about host behaviour below is derived from the spec's own contracts and the documented Cloudflare Pages model; no build or deploy was possible, so where the spec depends on an *unstated* host matching rule that is treated as a defect in its own right.

---

## Blocker 1 — `autoUpdate`'s silent reload provably destroys the session state the spec says updates must preserve

**Affected scope:** FR-018 (183–184), FR-049/FR-050 (220–221), FR-054 (225), FR-057 (228), US4 scenarios 1–2 (88–89), config at 382–404.

**Finding:** The spec mandates `registerType: 'autoUpdate'` plus `skipWaiting`/`clientsClaim`, i.e. a reload with no user decision, and simultaneously mandates (FR-054) that an update "MUST NOT force a sign-out, re-run OAuth, duplicate a memory record", and states (US4 #2) that the app "rehydrates the same … endpoint configuration". The baseline makes both claims false:

- The Drive token lives only in memory: `src/store/useMemoryStore.ts:659` (`set({ driveSession: { accessToken: session.accessToken } })`), and `useMemoryStore` has no `persist` middleware. A page reload therefore *is* a sign-out and the next Drive action re-runs the OAuth popup → FR-054 violated by the update mechanism the spec mandates.
- The API key is deliberately excluded from persistence: `src/store/useSettingsStore.ts:28` (`llmConfig: Omit<LLMClientConfig, 'apiKey'>`) and `partialize` at 132–139. Every automatic update reload wipes the learner's model key, so the next lesson fails with `AUTH_ERROR` and the learner must paste it again — a direct contradiction of "rehydrates the same endpoint configuration".

This is not a wording problem; it is a physical property of `autoUpdate` + memory-only secrets. The spec also never says *what* performs the reload (plugin-injected `registerSW` snippet vs. an app-level `controllerchange` listener), so an implementer cannot even place a guard.

**Recommendation:** Either move to `registerType: 'prompt'` with a learner-triggered reload (and add that as the alternative the spec must justify choosing against), or exempt credentials from the reload contract explicitly (state "an update reload clears the in-memory Drive session and API key; the learner must reconnect"), and add a rule that the reload is deferred while a lesson or Drive write is in flight. Add a manual acceptance step for "update while connected" — no file-reading test can cover it.

---

## Blocker 2 — The single `_redirects` catch-all makes the 404 guarantee unsatisfiable *and* converts deploy skew from a 404 into a white screen

**Affected scope:** FR-031–FR-034 (199–202), normative `_redirects` (415–421, "this single rule and no 301/302 fallback"), US3 #3 (67), edge cases 146–147, and the interaction with FR-058 / US4 #5 / edge 139.

**Finding:** Cloudflare Pages applies `_redirects` only when no static asset matches, so `/assets/index-oldhash.js` falls through to `/* /index.html 200`. The spec then (a) requires that a missing `/assets/*` file return 404, (b) forbids any additional rule that could produce it, and (c) makes its packaging test assert the exact single line, so the test *locks in* the behaviour that contradicts FR-034/SC-003. The spec never states the host matching model it is relying on, so even a benign host special-case would be an unstated dependency.

The second-order consequence is worse and is not discussed anywhere: with `skipWaiting: true` and hashed chunks, an open tab can request a chunk from the previous deployment. Because of the catch-all, that request now returns `index.html` with `text/html` and status 200 instead of a 404 → "Failed to load module script: expected a JavaScript module script but the server responded with a MIME type of text/html". That is a white screen, not a "recovery path", so FR-058 and edge case 139 are unenforceable as written.

Third-order: if `/sw.js` is ever missing (rename, misconfigured build, bad deploy), the same catch-all serves HTML 200 for the service-worker script. The browser rejects the update, and *every installed client is permanently stranded* with no remote fix short of "clear site data". The spec's edge case at 148 acknowledges the caching half of this and offers no recovery procedure.

**Recommendation:** Define the rule set, not a single line: a more specific `/assets/*` → `404` (or a `404.html`), a guard that `/sw.js` and `/manifest.webmanifest` are always emitted and never shadowed, and the catch-all last. Add rule ordering as a test assertion. Add an explicit rollback/kill-switch runbook (documented `sw.js` that unregisters, plus "never delete `sw.js` from any deployment") and a post-deploy smoke check that asserts a missing `/assets/*` file 404s in production.

---

## Blocker 3 — Deep-link acceptance criteria are built on a router the product does not have

**Affected scope:** US2 #6 (49), US3 #2 (66), edge 127, FR-033 (201), Key Entity "SPA route" (257), SC-003 (265).

**Finding:** The spec requires that a cold request for `/wiki` or `/studio/anything` return the shell **and** that "the route renders". The baseline has no URL→view mechanism at all: `src/components/layout/AppShell.tsx:56` is `useState<ViewId>('studio')`, `src/App.tsx` renders `AppShell` directly, there is no `react-router` in `package.json`, and no `location.pathname` / `pushState` usage anywhere in `src/` (grep: zero matches). A deep link will render Written Studio under any path, every time. FR-073 ("preserve Features 001–005 behaviour") simultaneously forbids the scope change that would make it true.

**Recommendation:** Split the two guarantees. Keep "the host returns the shell with 200 for unmatched paths" (provable) and delete "the route renders" / `/wiki` / `/studio/anything` from acceptance and success criteria. If view-per-URL is wanted, it is a separate feature with its own spec, not a deployment acceptance criterion.

---

## Blocker 4 — The CSP is the security claim of the whole feature, yet it is untestable in the pipeline, unobservable in production, and materially weaker than described

**Affected scope:** FR-037–FR-042 (205–210), Assumptions 282–283, `_headers` line 432, 448, SC-004 (266), FR-068 (242), FR-072 (246).

**Finding:** Four independent problems:

1. **No instrument.** The only place the CSP exists is the deployed host. FR-068 forbids the test suite from using a browser or network; SC-004 requires "0 CSP violations" on the deployed origin; FR-072 forbids any telemetry endpoint, so `report-to`/`report-uri` and a real violation channel are both off the table. There is therefore no mechanism, automated or manual-and-reproducible, for "0 CSP violations" to be true or false. It is an unfalsifiable success criterion.
2. **`style-src 'unsafe-inline'` is justified by an assumption, not evidence.** Line 282 claims GIS "needs inline styles for its rendered button"; GIS renders its button inside a frame from `accounts.google.com`, so the parent document's `style-src` does not apply to it. The spec bakes in a weakening for a requirement it never demonstrates.
3. **The policy has no exfiltration boundary.** `style-src 'unsafe-inline'` + `img-src 'self' data: https:` + `connect-src … https:` means: any injection that reaches the DOM can read the Second Brain from `localStorage`/memory and exfiltrate it via an inline CSS attribute selector + an arbitrary HTTPS image/fetch. `connect-src https:` is defensible for a BYO-endpoint product, but the spec sells it as a "restrictive security policy" (line 57) and then, in the same file, allows `img-src https:` where `https://*.googleusercontent.com` would do.
4. **`connect-src http://localhost:* http://127.0.0.1:* http://[::1]:*`** grants any injected script SSRF into local services (Ollama, LM Studio, dev servers, admin panels) from a public HTTPS origin. That is a documented deliberate tradeoff for local providers, but it is not enumerated as a *security* risk anywhere in the document, and the loopback wildcard goes far beyond "the learner's model endpoint" — a port-scoped allowlist is possible if the supported providers are enumerated.

**Recommendation:** (a) Add a deterministic, local header test: `wrangler pages dev dist` emulates `_headers`/`_redirects` with no account or network, so the policy and redirects can be exercised in the gate instead of grepped. (b) Parse the CSP with a real parser in the test, not a substring check (this also catches invalid sources such as `http://[::1]:*`, which browsers silently drop). (c) Narrow `img-src` to the Google avatar hosts and drop `style-src 'unsafe-inline'` unless a concrete need is cited. (d) Replace SC-004 with a devtools checklist plus a local `securitypolicyviolation` listener (console/localStorage, no network). (e) Add an explicit risk entry for loopback SSRF.

---

## Blocker 5 — "Precache contains the whole shell" is not enforceable with the configuration the spec declares

**Affected scope:** FR-019 (184), FR-020 (185), `globPatterns` at 389, US2 #1/SC-002 (44, 264).

**Finding:** Three silent escapes:

- Workbox's default `maximumFileSizeToCacheInBytes` is 2 MiB. Any emitted file larger than that is *silently skipped* with a build warning, so "the precache MUST contain … any self-hosted font or static asset emitted by the build" can be false with all tests green. There is no `maximumFileSizeToCacheInBytes` in the contract and no bundle-size budget in the spec (`src/assets/hero.png` is already in the repo and is not referenced, so its fate on optimisation is undefined).
- `globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}']` omits `woff`, `woff2`, `ttf`, `wasm`, `json`, `avif`, `webp`. FR-019 and the glob disagree in the same document.
- "Every emitted JavaScript chunk, including dynamically imported chunks" (FR-020) is a property of `dist`, not of a repository file, and FR-068's suite never builds. Nothing in the DoD can observe a dropped chunk.

**Recommendation:** Pin `maximumFileSizeToCacheInBytes`, add the font/wasm extensions, and add a post-build artifact gate (a Node script that reads the precache manifest out of `dist/sw.js` and diffs it against `dist/`) — not a static text assertion. Add a total-precache-size budget so releases cannot silently inflate the offline install.

---

## Blocker 6 — The spec fails the required standard's Alternatives Rule outright

**Affected scope:** Whole document; specifically the absence of a "Rejected Options" section between "Out of Scope" (291–301) and "Normative Technical Contracts" (302).

**Finding:** `specs/001-second-brain/review/standards/feature-spec-standard.md:13–18` makes an alternatives evaluation mandatory and states that a single-path proposal fails. This spec commits to `vite-plugin-pwa`/`generateSW`/`autoUpdate`, Cloudflare Pages, static `_headers` CSP, and a hand-authored manifest with zero comparison against: hand-written service worker, `injectManifest`, `registerType: 'prompt'`, no-PWA baseline (manifest + HTTPS only), Netlify/Vercel/GitHub Pages/S3, CSP as `<meta>` vs headers, `manifest: true` generation vs hand-authored, or lazy GIS loading. Several of those alternatives would have dissolved Blockers 1, 4 and 5. "Out of Scope" is not an alternatives evaluation — it lists things that are not being built, not things that were considered and rejected for stated reasons.

**Recommendation:** Add a short, honest table (Option / Rejected because / Residual cost) covering at minimum: prompt vs autoUpdate; generateSW vs injectManifest vs hand-written SW; Pages vs one alternative host; eager vs on-demand GIS. This is the least expensive way to make the rest of the document reviewable.

---

## Major 7 — No consolidated Risks & Mitigations section; security threat model absent

**Affected scope:** 120–152 (edge cases only), 274–289 (assumptions only).

**Finding:** The standard (lines 20–25, 35–36) requires failure modes, security implications and scalability limits *with mitigations*. The document has edge cases (behavioural assertions) and assumptions (unverified premises) but no risk register: no owner, no mitigation, no residual risk, and critically no threat model. It never asks what the CSP is defending against in a zero-backend SPA, what the attacker model is (malicious model output? compromised dependency? XSS in a BYO-endpoint response?), or what the blast radius of a compromised service worker is (a SW controls every same-origin request; the spec treats "no runtime caching" as a security boundary without stating what it protects). Also missing: a problem statement / goal list in the standard's shape (motivation is scattered across "Why this priority" paragraphs).

**Recommendation:** Add a 6–8 row risk table (SW compromise, deploy skew, token/key exposure, cache eviction, header regression, host config drift, third-party GIS availability, loopback SSRF) with mitigation and residual risk, plus one paragraph of threat model.

---

## Major 8 — Vite/plugin compatibility and the Cloudflare build environment are unowned prerequisites of the DoD

**Affected scope:** FR-018 (183), note at 413, FR-070 (244), `package.json:6–14` and `:39`, constitution `:32–37` and `:157`.

**Finding:** `package.json` declares `vite ^8.4.0` with Rolldown devtools packages, the constitution pins Vite 6 and records the drift as unresolved, and the spec adds `vite-plugin-pwa` (which drives `generateSW` through `workbox-build`) with no version, no peer-range statement, and no Vite major decision. Because FR-070 makes `pnpm build` exit 0 part of "done", an incompatible plugin major is a hard blocker discovered at GREEN time, not a review risk. Separately, Cloudflare Pages must pick a Node and pnpm version: `package.json` has no `engines` and no `packageManager` field, so the Pages build image chooses for you — a `pnpm-lock` produced by one major can fail to install under another. The spec's "MUST use pnpm" (413) is not a version contract.

**Recommendation:** Pin `vite-plugin-pwa` and its Workbox range; resolve or explicitly track the Vite major (this is the first feature that depends on it); add `"packageManager"` and `"engines": { "node": … }`; require a dry-run `pnpm build` artifact inspection (which also serves Blocker 5).

---

## Major 9 — The cache-header contract keys on the wrong paths

**Affected scope:** FR-043 (211), `_headers` 434–446, US3 #9 (73), assumption 285.

**Finding:** `Cache-Control: no-cache` is attached to `/index.html`, `/sw.js`, `/manifest.webmanifest`. Pages `_headers` matching is by request path. The installed app's `start_url` is `/`, which matches only `/*` and receives no cache directive; rewritten deep links likewise match only `/*`. Pages also normalises directory-index requests (`/index.html` → `/`), so the `/index.html` rule can be dead in production. The spec asserts a revalidation contract that the file it ships does not implement for the two URLs that matter, and the packaging test only proves the text exists.

**Recommendation:** Add an explicit `/` rule, decide the policy for rewritten HTML (e.g. `/*` with `Cache-Control: no-cache` and a narrower `/assets/*` override), state the assumed matching model as an assumption, and verify it in `wrangler pages dev` rather than by grep.

---

## Major 10 — FR-044 (`Content-Type` for the manifest) is a requirement the host may ignore and the test cannot verify

**Affected scope:** FR-044 (212), `_headers` 440–442.

**Finding:** Content type is normally derived from the file extension by Pages' asset server; a `Content-Type` line in `_headers` is at best redundant and at worst ignored. Either way, the test (FR-064) asserts the text in the repository, not the header on the wire, so the requirement can be "met" while the deployed response is wrong, or "unmet" while it is right. Same structural issue applies to every header in this file: the suite certifies prose, not behaviour.

**Recommendation:** Delete FR-044 or move it to a post-deploy/local-emulation assertion. In general, split the suite into (a) repository invariants and (b) a `wrangler pages dev`-backed behavioural check, and stop letting (a) stand in for (b).

---

## Major 11 — "Byte-identical localStorage across updates" is false in the baseline, and the migration ban is a governance trap

**Affected scope:** FR-051/FR-052 (222–223), US4 #2 (89), SC-005 (267), edge 140.

**Finding:** The app already rewrites settings on every boot: `src/components/hooks/useStartupLanguage.ts:55` calls `setActiveTargetLang`, and zustand `persist` (`useSettingsStore.ts:129–131`) re-serialises `compai_settings_v1` from `partialize`, whose key set/order is implementation-defined. Launching the app once changes bytes without any service worker involved. `memoryCache` writes `compai_cache_<lang>.json` on load/save. So the guarantee is (a) not a property of updates, (b) not true, and (c) untestable in a suite that cannot run a service worker. Worse, FR-051 forbids the SW from "migrat[ing]" localStorage — which, read literally, forbids the application from ever versioning its persisted schema (`SETTINGS_STORAGE_VERSION` exists precisely for that), smuggling a data-evolution freeze into a packaging feature.

**Recommendation:** Restate as the SW-boundary property it actually is: "the update process performs no writes to `localStorage`; cache cleanup is limited to Workbox-owned caches", and keep the guarantee at the semantic level ("same target language, locale, endpoint configuration rehydrate") rather than byte equality. Remove the migration prohibition or move it to whichever spec owns persistence.

---

## Major 12 — Storage eviction is an unmitigated single point of failure for the product's only local copy

**Affected scope:** US4 (78–94), edge 51, SC-002 (264), SC-005 (267).

**Finding:** The spec treats `localStorage` as durable ("the learner's only local copy", 82) and only models *cache* eviction on the next online launch (51). Browsers and OSes evict both Cache Storage and script-writable storage under quota pressure, and WebKit applies time-based eviction to script-writable storage for sites without recent user interaction. The service worker cannot prevent any of this; the spec's "100% from cache" and "0 persisted keys change" claims are therefore best-effort on some platforms and guaranteed on none. The spec also gives no nudge to re-sync to Drive before a forced update reload, so a learner mid-editing on a device under storage pressure can lose work the design says it protects.

**Recommendation:** State per-platform guarantees explicitly, label `localStorage` a cache and Drive the source of truth (the repo already has `memoryBackup`/export for this), and add a requirement that a pending unsynced record triggers a sync attempt or a visible "export your memory" prompt before an update reload.

---

## Major 13 — The OAuth origin prerequisite is missing, so the headline verification step fails for a reason the spec does not model

**Affected scope:** US3 Independent Test (61), SC-004 (266), Out of Scope 300, Assumptions 289.

**Finding:** Sign-in on the new origin requires the Cloudflare hostname (and each `*.pages.dev` preview origin separately) to be registered as an authorised JavaScript origin on the Google OAuth client from Feature 003. The spec enumerates out-of-scope operational work as account/DNS/TLS/CI and never mentions it. A maintainer who satisfies every repository requirement deploys and gets `origin_mismatch` — not a CSP violation, not an app error with a translated message — i.e. an unmodelled failure mode that blocks every Drive acceptance criterion.

**Recommendation:** Add it to prerequisites and to the post-deploy checklist, and note that preview deployments are separate origins with their own install identities and their own OAuth registration problem.

---

## Major 14 — The mandated packaging test cannot live where the spec puts it without a stated mechanism

**Affected scope:** FR-059 (233), FR-030 (195), FR-066/FR-068 (240–242), `tsconfig.app.json:7,27`, `vitest.config.ts:7`, constitution's directory boundaries.

**Finding:** `src/config/pwaManifest.test.ts` violates both the repo convention (every test is in `src/test/`) and the constitution's description of `src/config/` (language presets + default memory factory). Mechanically: (a) there is no `node:fs` precedent anywhere in `src/` (grep: zero matches), so file-reading is a new pattern under `tsconfig.app` with `types: ["vite/client"]` and no node globals — `process`/`Buffer` annotations will fail `pnpm tsc --noEmit`; (b) if the test imports `vite.config.ts` to satisfy FR-030, it drags the Vite config and its plugin instantiations into the `tsconfig.app` project (imports outside `include` are still pulled into the program), risking `tsc -b` breakage and a heavy, side-effecting import inside a jsdom test; (c) FR-030 offers "importable **or** otherwise statically inspectable" with no selection rule, so two implementers can satisfy the FR with incompatible designs.

**Recommendation:** Put the suite in `src/test/`; extract a typed, dependency-free `src/config/pwaOptions.ts` imported by both `vite.config.ts` and the test (also solves the "inspect without building" requirement deterministically); keep file IO behind a one-line helper; add a `tsconfig` note so the gate is provably green.

---

## Major 15 — Several success criteria are unmeasurable, and one is unmeasurable *by design*

**Affected scope:** SC-001 (263), SC-002 (264), SC-004 (266), SC-005 (267), SC-010 (272), US1 #3 (25), FR-072 (246).

**Finding:** "Install affordance within 5 seconds" depends on Chrome's engagement heuristic, which the app cannot control or observe; "within 2 seconds on a mid-range mobile device" and "within 1 second on broadband" have no device, network profile, or measurement method; "splash and status surfaces use the manifest colours" are browser-rendered. SC-005 ("100% of returning online clients reach the new version") is not measurable at all: FR-072 forbids analytics, and Cloudflare request logs do not tell you which clients run which SW version. These are presented as gate-enforceable outcomes while FR-068/FR-071 require the pipeline to be network-free and browser-free.

**Recommendation:** Split "Definition of Done" (structural, deterministic) from "manual post-deploy acceptance" (timed, browser-based, with named device/network profiles), and soften SC-005 to an observable proxy ("no second deploy needed; verified by launching two tabs after a release").

---

## Major 16 — No deploy, verification, or rollback operational contract

**Affected scope:** FR-055 (226), edge 148, FR-074 (248), Out of Scope 300.

**Finding:** The spec calls the header and redirect files "normative … because they cannot be corrected at runtime" (304) and then ships no runbook: no post-deploy smoke procedure, no rollback procedure, no kill-switch, no statement of who verifies US3's manual steps. A bad service worker is the one defect that survives a host rollback (clients keep the new worker), and a shadowed `/sw.js` is unrecoverable remotely (see Blocker 2). For a static deployment feature, this is the operational risk the document most needs and least provides.

**Recommendation:** Add a short operations section: post-deploy smoke (status/content-type for `/`, `/manifest.webmanifest`, `/sw.js`, `/assets/*`, a missing asset, a deep link; header dump; install + offline check; Cache Storage inspection), rollback steps including SW recovery, and an emergency `sw.js` that unregisters. Note that Cloudflare Pages rollback re-serves old assets, which is exactly why the catch-all's HTML-200 behaviour matters.

---

## Major 17 — Icon production has no defined path, and FR-014/FR-016 are internally contradictory about provenance

**Affected scope:** FR-005–FR-009 (164–168), FR-014–FR-016 (176–178), FR-008 (167) vs edge 136, assumptions 279.

**Finding:** There is no raster source artwork and no stated generation method: `public/` holds only `favicon.svg` and `icons.svg` — note the filename trap, `icons.svg` is a file, while the plan requires a `public/icons/` directory (`includeAssets: ['icons/*.svg', 'icons/*.png']` at 387 currently matches nothing). FR-014 requires the icons to "reuse the existing brand mark from `public/favicon.svg` or a faithful derivative", which is unfalsifiable, while FR-016 forbids third-party logos — and the inherited favicon is an unaudited asset with heavy SVG filters, `color(display-p3 …)` fills, and a sibling `src/assets/vite.svg`/`react.svg`/`hero.png` indicating the brand assets were never curated. FR-008 (opaque full-bleed, 80% safe zone) is declared at line 136 to be unverifiable by the suite, so the strongest icon requirement has no verification owner. The favicon's glyph spans nearly the full 48×46 viewBox, so "scale it into 80%" is a redraw, not a rasterise.

**Recommendation:** Name the source artwork and the exact generation command (and whether the PNGs are committed binaries), name the review owner for FR-008, audit brand/IP provenance before publishing, and resolve the `icons.svg` vs `icons/` collision.

---

## Major 18 — FR-012 silently converts an optional feature into an eager third-party request against the product's privacy posture

**Affected scope:** US1 #6 (28), FR-012 (171), assumption 281, constitution 49–67.

**Finding:** There is no GIS tag in `index.html` today (13 lines, no `accounts.google.com`), and no loader in `src/` — `src/services/googleIdentity.ts:100–103` only reads `globalThis.google`. So FR-012 does not "preserve" anything; it *adds* a document-level cross-origin script that executes on every page load, contacting Google before the learner has expressed any intent to sign in. For a product whose constitution (Principle I) treats "no third-party custody" as the whole privacy guarantee, that is an architectural decision smuggled in as test hygiene, and it is not the only option: injecting the same script on the first sign-in gesture satisfies the same CSP (`script-src 'self' https://accounts.google.com`) and keeps the default load free of third-party traffic.

**Recommendation:** Document the privacy consequence and choose deliberately between eager tag and lazy injection; if lazy, FR-012/FR-065's "document head must contain exactly one tag" must be rewritten. At minimum, correct the false "still loads" Given clause and the "MUST preserve" framing.

---

## Nit 19 — The navigation denylist is speculative and its "defense-in-depth" claim is untested

**Affected scope:** FR-023/FR-024 (188–189), config 391–397.

With `runtimeCaching: []`, no same-origin response can be cached regardless of the denylist; `/^\/oauth/` already matches `/oauth2/`; `/^\/api\//` does not match `/api`; and none of `/api/`, `/v1/`, `/oauth`, `/drive/` are routes the current app serves. The only thing the spec tests is the presence of the regex strings. Keep the ones that reflect real future need, delete the rest, and test the actual invariant (Cache Storage empty after scripted traffic) in the manual deploy check.

## Nit 20 — `/sw.js` is hardcoded across four criteria but never pinned in the config

**Affected scope:** 437, US3 #1 (65), FR-043, FR-045.

Nothing states that `/sw.js` is `vite-plugin-pwa`'s default filename or requires `filename: 'sw.js'`. A reader who sets a custom name violates the header rule and three acceptance criteria without violating any FR.

## Nit 21 — CSP source `http://[::1]:*` is unvalidated; an invalid source degrades silently

**Affected scope:** FR-040 (208), line 432.

Invalid sources in a directive are dropped by the UA, so the IPv6 loopback allowance may simply not exist while the substring test passes. Parse the policy (see Blocker 4).

## Nit 22 — COOP claim asserts Google-side behaviour the spec cannot guarantee

**Affected scope:** FR-036 (204), edge 130, assumption 284.

`same-origin-allow-popups` on CompAI's responses only permits the opener relationship; it cannot prevent `accounts.google.com` from asserting a stronger COOP on the popup and severing it. There is no fallback (redirect-based flow) specified. Note it as an external dependency with a failure mode.

## Nit 23 — Smaller correctness items

- `FR-009`/357: `apple-touch-icon` must be opaque, or iOS renders transparency black (only `maskable` is required opaque today).
- `XR/lines 444–446`: `/icons/*`, `/favicon.svg`, `/registerSW.js`, and `workbox-*.js` have no cache rule; the unhashed `registerSW.js` at the dist root is the one that should be revalidated.
- `FR-047` (215): "MUST NOT contain learner data / local connection configuration" is not scannable as written; enumerate patterns (`.env*`, `*.pem`, `client_secret`, `sk-`), otherwise the claim certifies nothing.
- `SC-007` (269): "the seeded defects in its mutation check" implies a harness no FR requires.
- `X-Frame-Options: DENY` is redundant with `frame-ancestors 'none'`; keep for legacy clients and say so.
- No `apple-mobile-web-app-capable` / status-bar meta and a single `theme-color`: fine for iOS 16+, but state the supported matrix rather than "a supported browser".

## Cost / quota / scalability

Static hosting carries no QPS exposure and no token budget; the only recurring costs are build minutes and per-client bytes. Two things the spec should quantify and does not: (1) every release forces each active client to download the full precache delta and, with `autoUpdate`, reload — add a total-precache budget and state the expected per-release payload; (2) a release cadence interacts with the deploy-skew white screen (Blocker 2), so cost is paid in support incidents, not bandwidth. FR-072 removes all client-side instrumentation, so none of this can be measured — which is itself a risk to accept explicitly rather than by omission.

---

## Verdict

The static-file contracts (manifest fields, header text, redirect line, config block) are precise enough to copy; the colours do match the baseline (`public/favicon.svg` is `#863bff`, `bg-slate-50` is `#f8fafc`) and the "no runtime cache" boundary is correctly identified as the primary defence. But the document fails the required standard on its two central tests — no alternatives evaluation, no risk/threat section — and five of its stated guarantees are physically unenforceable with the tools and host it chose: the `autoUpdate` reload versus the FR-054 sign-out prohibition, the `/assets/*` 404 versus the single catch-all, deep-link rendering versus a routerless shell, CSP "0 violations" versus a pipeline that forbids browsers and a product that forbids reporting, and precache completeness versus Workbox's silent size filter. It needs an Alternatives section, a Risk register, a real migration of behaviour assertions into a `wrangler pages dev`-backed local check, and a decision on `autoUpdate` before any test is written.
