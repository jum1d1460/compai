# Implementation Plan: PWA App Shell & Cloudflare Pages Production Deployment

**Branch**: `006-pwa-and-cloudflare-deploy` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/006-pwa-and-cloudflare-deploy/spec.md`

## Summary

Package the existing CompAI SPA as an installable PWA and a static Cloudflare Pages deployment. The work adds a hand-authored web app manifest and icon set, a generated offline-first service worker that precaches only the app shell, Cloudflare Pages redirects and security headers, and a deterministic Vitest packaging suite. No application state model, Drive contract, prompt contract, or UI copy changes.

## Technical Context

**Language/Version**: TypeScript 7.0.2 with `strict: true`; React 19; Vite 8.4.2 (repository reality; the constitution still pins Vite 6 and records the drift).

**Primary Dependencies**: `vite-plugin-pwa@2.0.0` (supports Vite 3–8), Workbox 7.4.x bundled by the plugin, Tailwind CSS v4, React 19, Zustand v5, i18next. No runtime PWA dependency is added to `dependencies`; the plugin is a dev dependency.

**Storage**: Existing `localStorage` keys (`compai_settings_v1`, `compai_cache_<lang>.json`) and Google Drive. This feature does not add storage and the service worker performs no `localStorage` writes.

**Testing**: Vitest 5.1.2 + jsdom, run with `pnpm test:run`. The new suite is `src/config/pwaManifest.test.ts`. It reads repository files with `?raw` imports and `node:fs`; it never builds, starts a browser, or uses the network.

**Target Platform**: Static Cloudflare Pages deployment over HTTPS at the domain root; Chromium installability, iOS Safari Add to Home Screen, and modern Firefox. Service worker support is required for offline behaviour; browsers without it load the app as a normal website.

**Project Type**: Single-project React SPA, zero backend.

**Performance Goals**: After one online load, the installed app renders an interactive shell offline within 2 seconds on the reference Android profile; a repeat online visit reaches interactivity within 1 second on the reference desktop profile. Both are manual checks.

**Constraints**: Root deployment only; `start_url` and `scope` are `/`; no subpath base. CSP must allow Google Identity Services, Google Drive REST, arbitrary HTTPS model endpoints, and loopback HTTP (`localhost`, `127.0.0.1`). No `unsafe-eval`; no inline scripts. `pnpm` only.

**Scale/Scope**: One static build, six icon assets, one manifest, two Cloudflare files, one service-worker configuration, one test file. No new screens, routes, i18n keys, or components.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Gate | Status | Evidence |
|---|---|---|
| I. Zero-Backend Client-Side Architecture | PASS | Static `dist` upload only; no Worker, Pages Function, database, proxy, analytics, or telemetry. API keys and tokens are not emitted. |
| II. Language and Model Agnosticism | PASS | No UI copy is added (FR-068). The manifest carries only brand nouns, URLs, and colours. Model endpoints remain learner-configured and vendor-neutral. |
| III. Spec-Driven Development | PASS after this plan | `spec.md`, `plan.md`, and `tasks.md` exist before coding. The Goldfish audit is recorded under `review/`. |
| IV. Test-First Engineering | PASS by plan | The packaging test is written first and must fail before the static files and config exist. Boundaries are repository files and pure config, not live hosts. |
| V. Verification Gate and Definition of Done | PASS by plan | Every task ends with `pnpm test:run`, `pnpm tsc --noEmit`, `pnpm oxlint`; final gate adds `pnpm build`. |

**Re-check after Phase 1 design**: PASS. The design adds no backend, no new UI copy, no new state, and no network-dependent test.

### Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Vite 8.4.2 while the constitution pins Vite 6 | The repository already runs Vite 8.4.2 and installing a Vite 6 downgrade is outside this feature's scope. | Downgrading Vite would invalidate the existing build and dev stack, and the constitution's own header records the drift as unresolved. `vite-plugin-pwa@2.0.0` supports Vite 8. |
| Test file under `src/config/` instead of `src/test/` | The feature brief explicitly requires `src/config/pwaManifest.test.ts`. | Moving to `src/test/` would contradict the user request. The file is included by `tsconfig.app.json`; adding `"node"` to its `types` array resolves the Node APIs, and `@types/node` is already installed. |
| `src/config/pwaOptions.ts` beside the test | The test must inspect PWA options without importing `vite.config.ts` (which would pull Vite plugins into the DOM project). | Text-parsing `vite.config.ts` is brittle and cannot type-check the option values. A dependency-free exported object is consumed by both the config and the test. |

## Project Structure

### Documentation (this feature)

```text
specs/006-pwa-and-cloudflare-deploy/
├── spec.md
├── plan.md
├── tasks.md
├── checklists/
│   └── requirements.md
└── review/                 # Goldfish audit artifacts (historical)
```

### Source Code (repository root)

```text
public/
├── manifest.webmanifest    # NEW hand-authored manifest
├── _headers                # NEW Cloudflare Pages headers + CSP + cache rules
├── _redirects              # NEW SPA fallback
├── favicon.svg             # existing brand source
└── icons/                  # NEW directory
    ├── icon-192.png
    ├── icon-512.png
    ├── maskable-192.png
    ├── maskable-512.png
    ├── apple-touch-icon.png
    └── icon.svg

