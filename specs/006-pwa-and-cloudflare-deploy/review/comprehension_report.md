# Stage 6 — Comprehension Test Report

**Target**: `specs/006-pwa-shell-deployment/spec.md`
**Feature range**: lines 1–464 (full file)
**Detailed range**: N/A
**Reviewer**: `egm-comprehension`
**Date**: 2026-12-11

## Paraphrase

### What this proposes

This feature adds two things to CompAI without changing what the app does: the packaging that makes the existing build installable and deployable. Concretely, it asks for a hand-written `public/manifest.webmanifest` (root-scoped identity, violet/slate colours, `any` and `maskable` icons at 192 and 512 plus an SVG, and a 180×180 apple-touch-icon), the matching `<head>` metadata in `index.html`, and a service worker produced by `vite-plugin-pwa` in `generateSW`/`autoUpdate` mode that precaches only the build output, has an empty runtime cache, and falls back to `/index.html` for navigations except `/api/`, `/v1/`, `/oauth`, `/oauth2/`, `/drive/`. It then prescribes the Cloudflare Pages static contract (`public/_redirects` with one SPA rewrite, `public/_headers` with security headers, a CSP, and cache rules) and a deterministic Vitest suite at `src/config/pwaManifest.test.ts` that reads those files and fails with a named file/field when any of them drifts. Alongside that it states behavioural guarantees: the installed app must cold-start offline from precache, must never cache Drive/OAuth/model traffic, must update to a new release without clearing `localStorage`, and must fail API calls offline with the app's existing translated errors.

### How the existing system works, per this document

Per this document, CompAI is a fully client-side SPA built by `pnpm build` into a static `dist/`, whose state lives in `localStorage` (settings plus a memory record) and in one Google Drive JSON file per target language, with Drive access obtained through Google Identity Services (GIS) OAuth2 and model traffic going to a learner-configured OpenAI-compatible endpoint. Errors are already typed and translated, and Features 001–005 are declared complete and responsible for the shell, stores, Drive integration, model client, and locales, so this feature only packages them. The document also treats the app as having client-side routes — it expects a cold request to `/wiki` to return the shell *and* for "the client route" to render (lines 49, 66, 127, 257) — while asserting that the static host, not the app, is the only thing that needs changing. Deployment is described as a zero-backend static upload to Cloudflare Pages built with `pnpm build` and output to `dist`.

---

## Findings

### 1. Severity: Blocker
**Affected scope:** Line 49 ("same-origin navigation to a client-side route such as `/wiki` … the route renders"), line 66 (`/wiki` or `/studio/anything`), line 127 ("the client route renders"), line 143 (multi-tab "tab requests a hashed chunk"), line 257 (Key Entities, "SPA route"), line 265 (SC-003), line 33/57/61 (deep-link claims).

**Discrepancy:** The document builds a large share of its acceptance surface on "SPA routes"/"deep links" (`/wiki`, `/studio/anything`) but never defines how a URL becomes a view, and never lists routing or URL synchronisation as a functional requirement — the requirement list stops at rewriting the request to `index.html`. The baseline contradicts the premise outright: `specs/004-bilingual-ui/spec.md:675` states "The four views are selected by in-memory tab state. There is no router dependency, no URL synchronization, and no deep-link contract" (and `AppShell.tsx:56` does exactly that, `useState<ViewId>('studio')`). So a cold `/wiki` request will serve `index.html` and render Written Studio, never Wiki — the wording "the route renders" (line 49) and "a rewrite, not a 301/302 and not a 404" (line 66) describe two different guarantees and only the second is achievable. The Key Entity definition ("resolves to the shell at runtime and is not a physical file", line 257) defines the *path*, not the mechanism, so it does not close the gap. A new implementer cannot act: either add a router (a scope change the document never authorises and Feature 004 excluded) or narrow the criteria. Replace with an explicit statement of what a deep link is expected to render, or state that deep links only need to return the shell and that view selection stays tab-based.

### 2. Severity: Blocker
**Affected scope:** FR-034 (line 202), US3 scenario 3 (line 67), and the normative `_redirects` contract (lines 415–421, "The file MUST contain this single rule").

