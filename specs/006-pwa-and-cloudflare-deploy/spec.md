# Feature Specification: PWA App Shell & Cloudflare Pages Production Deployment

**Feature Branch**: `006-pwa-and-cloudflare-deploy`

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "Feature 006: PWA App Shell & Cloudflare Pages Production Deployment. Especifica la preparación de CompAI como Progressive Web App instalable y su empaquetado estático listo para Cloudflare Pages sobre la base de Features 001-005: (1) Web App Manifest & Iconografía; (2) Service Worker Offline-First del App Shell (sin cacheo de APIs); (3) Configuración de Cloudflare Pages (`public/_headers` y `public/_redirects`); (4) Tests de Validación de Empaquetado. Incluye criterios Given/When/Then deterministas y casos límite negativos (caída de red al abrir la PWA ya instalada, actualización de versión del Service Worker sin perder el estado en localStorage)."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Instalar CompAI como una aplicación en el dispositivo (Priority: P1)

A learner opens the deployed CompAI site on a phone, tablet, or desktop, and the browser offers to install it. Once installed, CompAI launches in its own window, shows the brand icon on the home screen and splash surface, and opens directly at the app root instead of a browser tab.

**Why this priority**: Installability is the visible outcome of the feature. Without a valid manifest, correctly sized icons, and the document-level metadata, the app is only a website and the remaining offline behaviour has no installed shell to protect.

**Independent Test**: Build the production bundle, serve it over HTTPS at the domain root, load `/manifest.webmanifest` and every icon it references, and run the current Chrome or Edge install eligibility check plus the iOS Safari Add to Home Screen flow. Install the app and launch it from the operating system; verify standalone display, root start URL, icon rendering, and splash colours.

**Acceptance Scenarios**:

1. **Given** the production build served over HTTPS at the domain root, **When** the browser fetches `/manifest.webmanifest`, **Then** it receives valid JSON with `display: "standalone"`, `start_url: "/"`, `scope: "/"`, `id: "/"`, `name`, `short_name`, `background_color`, and `theme_color`.
2. **Given** the manifest icon entries, **When** each PNG `src` is resolved against the origin, **Then** the file responds with HTTP 200 and its actual pixel dimensions match the declared `sizes`; the SVG entry is valid XML with `sizes: "any"` and `type: "image/svg+xml"`.
3. **Given** the manifest, **When** the icon set is inspected, **Then** it contains at least one `any` icon at `192x192` and one at `512x512`, and one `maskable` icon at `192x192` and one at `512x512`.
4. **Given** a Chromium-based browser on a supported platform, **When** the learner chooses install, **Then** the installed app opens without browser chrome at `/`, and the splash and status surfaces use the manifest `background_color` and `theme_color`.
5. **Given** iOS Safari, **When** the learner adds the site to the home screen, **Then** the home-screen icon comes from `/icons/apple-touch-icon.png` and not from a blank or auto-generated screenshot.
6. **Given** `index.html`, **When** the document head is parsed, **Then** it contains exactly one `<link rel="manifest" href="/manifest.webmanifest">`, one `<meta name="theme-color">` whose value equals the manifest `theme_color`, and one `<link rel="apple-touch-icon">` whose `href` exists in the build output.
7. **Given** the built `index.html`, **When** the document head is parsed, **Then** exactly one script tag points to `https://accounts.google.com/gsi/client`, it carries both `async` and `defer`, and it is not bundled, inlined, or replaced by a blocking loader.
8. **Given** a maskable icon, **When** it is rendered inside a circular or squircle mask, **Then** the glyph remains fully visible inside the safe zone and no transparent corner exposes the platform background.
9. **Given** the build output, **When** it is inspected, **Then** `/manifest.webmanifest` exists once at the root and no second, plugin-generated manifest competes with the hand-authored file.

---

### User Story 2 - Abrir la PWA instalada y seguir usando el estado local sin red (Priority: P1)

A learner launches the installed CompAI while offline, on a train, a plane, or a flaky network, and still sees the full application shell, their saved settings, and the last Second Brain record already held in local storage. Features that require Google Drive or the model endpoint fail with the existing translated errors instead of a blank page or a fake cached response.

**Why this priority**: Offline-first shell loading is the core promise of an installed PWA. It also defines the security boundary: learner data and API traffic must never enter the service worker cache.

**Independent Test**: Load the installed app once online so the shell is precached. Disable the network at the operating level, relaunch the app, and verify the shell, navigation, settings, and locally stored memory render. Then inspect Cache Storage and assert that only same-origin build assets are present and no Drive, OAuth, or model response is cached.

**Acceptance Scenarios**:

1. **Given** the app has completed one successful online load, **When** the installed app is launched with all network disabled, **Then** the document, JavaScript, CSS, self-hosted fonts if any, icons, and manifest load from the service worker cache and the app shell renders without the browser offline error page.
2. **Given** offline mode and a `localStorage` record containing settings and a memory for the active target language, **When** the app starts, **Then** the record is read and rendered as usual with zero network requests required, and the active language and UI locale are preserved.
3. **Given** offline mode, **When** the learner triggers Google Drive authorization, sync, or a Written Studio turn, **Then** the existing typed error is shown: `GIS_NOT_LOADED` when the GIS global is unavailable, `NETWORK_ERROR` when a request fails. The app remains usable, and no cached API response or stale lesson is presented as fresh.
4. **Given** the app is online, **When** the learner authorizes Google Drive or runs a lesson, **Then** those requests go to the network and the service worker does not intercept, serve from cache, or store their responses.
5. **Given** any request to a same-origin path beginning with `/api/`, `/v1/`, `/oauth`, or `/drive/`, **When** the service worker handles it, **Then** no navigation fallback HTML is returned and no cache entry is created.
6. **Given** a same-origin navigation to an unknown path such as `/wiki` while offline, **When** the request is handled, **Then** the precached SPA shell is returned, the app boots to its default Written Studio view, and the path is not mapped to a view; the service worker does not return 404.
7. **Given** a repeat online visit, **When** the shell is loaded again, **Then** the precached HTML, JavaScript, CSS, and icons are served from cache and the app becomes interactive without waiting for a full re-download.
8. **Given** an installed app on a device where the browser evicted part of the cache, **When** the app is reopened online, **Then** the missing shell assets are re-fetched from the network and the app recovers without manual cache clearing.

---

### User Story 3 - Publicar en Cloudflare Pages con rutas SPA y cabeceras seguras (Priority: P1)