index.html                  # add manifest, theme-color, apple-touch-icon, GIS tag
vite.config.ts              # consume pwaOptions
src/config/
├── pwaOptions.ts           # NEW dependency-free PWA options
└── pwaManifest.test.ts     # NEW packaging validation suite
```

**Structure Decision**: Single-project SPA. The static files live in `public/` so Vite copies them to `dist/` at the root. The PWA options live in `src/config/` because the mandated test path is there and the module is pure TypeScript. `vite.config.ts` imports the options module; the test imports it directly and never imports the Vite config.

## Phase 0 — Research Decisions

### R1. Plugin and version

- **Decision**: `vite-plugin-pwa@2.0.0`, `generateSW`, `registerType: "autoUpdate"`, `injectRegister: "script-defer"`, `filename: "sw.js"`, `manifest: false`.
- **Why**: Version 2.0.0 declares Vite 3–8 peer support and bundles Workbox 7.4.x. `script-defer` emits `/registerSW.js`, an external same-origin script allowed by `script-src 'self'`.
- **Rejected**: `injectRegister: "auto"` (may emit inline registration blocked by CSP), `injectManifest` and a hand-written worker (more code; the brief fixes `generateSW`), plugin-generated manifest (duplicate manifest risk).

### R2. Icon production

- **Decision**: Generate the PNGs once with the system `rsvg-convert` from wrapper SVGs that embed the `public/favicon.svg` geometry. Commit the PNGs. Standard icons use a 72% glyph; maskable icons use 60% to stay inside the safe zone; the Apple icon uses 64%. Background is slate `#0f172a` so the violet/blue mark keeps contrast.
- **Why**: No runtime or build-time image dependency; deterministic committed assets; the test can verify exact PNG dimensions.
- **Rejected**: Adding `sharp` or an image plugin (new build dependency), using the 48×46 favicon directly (not square, not maskable-safe), transparent Apple icon (iOS renders it black).

### R3. Test mechanism

- **Decision**: One Vitest file at `src/config/pwaManifest.test.ts`. It imports `pwaOptions` from `./pwaOptions`, text files with `?raw`, and PNG bytes with `node:fs` + `process.cwd()`. It runs in the existing jsdom environment; Node APIs remain available. `tsconfig.app.json` adds `"node"` to `types`.
- **Why**: No new test setup and no import of `vite.config.ts`. `@types/node` is already installed.
- **Rejected**: Importing `vite.config.ts` (pulls plugins into the app program), a separate `tsconfig.vitest.json` (unnecessary), moving the test to `src/test/` (contradicts the brief).