**Discrepancy:** The document requires "A missing file under `/assets/` MUST return HTTP 404 and MUST NOT be rewritten to `index.html` with a 200 status", then prescribes a `_redirects` file containing only `/* /index.html 200` and forbids any additional rule. The document never explains how the single catch-all distinguishes "missing asset" from "SPA route", and the two requirements cannot both be met by the file it mandates. A naive implementer has no mechanism to produce the required 404 and is explicitly told not to add one; the packaging test (FR-063) only asserts the exact single line, so it cannot detect whether the deploy actually 404s. Either state the host behaviour being relied on (asset-first matching, or a dedicated rule/`404.html`) or drop the 404 guarantee.

### 3. Severity: Major
**Affected scope:** US1 scenario 6 (line 28, "Given `index.html` still loads Google Identity Services"), FR-012 (line 171), the Document head contract (lines 361–377), and the Assumptions entry at line 281.

**Discrepancy:** The "Given" clause asserts a present-tense baseline that is false in the repository: `index.html` (lines 1–13) contains no `<script src="https://accounts.google.com/gsi/client">` at all — only the favicon, viewport, and title. The body text and normative contract are written as if a loader already exists that "MUST remain exactly non-blocking"; only FR-012 and one assumption mention the "if absent" branch. The consequence is a packaging test (FR-065) that will fail on day one, and an implementer who may read scenario 6 as a regression guard rather than a new obligation. State up front that this feature *adds* the tag and why (GIS is required by Feature 003 and is currently loaded nowhere in `index.html`).

### 4. Severity: Major
**Affected scope:** US2 scenario 3 (line 46) versus Edge Cases line 131, with FR-028 (line 193).

**Discrepancy:** Line 46 says that offline, triggering "Google Drive sync, sign-in, or a Written Studio turn" shows "the existing translated typed error for a network failure". Line 131 says a blocked/failed GIS script renders "the existing translated `gisNotLoaded` path". These are different error codes and different user-visible messages, and the document does not say which applies to the offline *sign-in* case. The baseline resolves it one way: `src/services/googleIdentity.ts:100–103` returns `GIS_NOT_LOADED` (key `drive.errors.gisNotLoaded`) when the global is absent, which is what happens when the cross-origin GIS script was never fetched precache and the device is offline — `NETWORK_ERROR` only appears once a `fetch` actually fails (`googleDrive.ts:109`). The paragraph also uses "NETWORK_ERROR" as a noun at FR-028 without saying it is an existing error code in `src/types/drive.ts:15` and `src/types/llm.ts:6`, so a fresh reader cannot tell that Drive and model errors use two different i18n keys.

### 5. Severity: Major
**Affected scope:** FR-014/FR-015 (lines 176–177), FR-009 (line 168), the manifest icon block (lines 318–350), and the "Additional required asset" table (lines 353–358).