A maintainer connects the repository to Cloudflare Pages, publishes the static build, and gets a production site where unknown paths return the SPA shell on hard reload, Google authorization and Drive calls are allowed for a learner whose own OAuth client lists the deployment origin, learner-configured model endpoints remain reachable, and the browser enforces a restrictive security policy everywhere else.

**Why this priority**: A manifest and a service worker are ineffective if the hosting layer rewrites assets incorrectly, blocks OAuth/Drive/LLM traffic, or serves the shell with headers that defeat the security model.

**Independent Test**: Publish the production build to Cloudflare Pages, request `/`, `/manifest.webmanifest`, `/sw.js`, an asset under `/assets/`, an existing asset, and an unknown path such as `/wiki` with a cold browser profile (no service worker, empty HTTP cache). Assert status codes, media types, rewritten HTML, cache headers, and the presence of the required security headers. Authorize Google Drive, save and reload memory from Drive, and run a model connection test; assert zero CSP violations and zero blocked requests.

**Acceptance Scenarios**:

1. **Given** the Cloudflare Pages project configured with build command `pnpm build` and output directory `dist`, **When** a deployment completes, **Then** `/` responds with `text/html`, `/manifest.webmanifest` with a JSON manifest media type, `/sw.js` with JavaScript, `/registerSW.js` with JavaScript, `/icons/icon-192.png` with `image/png`, and hashed `/assets/*` files with their emitted media types.
2. **Given** an unknown path such as `/wiki`, **When** a cold browser requests it directly, **Then** Cloudflare returns HTTP 200 with the SPA `index.html` body (a rewrite, not a 301/302 and not a 404), and the app boots to its default view without mapping the path to a route.
3. **Given** a request for an existing static asset, **When** the SPA fallback rule exists, **Then** the asset bytes are returned unchanged.
4. **Given** any HTML response, **When** response headers are inspected, **Then** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()` are present.
5. **Given** the Content-Security-Policy, **When** it is inspected, **Then** it restricts `default-src` to `'self'`, allows scripts only from `'self'` and `https://accounts.google.com`, allows Google frames from `https://accounts.google.com`, allows connections to `'self'`, the Google identity, Drive and OAuth origins, learner-configured HTTPS endpoints plus loopback HTTP, blocks objects and framing of CompAI itself, and contains no `'unsafe-eval'`, no `'unsafe-inline'` in `script-src`, no wildcard script source, and no `data:` script source.
6. **Given** the deployed CSP, **When** a learner authorizes Google Drive and uploads or downloads a memory file, **Then** the authorization popup/iframe and Drive requests complete with zero CSP violation reports.
7. **Given** the deployed CSP, **When** the learner configures any HTTPS OpenAI-compatible endpoint or a loopback endpoint such as `http://localhost:11434/v1`, **Then** the connection test and lesson request complete without a CSP violation.
8. **Given** the deployed CSP, **When** an injected inline script or an unknown third-party script origin is attempted, **Then** the browser blocks it and the violation is attributable to the policy.
9. **Given** `/`, `/index.html`, `/sw.js`, `/registerSW.js`, and `/manifest.webmanifest`, **When** their cache headers are inspected, **Then** they require revalidation on every use (`no-cache`), while hashed `/assets/*` files are cached long-term and immutably. For installed clients the document comes from the service worker precache, not the HTTP cache.
10. **Given** the `dist` directory, **When** it is scanned, **Then** `_headers` and `_redirects` are present at its root, the manifest and icons are present, and no `.env*`, `*.pem`, `client_secret*`, `sk-` key, OAuth token, service-account file, source map containing secrets, or local connection configuration is included.

---

### User Story 4 - Recibir actualizaciones conservando el estado persistido (Priority: P2)

A returning learner opens CompAI after a new version was deployed. The new service worker installs and activates without the learner hunting for a refresh. Every persisted setting, language configuration, and Second Brain record in `localStorage` survives the update untouched. The activation reload clears the in-memory Drive session and API key, so the learner reconnects and re-enters the key; the interface does not claim otherwise.

**Why this priority**: An offline-first shell that never updates becomes stale. Correct update behaviour is what makes the cache safe to rely on, but the guarantee must match what the browser and the chosen registration mode can actually preserve.

**Independent Test**: Load version A, write settings and a memory record to `localStorage`, deploy version B with a changed asset, reopen the app online, and verify the new version activates, persisted `localStorage` keys and values are unchanged, the in-memory Drive session and API key are cleared, the learner sees the new build, and Cache Storage contains only the new precache and no API entries.

**Acceptance Scenarios**:

1. **Given** an installed app running version A, **When** version B is deployed and the app is opened online, **Then** the new service worker installs, activates without a manual "clear site data" step, and the app serves version B by the next launch or by one automatic reload.
2. **Given** version A stored settings and memory in `localStorage`, **When** version B activates, **Then** every persisted key and value is unchanged and the app rehydrates the same target language, UI locale, persisted `baseUrl`, `model`, `timeoutMs`, `googleClientId`, and memory record. The in-memory Drive session and API key are cleared.
3. **Given** version B activates, **When** the update completes, **Then** outdated precache entries are removed, the cache does not accumulate one full copy of the shell per release, and no learner data is written into Cache Storage.
4. **Given** an in-flight lesson or an unsaved settings draft when activation triggers a reload, **When** the reload happens, **Then** persisted `localStorage` state is intact; unsaved in-memory input may be lost, and no user-facing string, update prompt, or documentation may claim it is preserved.
5. **Given** two tabs of the app are open during an update, **When** the new worker activates, **Then** each tab may require one reload and must not be left permanently unable to load the current shell. The app does not claim seamless convergence without a reload.
6. **Given** the device is offline when the browser checks for an update, **When** the check fails, **Then** the current version keeps working, no error dialog is shown for the routine check, and the next online launch retries.
7. **Given** the new worker fails to install or its precache download is interrupted, **When** the install fails, **Then** the previous working cache remains active and the app stays usable.

---

### User Story 5 - Verificar el empaquetado antes de publicar (Priority: P2)

A maintainer runs the test suite before a deploy. A single deterministic validation suite fails with a precise message if the manifest is malformed, an icon is missing or the wrong size, a required header disappears, the SPA fallback is altered, or the model/Drive cache exclusion is weakened.

**Why this priority**: These are static files that no component test exercises. Without a packaging test, a broken manifest or a permissive header change can reach production while every application test stays green.

**Independent Test**: Run `pnpm test:run` after applying each of six seeded defects one at a time: corrupt the manifest, delete an icon, declare the wrong icon size, remove a security header, alter the redirect rule, and add `'unsafe-eval'` to the CSP. Verify one targeted failure per mutation. Restore each file and verify the suite returns green without network access.

