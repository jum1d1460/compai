# Tasks: PWA App Shell & Cloudflare Pages Production Deployment

**Input**: `specs/006-pwa-and-cloudflare-deploy/spec.md`, `plan.md`

**Prerequisites**: Feature 006 spec and plan; Features 001–005 complete.

**Tests**: Required. Every unit has an explicit RED step before GREEN. Filtered runs use `pnpm test:run src/config/pwaManifest.test.ts -t "<group>"`.

## Phase 1: Setup

- [x] T001 Install the PWA build dependency
  - [x] Run `pnpm add -D vite-plugin-pwa@2.0.0`.
  - [x] Confirm `package.json` and `pnpm-lock.yaml` changed and no second package manager file was created.
  - [x] Run `pnpm tsc --noEmit` to confirm the existing project still compiles.

---

## Phase 2: Foundational Test Contract

- [x] T002 [RED] Write the full packaging test before any static file or config
  - [x] Create `src/config/pwaManifest.test.ts` with the six groups from the plan: manifest, icons, redirects, headers, document head, PWA options.
  - [x] Import `pwaOptions` from `./pwaOptions`; import `public/manifest.webmanifest`, `public/_headers`, `public/_redirects`, and `index.html` with `?raw`; read PNG bytes with `node:fs` and `import.meta.url`.
  - [x] Run `pnpm test:run` and confirm the suite fails because `./pwaOptions`, the static files, and the new `index.html` tags do not exist.
  - [x] Record the failing test names; do not create implementation files yet.

- [x] T003 [GREEN] Add the dependency-free PWA options module
  - [x] Create `src/config/pwaOptions.ts` with the exact options from the spec contract.
  - [x] Add `VitePWA(pwaOptions)` to `vite.config.ts`.
  - [x] Run `pnpm test:run src/config/pwaManifest.test.ts -t "PWA options"`; the options group passes while the static-file groups still fail.
  - [x] Run `pnpm tsc --noEmit && pnpm oxlint`.

- [x] T004 [REFACTOR] Keep the options module dependency-free
  - [x] Confirm `pwaOptions.ts` has no React, DOM, Node, store, or plugin runtime import.
  - [x] Confirm `vite.config.ts` imports it and does not duplicate option literals.
  - [x] Run `pnpm test:run src/config/pwaManifest.test.ts -t "PWA options"` and the gate.

---

## Phase 3: User Story 1 — Manifest and iconography (P1)

- [x] T005 [RED] Manifest fields and icon contract
  - [x] Run `pnpm test:run src/config/pwaManifest.test.ts -t "manifest"` and confirm the manifest tests fail because the file is missing.
  - [x] Confirm the expected fields: `id`, `name`, `short_name`, `start_url`, `scope`, `display`, colours, five icon entries.

- [x] T006 [GREEN] Create `public/manifest.webmanifest`
  - [x] Add the exact JSON from the spec contract.
  - [x] Run `pnpm test:run src/config/pwaManifest.test.ts -t "manifest"`.
  - [x] Run `pnpm tsc --noEmit && pnpm oxlint`.

- [x] T007 [RED] PNG and SVG existence, MIME, and dimensions
  - [x] Run `pnpm test:run src/config/pwaManifest.test.ts -t "icon"` and confirm failure because `public/icons/*` is missing.

- [x] T008 [GREEN] Generate the committed icon set
  - [x] Create wrapper SVGs that embed the `public/favicon.svg` geometry on a `#0f172a` full-bleed background.
  - [x] Rasterize with `rsvg-convert`: `icon-192.png` 192, `icon-512.png` 512, `maskable-192.png` 192, `maskable-512.png` 512, `apple-touch-icon.png` 180, plus `icon.svg`.
  - [x] Keep the standard glyph at 72%, maskable at 60%, Apple at 64%.
  - [x] Run `pnpm test:run src/config/pwaManifest.test.ts -t "icon"`.
  - [x] Manually inspect the maskable safe zone and the Apple icon opacity.
  - [x] Run the gate.

- [x] T009 [REFACTOR] Icon consistency
  - [x] Confirm all icons use the same slate background and brand geometry.
  - [x] Confirm the manifest `src` paths match the committed files exactly.
  - [x] Run the full packaging suite and the gate.

---

## Phase 4: User Story 2 — Service worker and offline shell (P1)

- [x] T010 [RED] Service worker option contract
  - [x] Run `pnpm test:run src/config/pwaManifest.test.ts -t "PWA options"` and confirm the group fails before `pwaOptions.ts` exists.
  - [x] Confirm the expected values: `generateSW`, `autoUpdate`, `script-defer`, `sw.js`, empty `runtimeCaching`, `/index.html` fallback, `/api/`, `/v1/`, `/oauth`, `/drive/` denylist.

- [x] T011 [GREEN] Wire `src/config/pwaOptions.ts` and `vite.config.ts`
  - [x] Ensure the glob includes `js`, `css`, `html`, `svg`, `png`, `ico`, `webmanifest`, `woff`, `woff2`.
  - [x] Ensure `runtimeCaching` is `[]` and no Google or model host appears in a cache rule.
  - [x] Ensure `cleanupOutdatedCaches`, `clientsClaim`, `skipWaiting`, and `devOptions.enabled: false`.
  - [x] Run the options group and the gate.