**Discrepancy:** The document requires five raster/vector icons plus `apple-touch-icon.png` under `public/icons/`, but that directory does not exist (the repository's `public/` holds only `favicon.svg` and `icons.svg`), and FR-015 says the rasters "MUST be produced from source artwork in the repository without adding a runtime image dependency". There is no raster source artwork, no stated rasterisation method (SVG → PNG: manual export, sharp, ImageMagick, an online export?), and no statement about whether a dev-only image dependency is permitted under the constitution's fixed-stack rule. "A faithful derivative" (FR-014) is undefined — any re-drawing could qualify. Also note the existing `public/icons.svg` next to the proposed `public/icons/` directory is a naming trap. An implementer cannot start this task without a decision the spec doesn't make: name the source file(s), the production method, and whether the generated PNGs are committed.

### 6. Severity: Major
**Affected scope:** FR-018 (line 183), the config note at line 413 ("Installing `vite-plugin-pwa` MUST use `pnpm`"), FR-070 (line 244).

**Discrepancy:** `vite-plugin-pwa` is not a dependency (`package.json` lines 23–41), and the document does not pin a version, a `workbox-*` transitive version, or a Vite major for peer compatibility. This matters because the repository is already inconsistent about Vite: `package.json:39` declares `vite ^8.4.0` while `.specify/memory/constitution.md:157` pins Vite 6, and the constitution's own header (lines 32–37) records this drift as unresolved. A naive implementer cannot tell which Vite the plugin must support, and "install with pnpm" is not a version contract for a plugin whose `generateSW` API and Workbox options differ across majors. The feature also declares `pnpm build` must exit 0 (FR-070) and a `VitePWA(...)` block as normative, which implicitly requires this dependency — state it as an explicit prerequisite with the version policy.

### 7. Severity: Major
**Affected scope:** FR-037 to FR-042 (lines 205–210), FR-064 (line 238), and the `_headers` block (lines 425–432).

**Discrepancy:** The normative `_headers` file contains three policy elements that no functional requirement mentions and therefore cannot be classified as required or optional: `form-action 'self'`, `worker-src 'self'`, and the `Permissions-Policy` header. FR-064 says the test must assert "the exact CSP directives from FR-037 to FR-042", which excludes them — so an implementer who copies the block and an implementer who follows the FR list produce different files, and the mandated test is ambiguous about whether removing them is a failure. Separately, FR-041 ("`img-src` and `font-src` MUST allow `'self'` and the data or remote sources required by the interface and Google avatar rendering") is not enumerable and so cannot be asserted "exactly", while the contract resolves it with a blanket `img-src ... https:` — that is a materially different (much broader) policy than the FR's phrasing suggests. Make the directive list single-sourced and enumerate the img/font sources.

### 8. Severity: Major
**Affected scope:** FR-059 (line 233), FR-068 (line 242), the Backend/A-notes on the suite (lines 450–464), plus baseline `tsconfig.app.json` and `vitest.config.ts`.

**Discrepancy:** The suite is mandated at `src/config/pwaManifest.test.ts`, which is neither where the repository keeps tests (`src/test/`, e.g. `src/test/googleDrive.test.ts`) nor a location listed for tests in the constitution's directory boundaries. More importantly, FR-068 requires the suite to "read repository files only" (Node filesystem access), while `tsconfig.app.json` has `"include": ["src"]` and `"types": ["vite/client"]`, and `vitest.config.ts` sets `environment: 'jsdom'` globally. The document never states the mechanism that lets a Node-fs test live under `src` while `pnpm tsc --noEmit` (FR-070) and the jsdom environment stay green — e.g. a separate tsconfig, a per-file environment pragma, or an exclusion. A naive implementer can follow every FR and still fail the verification gate.

### 9. Severity: Major
**Affected scope:** FR-043 (line 211), US3 scenario 9 (line 73), the cache rules in `_headers` (lines 434–446), and US4 as a whole.

**Discrepancy:** Only `/index.html` is given `Cache-Control: no-cache`. But deep links are served by rewriting *the request path* (`/wiki`) to `index.html`, and the document never says whether `_headers` matching is keyed on the requested path (in which case `/wiki` responses get no cache rule) or on the file served. If it is the former — the usual host behaviour — the SPA shell at every deep link escapes the revalidation contract, which directly undermines the update guarantees in US4 and FR-049. Nothing in the packaging suite can detect this because it only reads file text. State the assumed host matching model and the cache policy for rewritten HTML.

### 10. Severity: Major
**Affected scope:** FR-049/FR-050 (lines 220–221), FR-057 (line 228), US4 scenario 1 (line 88), and the `workbox` config (lines 388–404).

**Discrepancy:** The document asserts `registerType: 'autoUpdate'` plus `skipWaiting`/`clientsClaim` cause the new version to "activate without the learner hunting for a refresh", "by the next launch or by one automatic reload". It never says what performs the reload (plugin-injected registration snippet? an app-level `controllerchange` listener?) or when, so an implementer cannot tell whether they must write app code, and cannot tell whether the "unsaved in-memory input may be lost" caveat in FR-057 ever actually fires. The same gap applies to FR-058/line 92: "each tab eventually serves a consistent version" is stated as an outcome with no described mechanism (and no `vite:preloadError` recovery path is mentioned, which is the normal way the "tab requests a removed hashed chunk" problem is handled). Either define the reload trigger and multi-tab expectation, or state that they are the plugin's defaults and name the reference.

### 11. Severity: Major
**Affected scope:** US3 Independent Test (line 61), SC-004 (line 266), SC-006 (line 268), the `/api/`-cache inspection in US2's Independent Test (line 40).

**Discrepancy:** These require exercising the *deployed* origin with a real Google sign-in, a real Drive round-trip, and a real model endpoint, then inspecting Cache Storage. The repository has no browser-automation tool (only Vitest + jsdom, and no Playwright dependency), and the constitution (`constitution.md:121–123`) forbids tests that depend on live network access, a real Google account, or a real model endpoint. The document never says whether these are manual checks, who performs them, or what tooling may be added — yet they are mandatory Success Criteria. A maintainer cannot demonstrate SC-004/SC-006 from this document alone. Mark them explicitly as manual post-deploy checks with a named procedure (and note the Cache Storage inspection method, since it is a DevTools action, not a test).

### 12. Severity: Major
**Affected scope:** US3 Independent Test (line 61) and SC-004 (line 266), against Assumptions/Out of Scope (lines 248, 289, 300).

**Discrepancy:** "Sign in with Google … assert zero CSP violations" on the new production origin silently depends on the Google OAuth client (created in Feature 003) having the Cloudflare Pages origin registered as an authorised JavaScript origin. The document enumerates out-of-scope operational work as "Cloudflare account, custom domain, DNS, TLS, CI credentials" and never mentions updating the OAuth client; a naive maintainer will complete every repository requirement, deploy, and get an origin-mismatch failure rather than a CSP report — a failure mode the spec has no acceptance criterion for. Add it to prerequisites.

### 13. Severity: Major
**Affected scope:** SC-001 (line 263), SC-002 (line 264), SC-010 (line 272), and US1 scenario 3 (line 25).

**Discrepancy:** The measurable outcomes are time- and hardware-bound ("install affordance within 5 seconds", "within 2 seconds on a mid-range mobile device", "within 1 second on a broadband connection", "splash and status surfaces use the manifest colours"), with no measurement procedure, no device definition, and no statement that they are manual. FR-068 and FR-071 simultaneously demand a deterministic, network-free, OS-independent suite, so nothing in the mandated automated pipeline can produce these numbers. A naive implementer cannot decide how to satisfy or evidence them, and "the splash and status surfaces" are browser-rendered, not app-rendered. Restate them as manual acceptance steps with a defined device/network profile, or convert them to structural assertions.

### 14. Severity: Major
**Affected scope:** US2 line 36 ("Second Brain record"), line 46 and US3 line 61 ("Written Studio"), FR-028 (line 193), FR-073 (line 247), Assumptions line 276, and the general "app shell" usage (US2 title, Key Entities `App shell cache`, line 254).

**Discrepancy:** The document uses load-bearing project vocabulary that it never defines and never links: "Second Brain record", "Written Studio turn", the "existing translated typed error", and "app shell". "App shell" is especially load-bearing because it is used both for the precached static bundle and, in the repository, for a concrete React component (`src/components/layout/AppShell.tsx`) — a reader cannot tell whether modifying that component is in scope. The document refers to "Features 001–005" (lines 247, 276) without file paths or links, so a fresh reader has no route to the definitions; the assumptions are the only signpost. Add a short definitions note or explicit `specs/00N-…/spec.md` links for the four terms.

### 15. Severity: Nit
**Affected scope:** FR-061 (line 235), US5 scenario 2 (line 109), the PNG checks in the contract table (line 457).

**Discrepancy:** "Read the IHDR bytes to assert intrinsic width and height" is the only guidance for PNG dimension checks. `IHDR` is never expanded or linked, the byte offset/signature check is not described, and the SVG entry (`sizes: "any"`) has no stated assertion beyond "type matches extension" — so the one non-PNG icon is effectively unverified. One sentence on the expected PNG header layout (or a reference) would make this actionable.

### 16. Severity: Nit
**Affected scope:** US1 scenario 6 (line 28, "the manifest/meta tags do not delay it"), the Document head contract (line 377), and FR-065 (line 239).

**Discrepancy:** "MUST NOT be placed after the GIS script in a way that delays it" is a MUST with no observable state — an `async`/`defer` script does not block on preceding `<link>`/`<meta>` tags, and the mandated test only counts tags and attributes. An implementer cannot satisfy or falsify this sentence. Delete it or replace it with the concrete property actually being guarded (e.g. "the GIS tag must not be inside a module bundle or a deferred app bootstrap").

### 17. Severity: Nit
**Affected scope:** FR-030 (line 195) and the note at line 412 ("importable or otherwise statically inspectable").

**Discrepancy:** Two alternative mechanisms are offered with no criterion for choosing one: importing `vite.config.ts` (which instantiates `VitePWA`, `@vitejs/plugin-react`, and the Tailwind plugin at import time) versus parsing it as text/AST. FR-066 then requires assertions on specific option values. A naive implementer must invent a contract the spec leaves open, and the two approaches have different failure modes. Pick one and say so.

### 18. Severity: Nit
**Affected scope:** FR-018/FR-030, `_headers` `/sw.js` rule (line 437), US3 scenario 1 (line 65), FR-045 (line 213).

**Discrepancy:** The whole deployment contract keys on the literal path `/sw.js`, but nothing states that this is `vite-plugin-pwa`'s default output name or that the config must pin `filename: 'sw.js'`. A reader who configures a different name (a common option) breaks the header rule and four acceptance criteria without any FR being violated.

### 19. Severity: Nit
**Affected scope:** US4 line 84 ("the consumer of the app sees the new build"), US3/US5 ("maintainer"), and US3 scenario 3 ("supported platform", SC-001 "a supported browser").

**Discrepancy:** The actors are never defined and shift vocabulary: "maintainer" (developer with Cloudflare access) and "consumer" (presumably "learner") appear without introduction, and "supported browser/platform" is never enumerated even though installability audits and SC-001 depend on it. Name the roles once and list the supported matrix (or reference a browser-support table).

### 20. Severity: Nit
**Affected scope:** FR-008 (line 167) and Edge Cases line 136.

**Discrepancy:** FR-008 is a MUST (opaque full-bleed, glyph inside the central 80% safe zone), but line 136 concedes the automated suite "verifies only that the maskable purpose and file exist" and defers the visual property to "review". Who reviews, against what artwork, and what happens if the review is skipped are all unstated, so a normative requirement has no verification owner. Say explicitly that FR-008 is a manual design-review gate, and name the reviewer role.

### 21. Severity: Nit
**Affected scope:** SC-007 (line 269) and US5 Independent Test (line 104).

**Discrepancy:** SC-007 speaks of "the seeded defects in its mutation check" as if a mutation-check harness exists, but no FR requires one; the Independent Test describes a human corrupting files by hand. Clarify that this is a manual per-mutation exercise (six mutations, six targeted failures) or add it as a required scripted test, so "100% of seeded defects" is measurable by something.

---

## Summary

The packaging contract itself (manifest fields, header/header-example, config block, test table) is precise enough to copy, and the colour/icon/`localStorage` claims match the baseline (`favicon.svg` really is `#863bff`; `memoryCache.ts` really keys on `compai_cache_<lang>.json`). What a fresh reader cannot resolve is everything that crosses the boundary between the document and the app: two stated outcomes are unsatisfiable as written (deep-link rendering, missing-asset 404), the GIS and OAuth prerequisites do not match the repository, and the verification story (packaging suite location, live CSP/Drive checks, timing criteria) has no defined mechanism. The document is also internally inconsistent in three places worth correcting before implementation: the single-rule `_redirects` versus the `/assets/` 404 requirement, the offline sign-in error path (line 46 versus 131), and the CSP directive set in FR-037–042 versus the `_headers` block.