**Acceptance Scenarios**:

1. **Given** the shipped `public/manifest.webmanifest`, **When** the packaging test parses it, **Then** it is valid JSON and contains every required field with the required types and values, including `display`, `start_url`, `scope`, `id`, `background_color`, `theme_color`, `name`, `short_name`, and the icon set.
2. **Given** every PNG icon `src` in the manifest, **When** the test resolves it under `public/`, **Then** the file exists, is non-empty, matches its declared MIME type, and its IHDR width and height equal the declared `sizes`; the SVG entry is valid XML with `sizes: "any"`.
3. **Given** the maskable icon entries, **When** the test inspects them, **Then** at least one 192-pixel and one 512-pixel icon declare `purpose: "maskable"` and reference existing files.
4. **Given** a missing icon file, a wrong declared size, a malformed manifest, or a missing required field, **When** the test runs, **Then** it fails and names the offending file and field or path.
5. **Given** `public/_redirects`, **When** the test reads it, **Then** it contains the SPA fallback `/* /index.html 200` with no 301/302 rule.
6. **Given** `public/_headers`, **When** the test reads it, **Then** the required security headers are present, the CSP is parsed into a directive map, `connect-src` names the Google origins plus `https:`, and the policy contains no `'unsafe-eval'`, wildcard script source, or `'unsafe-inline'` in `script-src`.
7. **Given** `index.html`, **When** the test parses it, **Then** the manifest link, theme-color meta, apple-touch-icon link, and exactly one non-blocking Google Identity Services script tag are present.
8. **Given** the PWA build configuration, **When** the test inspects it, **Then** the strategy is `generateSW`, `registerType` is `autoUpdate`, `injectRegister` is `script-defer`, the output filename is `sw.js`, runtime caching is empty, and `navigateFallbackDenylist` covers `/api/`, `/v1/`, `/oauth`, and `/drive/`.
9. **Given** the packaging test suite, **When** it runs in CI or locally, **Then** it performs no network request, reads only repository files, and does not depend on the runner's time zone.

---

### Edge Cases

Boundary and failure cases that MUST be handled deterministically, without a blank screen, an unhandled rejection, a cached secret, or a destructive update:

- **Installed PWA launched with the network down**: the shell loads from precache; Drive and model calls show the existing translated errors; no fake success is rendered.
- **First-ever visit with the network down**: the browser cannot load the app; the platform offline page is acceptable because no shell was ever cached. No user-facing string may indicate offline availability before the first successful precache.
- **Service worker registered but the browser has evicted assets**: an online relaunch fetches missing shell files from the network; an offline relaunch shows the browser offline page rather than a partially rendered shell with uncaught import failures.
- **Unknown path `/wiki` offline**: the precached shell is returned and the app boots to its default view; the path is not mapped to a view, and the service worker does not return 404.
- **Same-origin `/api/`, `/v1/`, `/oauth`, or `/drive/` request**: no navigation fallback HTML and no runtime cache entry.
- **Cross-origin Google Drive, OAuth, or model endpoint request**: never precached, never runtime-cached, never satisfied from cache, regardless of HTTP method.
- **Drive OAuth popup opened**: `Cross-Origin-Opener-Policy: same-origin-allow-popups` keeps the opener relationship. Google may assert its own COOP policy; if it severs the popup, no fallback flow is specified.
- **Google Identity Services script blocked or failed**: the existing translated `gisNotLoaded` path renders; the page does not go blank.
- **CSP too strict for the learner's endpoint**: the request is rejected, the app remains navigable, and the learner sees the existing endpoint failure message for the operation. The policy is not loosened at runtime.
- **CSP too permissive**: `'unsafe-eval'`, wildcard script sources, and `data:` scripts are rejected by the packaging test.
- **Manifest references an icon that was renamed or deleted**: the packaging test fails.
- **Icon declared 512 but exported at another size**: the PNG IHDR check fails.
- **Maskable icon with a transparent background or glyph outside the safe zone**: the manual icon review rejects it; the packaging test verifies only that the maskable purpose and file exist.
- **Manifest and `theme-color` disagree**: the packaging test asserts equality.
- **Two manifests emitted (hand-authored plus plugin-generated)**: the packaging test asserts one root manifest and no duplicate link.
- **Service worker update with a changed hashed chunk**: the new precache includes every chunk matched by the glob; an open tab may need one reload.
- **Service worker update with `localStorage` populated**: the service worker performs no writes to `localStorage`; persisted keys and values are unchanged.
- **Service worker update with an unsaved draft**: persisted state survives; unsaved in-memory fields may be lost on the automatic reload, and no user-facing string claims otherwise.
- **Storage disabled or over quota**: existing application behaviour applies; the service worker does not proxy or replace storage. `localStorage` may be evicted, and Drive remains the source of truth.
- **Two tabs during activation**: each may need one reload; no tab is left permanently unable to load the current shell.
- **Update check fails offline**: the current version keeps working and the background check retries later without a modal error.
- **New worker install fails**: the old cache remains active and the app stays usable.
- **`_redirects` and existing assets**: existing assets take precedence; the catch-all applies only to unmatched paths. A missing path, including a missing file under `/assets/`, returns the shell with 200; this is an accepted limitation.
- **`/sw.js` cached long-term**: updates stall; the header contract requires revalidation.
- **Deploy at a subpath instead of the root**: out of scope; `start_url`, `scope`, icon paths, and redirects are root-relative and the deploy must use the domain root.
- **Secret accidentally copied into `dist`**: the packaging suite fails.
- **Browser without service worker support**: the app still loads as a normal website; no unhandled error is thrown.
- **Dev server**: the service worker is not enabled in development, so stale caches never mask local changes.

## Requirements *(mandatory)*

### Terminology

- **App shell**: the precached `index.html`, emitted JavaScript and CSS, web manifest, and icons rendered by the React application. It is not the `AppShell` component.
- **Precache**: the versioned Workbox cache of build artifacts. **Runtime cache**: the runtime cache, which is empty. **Cache Storage**: the browser API that holds both.
- **Endpoint**: the learner-configured OpenAI-compatible base URL (scheme, host, port, and path prefix). **Origin**: scheme, host, and port; the unit used by CSP.
- **Learner**: the person using CompAI. **Maintainer**: the person who builds and deploys the repository.
- **Unknown path**: a same-origin URL that is not a physical file and receives the SPA shell. It is not mapped to a view.