- [x] T012 [REFACTOR] Verify no API cache boundary regression
  - [x] Search the options for `googleapis`, `accounts.google.com`, and `runtimeCaching` entries; only the empty array and CSP/comment references are allowed.
  - [x] Run the full packaging suite and the gate.

---

## Phase 5: User Story 3 — Cloudflare Pages files (P1)

- [x] T013 [RED] Redirect contract
  - [x] Run `pnpm test:run src/config/pwaManifest.test.ts -t "redirect"` and confirm failure because `public/_redirects` is missing.

- [x] T014 [GREEN] Create `public/_redirects`
  - [x] Add exactly `/* /index.html 200`.
  - [x] Run the redirects group and the gate.

- [x] T015 [RED] Header and CSP contract
  - [x] Run `pnpm test:run src/config/pwaManifest.test.ts -t "header"` and confirm failure because `public/_headers` is missing.

- [x] T016 [GREEN] Create `public/_headers`
  - [x] Add `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, `Permissions-Policy`.
  - [x] Add the CSP with `default-src`, `base-uri`, `object-src`, `frame-ancestors`, `form-action`, `script-src`, `style-src`, `img-src`, `font-src`, `connect-src`, `frame-src`, `worker-src`, `manifest-src`.
  - [x] Add cache rules for `/`, `/index.html`, `/sw.js`, `/registerSW.js`, `/manifest.webmanifest`, `/icons/*`, `/favicon.svg`, `/assets/*`.
  - [x] Run the headers group and the gate.

- [x] T017 [REFACTOR] Parse, do not substring-match, the CSP
  - [x] Confirm the test splits the policy into directives and asserts the exact map.
  - [x] Confirm no `unsafe-eval`, no wildcard script source, no `unsafe-inline` in `script-src`, and no `http://[::1]:*`.
  - [x] Run the full packaging suite and the gate.

---

## Phase 6: User Story 1 — Document head (P1)

- [x] T018 [RED] Head-tag contract
  - [x] Run `pnpm test:run src/config/pwaManifest.test.ts -t "document head"` and confirm failure because the manifest link, theme-color, apple-touch-icon, and GIS tag are absent.

- [x] T019 [GREEN] Edit `index.html`
  - [x] Add `<link rel="manifest" href="/manifest.webmanifest" />`.
  - [x] Add `<meta name="theme-color" content="#863bff" />`.
  - [x] Add `<link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />`.
  - [x] Add `<script src="https://accounts.google.com/gsi/client" async defer></script>`.
  - [x] Place the three link/meta tags before the GIS script.
  - [x] Run the document-head group and the gate.

- [x] T020 [REFACTOR] Confirm no blocking or duplicate loader
  - [x] Confirm exactly one GIS tag, with `async` and `defer`, not `type="module"`, not bundled.
  - [x] Run the full packaging suite and the gate.

---

## Phase 7: User Story 5 — Packaging verification and build (P2)

- [x] T021 [RED] Full suite before final files
  - [x] Run `pnpm test:run` and confirm every group fails for the expected missing artifact, not for an assertion typo.
  - [x] Fix test helpers before adding the last implementation file if a failure is unrelated to a missing artifact.

- [x] T022 [GREEN] Full packaging suite
  - [x] Run `pnpm test:run`; all tests pass.
  - [x] Run `pnpm tsc --noEmit && pnpm oxlint`.

- [x] T023 [REFACTOR] Test quality
  - [x] Remove duplicate file-reading helpers; keep one `readPublic` and one `readPublicText`.
  - [x] Confirm no `any`, no hardcoded UI copy, and no new i18n keys.
  - [x] Run the full gate.

- [x] T024 [GREEN] Production build
  - [x] Run `pnpm build`.
  - [x] Confirm `dist/` contains `index.html`, `manifest.webmanifest`, `sw.js`, `registerSW.js`, `icons/*`, `assets/*`, `_headers`, `_redirects`.
  - [x] Confirm the generated `sw.js` contains no Google or model endpoint precache entries.

- [x] T025 [REFACTOR] Final production audit
  - [x] Run `pnpm test:run && pnpm tsc --noEmit && pnpm oxlint && pnpm build`.
  - [x] Run `git status --short` and remove temporary wrappers or scripts.
  - [x] Confirm `dist/` has no secret material.
  - [x] Commit and push only after all gates are green.

---

## Dependencies & Execution Order

- T001 blocks all implementation.
- T002 (RED) blocks every GREEN task.
- T003 (options module) blocks T011 and T021.
- T006 (manifest) and T008 (icons) can run after T002; both are independent files.
- T014 (redirects) and T016 (headers) can run after T002; both are independent files.
- T019 (index head) depends on T006 and T008 for the referenced paths.
- T022 and T024 depend on all previous GREEN tasks.
- T025 is the final gate and must be last.

## Definition of Done

- `pnpm test:run` exits `0`.
- `pnpm tsc --noEmit` exits `0`.
- `pnpm oxlint` exits `0`.
- `pnpm build` exits `0`.
- `dist/` contains the required deployment artifacts.
- No temporary files remain in `git status`.