### R4. CSP and Cloudflare semantics

- **Decision**: Keep the security headers and CSP in `public/_headers`. Parse the CSP in the test as a directive map. Keep `connect-src https:` for learner-chosen endpoints, restrict loopback to `localhost` and `127.0.0.1`, and record the exfiltration/SSRF tradeoff in the spec risks. Use the single SPA rewrite `/* /index.html 200`; Cloudflare serves existing assets first, and missing paths are accepted as shell responses.
- **Why**: CSP cannot enumerate arbitrary BYO-model origins. A directive-map test catches dropped or invalid sources that substring checks miss.
- **Rejected**: `<meta>` CSP (does not cover the service worker response), nonces (static host; no server), per-path CSP (over-engineering), an extra `/assets/*` 404 rule (adds a second redirect contract; the spec no longer promises a 404).

## Phase 1 — Design

### 1. Manifest and document metadata (US1)

**Files**: `public/manifest.webmanifest`, `public/icons/*`, `index.html`.

- Manifest fields exactly as the spec contract: `id`, `name`, `short_name`, `start_url`, `scope`, `display`, `background_color`, `theme_color`, five icon entries.
- Icons: `icon-192.png`, `icon-512.png` (`any`), `maskable-192.png`, `maskable-512.png` (`maskable`), `icon.svg` (`any`, `sizes: "any"`), plus `apple-touch-icon.png` at 180.
- `index.html`: add manifest link, theme-color `#863bff`, apple-touch-icon link, and the GIS script `https://accounts.google.com/gsi/client` with `async` and `defer`. The GIS tag is added by this feature; it is absent today.
- No new UI strings; no i18n keys.

### 2. PWA service worker (US2, US4)

**Files**: `src/config/pwaOptions.ts`, `vite.config.ts`.

- `pwaOptions` exports the exact object in the spec contract.
- `vite.config.ts` adds `VitePWA(pwaOptions)` alongside React and Tailwind.
- Precache glob covers JS, CSS, HTML, SVG, PNG, ICO, webmanifest, WOFF, WOFF2.
- `navigateFallback: "/index.html"`; denylist `/api/`, `/v1/`, `/oauth`, `/drive/`.
- `runtimeCaching: []`; no Google or model host is cached.
- `cleanupOutdatedCaches`, `clientsClaim`, `skipWaiting`; `filename: "sw.js"`; `injectRegister: "script-defer"`.
- `devOptions.enabled: false`.

**State flow**: The service worker caches only build artifacts. `localStorage` is untouched. The activation reload may clear the memory-only Drive token and API key; the spec documents this. No app code is added for the reload.

### 3. Cloudflare Pages files (US3)

**Files**: `public/_redirects`, `public/_headers`.

- `_redirects`: `/* /index.html 200` only.
- `_headers`: the exact security headers, CSP, and cache rules from the spec. No `Content-Type` override. `/` and `/registerSW.js` are included in no-cache.
- CSP: no `unsafe-eval`, no `unsafe-inline` in `script-src`; `style-src 'self'`; `img-src 'self' data: https://*.googleusercontent.com`; `font-src 'self' data:`; `connect-src` with Google origins, `https:`, and loopback HTTP.

### 4. Packaging validation (US5)

**File**: `src/config/pwaManifest.test.ts`.

Test groups:

1. **Manifest**: parses JSON; exact fields; required icon set; one root manifest.
2. **Icons**: each `src` exists; signature/type match; PNG IHDR dimensions; maskable 192/512; Apple 180; SVG valid XML with `sizes: "any"`.
3. **Redirects**: exact single rule; no 301/302.
4. **Headers**: required headers; CSP directive map; no `unsafe-eval`, wildcard script, or `unsafe-inline` in `script-src`; cache rules for `/`, `/index.html`, `/sw.js`, `/registerSW.js`, `/manifest.webmanifest`, `/icons/*`, `/favicon.svg`, `/assets/*`.
5. **Document head**: one manifest link; theme-color equals manifest; one apple icon; exactly one GIS script with `async` and `defer`.
6. **PWA options**: `generateSW`, `autoUpdate`, `script-defer`, `sw.js`, empty runtime cache, fallback, four denylist patterns.