### Functional Requirements

#### A. Web app manifest and document metadata

- **FR-001**: The product MUST ship a hand-authored manifest at `public/manifest.webmanifest`, served at `/manifest.webmanifest`, and MUST NOT ship a second manifest emitted by the build tooling.
- **FR-002**: The manifest MUST be valid JSON with `id: "/"`, `start_url: "/"`, `scope: "/"`, and `display: "standalone"`.
- **FR-003**: The manifest MUST declare `name` and `short_name` as the brand name `CompAI`; brand names are proper nouns and MUST NOT be translated as interface copy.
- **FR-004**: The manifest MUST declare `background_color: "#f8fafc"` and `theme_color: "#863bff"`, consistent with the application's slate surfaces and violet brand mark.
- **FR-005**: The manifest MUST reference an `any` icon at `192x192` and at `512x512`, a `maskable` icon at `192x192` and at `512x512`, and a scalable SVG icon with `sizes: "any"`.
- **FR-006**: Every manifest icon `src` MUST be a root-absolute, same-origin path under `/icons/`, MUST resolve to an existing non-empty file in `public/icons/`, and MUST declare a `type` that matches the file signature.
- **FR-007**: PNG icons MUST have intrinsic pixel dimensions equal to their declared `sizes`; the 512-pixel icons MUST be exactly `512x512` and the 192-pixel icons exactly `192x192`.
- **FR-008**: The maskable icons MUST use an opaque full-bleed background and keep the glyph inside the central 80% safe zone so platform masks do not clip it or expose transparent corners. A maintainer MUST confirm this in the manual icon review.
- **FR-009**: The product MUST ship `/icons/apple-touch-icon.png` at `180x180` with an opaque background for iOS home-screen installation.
- **FR-010**: `index.html` MUST contain exactly one `<link rel="manifest" href="/manifest.webmanifest">` and exactly one `<meta name="theme-color">` whose value equals the manifest `theme_color`.
- **FR-011**: `index.html` MUST contain exactly one `<link rel="apple-touch-icon">` pointing to an existing file, and MUST keep the existing favicon link.
- **FR-012**: `index.html` MUST include exactly one non-blocking Google Identity Services loader: `<script src="https://accounts.google.com/gsi/client" async defer></script>`. The tag is absent in the current revision; this feature adds it. It MUST NOT be bundled, inlined, or replaced by a blocking loader. Feature 003 R1 decided the shell ships this tag.
- **FR-013**: The manifest and document metadata MUST NOT introduce translated interface strings; they carry only brand names, URLs, colours, and asset descriptions that are not user-facing prose.

#### B. Iconography and brand assets

- **FR-014**: The standard `192x192`, `512x512`, and SVG icons MUST reuse the path geometry and colours of `public/favicon.svg`, so the installed app and the browser tab show the same identity.
- **FR-015**: The PNG icons MUST be produced once during implementation from `public/favicon.svg` with an external rasterizer, and the PNGs MUST be committed. No runtime or build-time image dependency may be added.
- **FR-016**: The icon set MUST NOT contain learner data, environment values, text that requires translation, or third-party logos.
- **FR-017**: Icon file names and paths MUST be stable root-absolute URLs so the manifest, `index.html`, and the packaging test reference the same files.

#### C. Service worker and offline-first app shell

- **FR-018**: The build MUST use `vite-plugin-pwa` with `strategies: "generateSW"` and `registerType: "autoUpdate"`, registering the service worker automatically in the production build. Registration MUST be an external same-origin script (`injectRegister: "script-defer"`), never an inline script.
- **FR-019**: The precache MUST contain the build-emitted files matching the configured glob: `index.html`, JavaScript, CSS, web manifest, SVG and PNG icons, and, if present, self-hosted `woff`/`woff2` fonts. Files larger than the precache tool's size limit are excluded by that tool; the project currently emits none.
- **FR-020**: The precache glob MUST include emitted JavaScript chunks. Completeness of emitted chunks is checked in the manual post-build check, not by the repository-only suite.
- **FR-021**: Runtime caching MUST be empty. No `runtimeCaching` rule may cache Google Drive, Google OAuth2, Google Identity Services, or any OpenAI-compatible model endpoint, and no response from those hosts may be written to Cache Storage.
- **FR-022**: The navigation fallback MUST be `/index.html` so client navigations load the SPA shell offline.
- **FR-023**: `navigateFallbackDenylist` MUST exclude `/api/`, `/v1/`, `/oauth`, and `/drive/` from the navigation fallback.
- **FR-024**: The service worker MUST NOT intercept API traffic for caching even when a learner configures a same-origin path; the denylist is defense-in-depth and the absence of runtime caching is the primary boundary.
- **FR-025**: The service worker MUST NOT cache request bodies, authorization headers, tokens, API keys, learner memory, prompts, transcripts, or model responses.
- **FR-026**: Until the first install completes, requests are served from the network and no response is served from Cache Storage.
- **FR-027**: After precaching, a same-origin navigation MUST be satisfiable offline and MUST render the shell with the existing localStorage state. Unknown paths boot to the default view; they are not mapped to views.
- **FR-028**: Offline Drive and model calls MUST surface the existing typed errors: `GIS_NOT_LOADED` when the GIS global is unavailable, `NETWORK_ERROR` when a request fails. The service worker MUST NOT synthesize a success, a stale response, or an empty payload.
- **FR-029**: The service worker MUST be enabled only for production builds; development MUST NOT register or serve a stale worker that masks local changes.
- **FR-030**: PWA options MUST be exported from a dependency-free `src/config/pwaOptions.ts` consumed by both `vite.config.ts` and the packaging test. The test MUST be able to assert the strategy, registration type, output filename, empty runtime caching, fallback path, and denylist without building or starting a server, and MUST NOT import `vite.config.ts`.
- **FR-031**: The two fallback layers MUST remain distinct in behaviour and documentation: the host rewrite serves cold or uncontrolled clients; the service worker navigation fallback serves installed clients. `_headers` cache rules are rollout hygiene and MUST NOT be described as the installed-client update mechanism.

#### D. Cloudflare Pages static packaging

- **FR-032**: The repository MUST ship `public/_redirects` containing the SPA fallback `/* /index.html 200` as the only rewrite rule. The rule MUST be a 200 rewrite, not a 301 or 302.
- **FR-033**: Existing static assets, the manifest, the service worker, and icon files MUST still be served as themselves; only unmatched requests may receive the SPA shell. URL paths are not mapped to views: the app always boots to its default view.
- **FR-034**: The repository MUST ship `public/_headers` containing `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()` for all paths.
- **FR-035**: `_headers` MUST contain `Cross-Origin-Opener-Policy: same-origin-allow-popups` so the Google authorization popup can communicate with the opener.
- **FR-036**: `_headers` MUST contain a Content-Security-Policy with `default-src 'self'`, `base-uri 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `form-action 'self'`, `style-src 'self'`, `worker-src 'self'`, and `manifest-src 'self'`.
- **FR-037**: The CSP `script-src` MUST allow only `'self'` and `https://accounts.google.com`, and MUST NOT contain `'unsafe-eval'`, `'unsafe-inline'`, `data:`, `blob:`, or a wildcard source.
- **FR-038**: The CSP `frame-src` MUST allow `https://accounts.google.com` so Google Identity Services can render its authorization frame.
- **FR-039**: The CSP `connect-src` MUST allow `'self'`, `https://accounts.google.com`, `https://www.googleapis.com`, `https://oauth2.googleapis.com`, `https://content.googleapis.com`, general learner-configured `https:` endpoints, and loopback HTTP endpoints (`http://localhost:*`, `http://127.0.0.1:*`).
- **FR-040**: The CSP `img-src` MUST be `'self' data: https://*.googleusercontent.com`; `font-src` MUST be `'self' data:`. Neither may allow script execution.
- **FR-041**: The CSP MUST NOT include `upgrade-insecure-requests`, because it would rewrite intentional loopback HTTP model endpoints and break local providers.
- **FR-042**: `_headers` MUST set `Cache-Control: no-cache` for `/`, `/index.html`, `/sw.js`, `/registerSW.js`, and `/manifest.webmanifest`; long-lived immutable caching for hashed `/assets/*`; and `Cache-Control: public, max-age=86400` for `/icons/*` and `/favicon.svg`.
- **FR-043**: The production build MUST be a static `dist/` directory produced by `pnpm build`, containing `index.html`, `/manifest.webmanifest`, `/sw.js` (the pinned output filename), `/registerSW.js` when emitted, `/icons/*`, `/assets/*`, `_headers`, and `_redirects`.
- **FR-044**: The build MUST NOT require a server runtime, an edge function, a Cloudflare Worker, a database, or a secret at build time; deployment remains a zero-backend static upload.
- **FR-045**: The emitted bundle MUST NOT contain `.env*` contents, `*.pem` files, `client_secret*` values, `sk-` API keys, OAuth tokens, Google client secrets, local connection configuration, or learner data.
- **FR-046**: The app MUST be deployable at the domain root; subpath deployment is out of scope, and the manifest, scope, icon paths, and fallback MUST remain root-relative.

#### E. Update lifecycle and persisted state

- **FR-047**: `registerType: "autoUpdate"` MUST cause a deployed new version to install and activate without a manual cache-clearing step.
- **FR-048**: The generated service worker MUST call `skipWaiting` and `clientsClaim` so a waiting worker does not stall on a closed-tab condition, and activation MUST take control of open clients on their next navigation or reload.
- **FR-049**: Activation MUST delete outdated precaches (`cleanupOutdatedCaches`) and MUST NOT delete, rewrite, or namespace `localStorage` keys. Persisted-schema migration remains application-owned and is not performed by the service worker.
- **FR-050**: The update process MUST perform no writes to `localStorage`. The activation reload clears the in-memory Drive session and API key; this is expected and MUST NOT be described as preserving them.
- **FR-051**: Cache cleanup MUST be limited to caches whose names start with `workbox-precache-`; it MUST NOT touch unrelated origin caches or storage.
- **FR-052**: An update MUST NOT duplicate a memory record or mark a sync as completed when it was not. An activation reload clears the in-memory Drive session and API key.
- **FR-053**: If the new worker fails to install or its precache download fails, the previous active worker and cache MUST remain in service and the app MUST stay usable.
- **FR-054**: If an offline update check fails, the current version MUST continue to work, no modal error MUST be raised for the routine check, and the next online launch MUST retry.
- **FR-055**: If activation reloads an open page, no user-facing string, update prompt, install hint, or documentation may state that unsaved in-memory form state is preserved.
- **FR-056**: Open tabs MAY require one reload after activation. The app MUST NOT claim seamless multi-tab convergence without a reload.

#### F. Packaging validation

- **FR-057**: The product MUST provide `src/config/pwaManifest.test.ts` as a Vitest suite that validates the manifest, icons, `_headers`, `_redirects`, `index.html`, and `pwaOptions`. It MUST read text with `?raw` imports and PNG bytes with `node:fs` resolved from `process.cwd()`. It MUST NOT import `vite.config.ts`. The only TypeScript configuration change is adding `"node"` to the `types` array in `tsconfig.app.json`; no other tsconfig or shared test-setup change is required.
- **FR-058**: The manifest test MUST parse the manifest as JSON, assert every required field and exact value from this specification, and fail with the offending field path.
- **FR-059**: The icon test MUST resolve every manifest `src` against `public/`, assert the file exists and is non-empty, assert the declared type matches the file signature, and for PNG files read the IHDR chunk (byte offset 16) to assert intrinsic width and height. The SVG entry MUST be valid XML with `sizes: "any"`.
- **FR-060**: The icon test MUST assert that at least one `192x192` and one `512x512` entry declare `purpose: "maskable"` and that the apple-touch-icon target exists at `180x180`.
- **FR-061**: The `_redirects` test MUST assert the single SPA fallback line and reject a 301/302 variant.
- **FR-062**: The `_headers` test MUST parse the CSP into a directive map (`;` and whitespace splitting), assert the directives defined by FR-036–FR-041 and the normative header contract, assert the Google origins and `https:` endpoint allowance, and assert the absence of `'unsafe-eval'`, wildcard script sources, and `'unsafe-inline'` in `script-src`.
- **FR-063**: The `index.html` test MUST assert the manifest link, theme-color equality with the manifest, apple-touch-icon, and exactly one GIS script tag carrying `async` and `defer`.
- **FR-064**: The `pwaOptions` test MUST assert `generateSW`, `autoUpdate`, `script-defer` registration, output filename `sw.js`, an empty runtime cache, the `/index.html` navigation fallback, and the denylist prefixes `/api/`, `/v1/`, `/oauth`, and `/drive/`.
- **FR-065**: Every packaging assertion MUST fail with a message that names the file, field, icon path, or directive that is wrong.
- **FR-066**: The packaging tests MUST read repository files only, MUST NOT use the network, a browser, a real service worker, or a live Cloudflare deployment, and MUST NOT depend on the runner's time zone.
- **FR-067**: The packaging suite MUST be included in the normal `pnpm test:run` command so a broken manifest or header fails the Definition of Done.