### 5. Build and deployment verification (all stories)

- `pnpm build` runs `tsc -b && vite build`.
- Expected `dist/`: `index.html`, `manifest.webmanifest`, `sw.js`, `registerSW.js`, `icons/*`, `assets/*`, `_headers`, `_redirects`.
- The manual checklist in the spec covers install, offline launch, header dump, Google authorization, model test, two-tab update, Cache Storage, and rollback.

## Testing Strategy (Strict TDD)

### RED

1. Create `src/config/pwaManifest.test.ts` with all six groups.
2. Run `pnpm test:run`; confirm it fails because `./pwaOptions`, `public/manifest.webmanifest`, `public/icons/*`, `public/_headers`, and `public/_redirects` do not exist, and `index.html` lacks the new tags.
3. Record the failing test names; do not create static files first.

### GREEN

1. Create `src/config/pwaOptions.ts` and wire `vite.config.ts`.
2. Generate `public/icons/*` with `rsvg-convert`.
3. Create `public/manifest.webmanifest`.
4. Create `public/_headers` and `public/_redirects`.
5. Add the manifest, theme-color, apple-touch-icon, and GIS tags to `index.html`.
6. Run `pnpm test:run` until green.

### REFACTOR

1. Remove duplication in the test helpers (read public file, read PNG).
2. Confirm no `any`, no hardcoded UI text, no new i18n keys.
3. Run `pnpm test:run && pnpm tsc --noEmit && pnpm oxlint`.
4. Run `pnpm build` and inspect `dist/`.

## Affected Files

| Action | File |
|---|---|
| Add | `public/manifest.webmanifest` |
| Add | `public/_headers` |
| Add | `public/_redirects` |
| Add | `public/icons/icon-192.png` |
| Add | `public/icons/icon-512.png` |
| Add | `public/icons/maskable-192.png` |
| Add | `public/icons/maskable-512.png` |
| Add | `public/icons/apple-touch-icon.png` |
| Add | `public/icons/icon.svg` |
| Add | `src/config/pwaOptions.ts` |
| Add | `src/config/pwaManifest.test.ts` |
| Edit | `index.html` |
| Edit | `vite.config.ts` |
| Edit | `package.json` (dev dependency) |
| Edit | `pnpm-lock.yaml` |

## i18n Keys

None. FR-068 forbids new user-facing copy. Offline status reuses `drive.status.offline`.

## Risks and Mitigations

| Risk | Mitigation |
|---|---|
| `vite-plugin-pwa` peer mismatch with Vite 8 | Pinned 2.0.0, which declares Vite 8 support; `pnpm build` is a required gate. |
| Inline registration blocked by CSP | `injectRegister: "script-defer"` and a test assertion for the external `/registerSW.js`. |
| Icon rasterization differs from the favicon | One-time `rsvg-convert` from embedded favicon geometry; committed PNGs; manual visual review. |
| CSP breaks Google or model traffic | Directive-map test; manual authorization, Drive, and model checklist. |
| Precache misses a chunk or font | Glob includes JS and WOFF/WOFF2; manual post-build inspection. |
| Activation reload clears credentials | Documented in spec; no UI claim of preservation; manual two-tab check. |

## Complexity Tracking

See the table under Constitution Check. No additional violations.

## Progress Tracking

- [x] Phase 0 research
- [x] Phase 1 design
- [x] Phase 2 tasks (`tasks.md`)
- [x] Phase 3 implementation
- [x] Phase 4 verification and commit