#### G. Internationalization, verification, and pipeline

- **FR-068**: The feature MUST NOT add user-facing copy. Offline status reuses the existing `drive.status.offline` key. No update prompt, install hint, or new banner is introduced.
- **FR-069**: The pipeline MUST remain the existing one: `pnpm test:run`, `pnpm tsc --noEmit`, and `pnpm oxlint` all exit with code `0`, and `pnpm build` exits with code `0`.
- **FR-070**: The feature MUST NOT introduce a backend, analytics upload, telemetry beacon, push subscription, background sync, periodic sync, or any first-party endpoint.
- **FR-071**: The feature MUST preserve Features 001–005 behaviour: memory schema, Drive file naming, prompt compilation, locale switching, telemetry, export, and typed model errors, except for the explicit offline-service-worker and GIS-tag amendments recorded in Assumptions.
- **FR-072**: Manual deployment configuration (Cloudflare account, custom domain, DNS, OAuth client provisioning) is out of scope; the repository MUST provide the files and build contract that make deployment possible.
- **FR-073**: A manual post-deploy checklist in the Verification Plan MUST be executed and recorded for each production release. It is a release step, not a CI gate.
- **FR-074**: The manual verification MUST use the reference profiles defined in the Verification Plan and the six seeded-defect mutation set, not ad-hoc criteria.

### Normative Technical Contracts

These contracts are normative because the hosting files are static and cannot be corrected at runtime. A violation fails the verification gate. This feature MUST NOT add support beyond the minimum described here.

#### Web app manifest (`public/manifest.webmanifest`)

```json
{
  "id": "/",
  "name": "CompAI",
  "short_name": "CompAI",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "background_color": "#f8fafc",
  "theme_color": "#863bff",
  "icons": [
    {
      "src": "/icons/icon-192.png",
      "sizes": "192x192",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/icons/icon-512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/icons/maskable-192.png",
      "sizes": "192x192",
      "type": "image/png",
      "purpose": "maskable"
    },
    {
      "src": "/icons/maskable-512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "maskable"
    },
    {
      "src": "/icons/icon.svg",
      "sizes": "any",
      "type": "image/svg+xml",
      "purpose": "any"
    }
  ]
}
```

Additional required asset:

| Path | Size | Purpose |
|---|---|---|
| `public/icons/apple-touch-icon.png` | `180x180` | Opaque iOS home-screen icon, linked from `index.html` |

The manifest MUST NOT include `description`, `lang`, `dir`, `shortcuts`, `screenshots`, `share_target`, `file_handlers`, or `protocol_handlers` in this feature.

#### Document head (`index.html`)

The document head MUST contain, in addition to the existing charset, favicon, viewport, and title:

```html
<link rel="manifest" href="/manifest.webmanifest" />
<meta name="theme-color" content="#863bff" />
<link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />
```

The Google Identity Services loader MUST be non-blocking. It is absent today and this feature adds it:

```html
<script src="https://accounts.google.com/gsi/client" async defer></script>
```

The manifest, theme-color, and apple-touch-icon tags MUST appear before the GIS script. The GIS script MUST NOT gain `type="module"`, bundling, or a synchronous wrapper.

#### PWA build configuration (`vite.config.ts` and `src/config/pwaOptions.ts`)

```ts
// src/config/pwaOptions.ts
export const pwaOptions = {
  strategies: 'generateSW',
  registerType: 'autoUpdate',
  injectRegister: 'script-defer',
  manifest: false,
  filename: 'sw.js',
  workbox: {
    globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff,woff2}'],
    navigateFallback: '/index.html',
    navigateFallbackDenylist: [
      /^\/api\//,
      /^\/v1\//,
      /^\/oauth/,
      /^\/drive\//,
    ],
    runtimeCaching: [],
    cleanupOutdatedCaches: true,
    clientsClaim: true,
    skipWaiting: true,
  },
  devOptions: { enabled: false },
} as const
```

Notes:

- `vite.config.ts` imports `pwaOptions` and passes it to `VitePWA`.
- `manifest: false` is required because the hand-authored `public/manifest.webmanifest` is the single source of truth.
- `injectRegister: 'script-defer'` emits an external same-origin `/registerSW.js`; no inline registration is allowed under the CSP.
- `runtimeCaching` MUST remain an empty array. No Google or model host may appear in any cache rule.
- The denylist patterns are matched against same-origin request paths. Cross-origin API traffic is never cached because no runtime cache rule exists.
- The packaging test imports `pwaOptions` directly and MUST NOT import `vite.config.ts`.
- Installing `vite-plugin-pwa` MUST use `pnpm` and MUST NOT introduce a second package manager or a competing PWA plugin.

#### Cloudflare Pages redirects (`public/_redirects`)

```text
/* /index.html 200
```

The file MUST contain this single rewrite rule and no 301/302 fallback. Existing assets take precedence. Missing paths, including missing files under `/assets/`, are not promised a 404.

#### Cloudflare Pages headers (`public/_headers`)

```text
/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Cross-Origin-Opener-Policy: same-origin-allow-popups
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' https://accounts.google.com; style-src 'self'; img-src 'self' data: https://*.googleusercontent.com; font-src 'self' data:; connect-src 'self' https://accounts.google.com https://www.googleapis.com https://oauth2.googleapis.com https://content.googleapis.com https: http://localhost:* http://127.0.0.1:*; frame-src https://accounts.google.com; worker-src 'self'; manifest-src 'self'

/
  Cache-Control: no-cache

/index.html
  Cache-Control: no-cache

/sw.js
  Cache-Control: no-cache

/registerSW.js
  Cache-Control: no-cache

/manifest.webmanifest
  Cache-Control: no-cache

/icons/*
  Cache-Control: public, max-age=86400

/favicon.svg
  Cache-Control: public, max-age=86400

/assets/*
  Cache-Control: public, max-age=31536000, immutable
```

The policy MUST NOT contain `'unsafe-eval'`, `'unsafe-inline'` in `script-src`, `data:` or `blob:` in `script-src`, `script-src *`, `default-src *`, or `upgrade-insecure-requests`.

#### Packaging validation suite (`src/config/pwaManifest.test.ts`)

The suite MUST assert at minimum:

| Area | Required assertions |
|---|---|
| Manifest JSON | Parses without error; exact `id`, `name`, `short_name`, `start_url`, `scope`, `display`, `background_color`, `theme_color`; required icon set |
| Manifest icons | Every PNG `src` exists under `public/`, is non-empty, type matches the file signature; IHDR dimensions equal `sizes`; at least one `192x192` and one `512x512` maskable entry; SVG entry is valid XML with `sizes: "any"` |
| Apple touch icon | `public/icons/apple-touch-icon.png` exists at `180x180` and is linked from `index.html` |
| Redirects | Exact `/* /index.html 200` line; no 301/302 fallback |
| Headers | Required security headers; CSP parsed into a directive map matching FR-036–FR-041; no `'unsafe-eval'`, wildcard script, `'unsafe-inline'` in `script-src`, or `upgrade-insecure-requests`; cache rules for `/`, `/index.html`, `/sw.js`, `/registerSW.js`, `/manifest.webmanifest`, `/icons/*`, `/favicon.svg`, `/assets/*` |
| Document head | One manifest link, theme-color equal to manifest, one apple-touch-icon, exactly one GIS script with `async` and `defer` |
| PWA options | `generateSW`, `autoUpdate`, `script-defer`, `sw.js`, empty runtime cache, `/index.html` fallback, denylist `/api/`, `/v1/`, `/oauth`, `/drive/` |

Failure messages MUST name the file and the missing or incorrect field, path, size, or directive.

### Key Entities

- **Manifest descriptor**: The root-scoped installable-app metadata (identity, start URL, scope, display mode, colours, icon list). It is static and language-neutral.
- **Icon asset**: A raster or vector brand image with a declared size, MIME type, purpose (`any` or `maskable`), and a stable same-origin path.
- **App shell**: The precached `index.html`, emitted JavaScript and CSS, manifest, and icons rendered by the React application.
- **Precache**: The versioned set of self-origin build artifacts cached by the service worker. It contains no learner data and no API response.
- **Runtime cache**: The runtime request cache. It is empty in this feature.
- **Service worker version**: The generated worker and its precache manifest; replacing it is the unit of update.
- **Deployment header set**: The per-path HTTP response headers applied by the static host, including the security and cache policy.
- **SPA fallback rule**: The `_redirects` rule `/* /index.html 200` that returns the shell for unmatched paths. It has status 200, target `/index.html`, no exclusions, and no path-to-view mapping.

### Verification Plan

#### Automated gate (required for every change)

- `pnpm test:run`: the packaging suite plus all existing unit and component tests.
- `pnpm tsc --noEmit`: zero TypeScript errors.
- `pnpm oxlint`: zero lint findings.
- `pnpm build`: exit code `0`; the build emits the deployment artifacts listed in FR-043.

The packaging suite is deterministic, repository-only, network-free, browser-free, and independent of the runner's time zone.

#### Manual post-deploy checklist (required for every production release)

Reference profiles: desktop Chrome or Edge latest; Android Chrome latest; iOS Safari latest. Offline mode is simulated with the browser's network-disabled setting. "Interactive" means the shell is painted and the first input handler is attached. Broadband means at least 10 Mbps.

1. `dist/` contains `index.html`, `manifest.webmanifest`, `sw.js`, `registerSW.js` when emitted, `icons/*`, `_headers`, and `_redirects`; a secret scan matches none of the FR-045 patterns.
2. `/` returns HTML; `/manifest.webmanifest` is parsed as JSON/manifest; `/sw.js` and `/registerSW.js` return JavaScript; `/icons/icon-192.png` returns PNG; hashed `/assets/*` return their emitted types.
3. An existing asset returns its bytes; an unknown path returns the shell with 200 and boots to the default view.
4. Response headers contain the FR-034 and FR-035 values; the CSP matches FR-036–FR-041.
5. Install eligibility passes, the app launches standalone, and the splash uses the manifest colours.
6. Offline launch renders the interactive shell from precache; Drive and model actions show `GIS_NOT_LOADED` or `NETWORK_ERROR` as appropriate.
7. The learner's OAuth client lists the deployment origin; Google authorization and a Drive save/load round-trip produce zero CSP violations.
8. A model connection test and one lesson succeed against an HTTPS endpoint and against `http://localhost:11434/v1`.
9. Two tabs open across a release both reach the new version by the second launch; persisted `localStorage` values are unchanged; the Drive session and API key are cleared.
10. After the traffic above, Cache Storage contains only Workbox precache entries and no API response or learner record.
11. Maskable safe zone and Apple icon opacity pass the manual icon review.
12. Rollback: redeploy the previous commit. Installed clients update on a later launch. Do not delete `/sw.js` from any deployment.

#### Seeded-defect mutation set

Apply one at a time and confirm a targeted failure: corrupt manifest JSON; delete `public/icons/icon-192.png`; change a declared icon size; remove `X-Content-Type-Options`; change `_redirects` to a 302; add `'unsafe-eval'` to `script-src`.

## Alternatives Considered

| Decision | Chosen | Rejected alternative | Why rejected / residual cost |
|---|---|---|---|
| Update mode | `registerType: "autoUpdate"` | `registerType: "prompt"` | The brief requires autoUpdate. Residual: the activation reload clears the in-memory Drive session and API key; documented in US4 and Risks. |
| Worker generation | `generateSW` | `injectManifest` or a hand-written worker | The brief requires generateSW; least configuration and no custom Workbox code. Residual: less control over caching internals. |
| Static host | Cloudflare Pages | Netlify, Vercel, GitHub Pages | The brief requires Cloudflare Pages. Residual: host-specific `_headers` and `_redirects` semantics; the static files are otherwise portable. |
| Manifest source | Hand-authored `public/manifest.webmanifest` | `manifest: true` generation in `vite-plugin-pwa` | One source of truth for identity, colours, and icon paths; no duplicate manifest. Residual: manual parity with the build. |
| GIS loading | Eager non-blocking `<script>` in `index.html` | On-demand script injection on first authorization | The brief requires preserving the non-blocking loader, and Feature 003 R1 decided the shell ships it. Residual: a third-party request on first load; recorded in Risks. |
| CSP delivery | Static `_headers` | `<meta>` CSP or per-response nonces | The whole origin needs one policy, including the service worker and manifest. Residual: a policy change requires a new deploy. |

## Risks & Mitigations

| Risk | Trigger | Impact | Mitigation | Residual risk |
|---|---|---|---|---|
| Compromised service worker | Malicious or corrupted `sw.js` | Controls same-origin requests for installed clients | Precaching only; empty runtime cache; no learner or API data in Cache Storage; static-host access control | A compromised deploy can still serve malicious shell code until the next update |
| Deploy skew of hashed chunks | Old tab requests a chunk removed by a new deployment | Module load failure or white screen | Full precache of emitted chunks; one reload accepted; rollback by redeploy | An open tab may need a manual reload |
| Update reload clears credentials | Auto-update activation while connected | Drive session and API key are lost | Documented in US4/FR-050; learner reconnects and re-enters the key | Repeated reconnection after each update |
| Per-learner OAuth origin | Learner's client does not list the deployment origin | `origin_mismatch`; Drive unavailable | Deployment checklist names the prerequisite; preview origins documented as distinct | Every learner must configure their own client |
| Storage eviction | Browser or OS quota pressure | Local working copy lost | Drive remains the source of truth; service worker never writes `localStorage` | WebKit may evict script-writable storage |
| Header regression | `_headers` edited without review | Weakened CSP or stalled updates | Packaging suite parses headers and CSP; manual header dump | Host-level overrides outside the repository |
| GIS availability / third-party load | Google script blocked or slow | Drive authorization unavailable; first load contacts Google | Existing `GIS_NOT_LOADED` error path; non-blocking tag | Google outage or policy change |
| Loopback SSRF and `connect-src https:` | Injected script reaches loopback or arbitrary HTTPS | Local services or data exposed | No inline or eval scripts; CSP parser test; loopback restricted to localhost/127.0.0.1; BYO endpoints use HTTPS | A DOM injection remains high impact; CSP is not a substitute for output encoding |

## Out of Scope

- Push notifications, background sync, periodic background sync, and Web Share Target.
- Offline write queues for Drive or model calls; offline API calls fail with the existing translated errors.
- Caching, mirroring, or replaying learner data outside the existing `localStorage` and Drive mechanisms.
- App-store packaging, native wrappers, and desktop installers.
- Custom Cloudflare Workers, Pages Functions, edge middleware, or any first-party backend.
- Manifest screenshots, shortcuts, file handlers, protocol handlers, and share targets.
- Subpath deployment and runtime-configurable base paths.
- Actual DNS, domain, account, and secret provisioning for Cloudflare Pages.
- Per-learner Google OAuth client provisioning and authorized-origin registration.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The production URL is HTTPS; the manifest declares standalone display, root `start_url` and `scope`, and the required 192/512 `any` and `maskable` icons. Install prompt visibility is browser-controlled and is checked in the manual checklist, not timed.
- **SC-002**: After one successful online load, an installed app renders an interactive shell offline within 2 seconds on the reference Android profile, with 100% of shell assets served from the precache. Manual.
- **SC-003**: 100% of tested unknown paths return HTTP 200 with the app shell on a cold request; the app boots to its default view; 0 existing static assets are rewritten to HTML.
- **SC-004**: The manual checklist records 0 CSP violations for Google authorization, Drive save/load, and the model connection test on the deployed origin.
- **SC-005**: Returning online clients reach the new version by their second launch; the service worker performs 0 writes to persisted `localStorage`; in-memory credentials are excluded from this guarantee.
- **SC-006**: After sign-in, Drive sync, and one lesson, Cache Storage contains 0 API responses and 0 learner records. Manual.
- **SC-007**: The packaging suite fails for each of the six seeded defects when applied manually, and the results are recorded.
- **SC-008**: `pnpm build` exits with code 0 and the resulting `dist/` contains every required deployment artifact with no secret material.
- **SC-009**: The full verification gate passes with 0 failing tests, 0 TypeScript errors, and 0 lint findings.
- **SC-010**: A repeat online visit serves the shell from precache and reaches interactivity within 1 second on the reference desktop profile. Manual.

## Assumptions

- Features 001–005 are complete and provide the application shell, stores, Drive integration, model client, and locales that this feature packages. This specification reverses the offline-service-worker exclusion in Features 004 and 005 and implements the GIS document tag decided in Feature 003 R1. No memory, prompt, Drive, or model contract is redefined.
- This specification complies with `.specify/memory/constitution.md` Principles I–V.
- The site is deployed over HTTPS at the root of a Cloudflare Pages domain or custom domain; subpath hosting and a configurable `base` are out of scope.
- `theme_color` is the brand violet `#863bff` and `background_color` is the slate page colour `#f8fafc`, matching the existing favicon and Tailwind slate surfaces.
- The installed icon artwork is a full-bleed slate surface (`#0f172a`) derived from `public/favicon.svg`; maskable variants keep the mark inside the 80% safe zone. `public/icons.svg` is an unrelated legacy sprite and is not overwritten.
- Manifest `name`/`short_name` are brand proper nouns and are not localized; no translated prose is added to the manifest.
- The Google Identity Services tag was decided by Feature 003 R1 but never added. This feature adds it with `async` and `defer`. It causes a third-party request on first load; see Risks.
- The spec does not rely on `style-src 'unsafe-inline'`. GIS renders its button in its own frame, and the app ships no inline style requirement.
- Each learner supplies `googleClientId` and MUST add the deployment origin, and any preview origin, to that client's authorized JavaScript origins. The repository does not provision OAuth clients.
- Because the learner chooses an arbitrary OpenAI-compatible `baseUrl`, `connect-src` cannot enumerate model origins. It allows all `https:` origins plus loopback HTTP. Plain-HTTP endpoints on a LAN IP are not supported without HTTPS or a loopback tunnel; this is a deliberate security tradeoff recorded in Risks.
- `Cross-Origin-Opener-Policy: same-origin-allow-popups` permits the opener relationship; Google must also permit it. If Google changes its policy, the authorization flow may be severed; no fallback is specified.
- Cloudflare Pages serves existing assets before `_redirects`; unmatched paths, including missing files under `/assets/`, receive the shell with 200.
- `localStorage` is origin-scoped and may be evicted by the browser. The service worker performs no writes to it. Drive is the durable source of truth; `localStorage` is a local working copy.
- An automatic update reload may discard unsaved in-memory form state and clears the in-memory Drive session and API key; only persisted `localStorage` state is guaranteed.
- `vite-plugin-pwa` and its Workbox range are pinned in the plan to a version compatible with the repository's Vite major. The existing Vite 6/8 drift is resolved or explicitly tracked in the plan's Constitution Check. `package.json` gains `packageManager` and an `engines.node` range before deployment.
- Development mode does not enable the service worker; offline behaviour is verified against a production build or preview.
- Cloudflare account setup, DNS, custom-domain TLS, CI credentials, and per-learner OAuth client registration are operational tasks outside the repository; the repository supplies the build contract and static configuration.

