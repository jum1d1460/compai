# Stage 7 — Style Critic Report

**Target**: `specs/006-pwa-shell-deployment/spec.md` (L1–464)
**Reviewer**: `egm-style`
**Baselines**: `AGENTS.md`, specs 001, 003, 004, 005, `.specify/memory/constitution.md`
**Date**: 2026-12-11

## Blockers

### 1. [Blocker] Self-contradictory copy requirement

- **Scope:** L243 (FR-069).
- **Finding:** The first sentence says the feature MUST NOT add user-facing copy; the second sentence specifies what to do "if implementation adds an offline status, update prompt, or install hint." A reader cannot tell whether such copy is prohibited, permitted, or required. Feature 004 already defines `drive.status.offline` (spec 004 L192, FR-013), so the conditional is also stale.
- **Fix:** Separate the two rules: either forbid new copy, or allow the listed surfaces with an explicit localization requirement.

### 2. [Blocker] The stated SPA fallback cannot produce the stated 404 behaviour

- **Scope:** L67, L201–202 (FR-033/FR-034), L285, L415–421.
- **Finding:** The normative `_redirects` contract is a single rule, `/* /index.html 200`. Cloudflare Pages serves existing files first and applies the catch-all to everything else; the rule cannot distinguish a navigation request from an asset request, and it does not return 404 for a missing `/assets/*` file. Therefore "only unmatched navigation requests may receive the SPA shell" and "a missing file under `/assets/` MUST return HTTP 404, not `index.html`" have no implementation under the normative file.
- **Fix:** Either add an explicit `/assets/* … 404` rule and drop "single rule," or remove FR-034 and US3 scenario 3.

### 3. [Blocker] FR-041 cannot be asserted "exactly" by FR-064

- **Scope:** L209 (FR-041), L238 (FR-064), L432.
- **Finding:** FR-064 requires the packaging test to assert "the exact CSP directives from FR-037 to FR-042," but FR-041 defines `img-src`/`font-src` only as "the data or remote sources required by the interface and Google avatar rendering," an open, non-enumerable set. The concrete header resolves this with a blanket `img-src 'self' data: https:`, which is materially broader than the FR wording. The test cannot satisfy both requirements.
- **Fix:** Enumerate the exact sources, or make the header block the single source of truth and change FR-064 accordingly.

### 4. [Blocker] SC-001 is browser-controlled, not implementation-controlled

- **Scope:** L263 (also L15, L25).
- **Finding:** "The install affordance appears within 5 seconds of a completed first load" depends on browser install-promotion heuristics (engagement, platform, policy), not on the shipped build. A compliant manifest and icon set can still produce no affordance, and there is no defined observation instrument or start event. This criterion cannot fail deterministically and is not attributable to the product.
- **Fix:** Reframe as eligibility criteria (manifest/icons/HTTPS) or as a `beforeinstallprompt` listener assertion without a time bound.

### 5. [Blocker] "The route renders" conflicts with Feature 004's no-routing scope

- **Scope:** L49 (US2 scenario 6), L57, L66; baseline `specs/004-bilingual-ui/spec.md` L179 (FR-003).
- **Finding:** Feature 004 explicitly places "deep-link routing, browser-history entries, and shareable view URLs" out of scope. Feature 006 requires an offline `/wiki` navigation where "the route renders" and says "deep links work on hard reload." The hosting layer can return `index.html`, but the application has no route-level renderer to render `/wiki`.
- **Fix:** Either 006 adds routing (which contradicts its own "minimum support" rule and FR-073) or the criterion must say "the SPA shell loads and the app boots to its default view; the path is not mapped to a specific view."

## Major

### 1. [Major] Verification strategy is undefined for four of five user stories

- **Scope:** L19, L40, L61, L84, L104, L242, L244–245.
- **Finding:** US1–US4's Independent Tests require a real browser, OS install, live Cloudflare deployment, real Google authorization, and a real model endpoint. FR-068 forbids the packaging tests from using a network, browser, live deployment, or time zone, and FR-070 defines the gate as local commands only. The spec never states which acceptance scenarios are manual release checks and which are automated.
- **Fix:** Add an explicit "manual release verification" section with pass/fail records, or add deterministic substitutes for the live checks.

### 2. [Major] "App shell" terminology is unstable

- **Scope:** L1, L17, L36, L44, L49, L124, L184, L201, L254, L257, L276.
- **Finding:** The document uses "app shell," "application shell," "SPA shell," "installed shell," and bare "shell" as if they were identical. Key Entities defines "App shell cache" but never defines the shell itself. Because acceptance criteria use different terms, an implementer may reasonably treat "SPA shell" as `index.html` only and "app shell" as HTML+JS+CSS+icons.
- **Fix:** Choose one canonical term and define its contents.

### 3. [Major] Cache terminology is unstable

- **Scope:** L38, L40, L44, L51, L90, L126, L148, L186, L224, L254, L268.
- **Finding:** "Service worker cache," "precache," "Cache Storage," "the cache," "runtime cache," and "App shell cache" are used as if interchangeable. FR-053's "entries owned by the app's precache" and SC-006's "Cache Storage" refer to different scopes.
- **Fix:** Define three terms once: the versioned precache, the runtime cache (empty), and the browser Cache Storage API, and use only those terms.

### 4. [Major] Actor drift and "sign in" imprecision

- **Scope:** L84 ("consumer"), L57/L100 ("maintainer"), L46–47, L57, L61, L70, L284 ("sign in").
- **Finding:** "Consumer of the app" is an undefined actor in an Independent Test; the rest of the document uses "learner." "Maintainer" is used but never defined; "operator" or "repository maintainer" would be clearer. Separately, Feature 003 defines an OAuth2 token request, not user authentication; the app does not verify identity or read a profile.
- **Fix:** Replace "sign in with Google" with "authorize Google Drive access" so the CSP popup/frame discussion and the error paths stay technically accurate.

### 5. [Major] The GIS-tag premise is false at the current revision

- **Scope:** L28, L281; repository `index.html` L4–8.
- **Finding:** US1 scenario 6 begins "Given `index.html` still loads Google Identity Services," but the current `index.html` contains no such script. FR-012 itself acknowledges the tag may be absent. The Given clause must describe the post-feature state, not a non-existent present state. The assumption that the script tag is "required by Feature 003" is also unsupported: Feature 003 requires an injectable identity boundary, not a static tag in `index.html`.

### 6. [Major] Acceptance scenarios use non-executable terms

- **Scope:** L19 ("the browser's installability audit"), L24 ("every icon … actual raster dimensions"), L61/L66 ("cold client," "cold browser"), L65 ("correct content type").
- **Finding:** No browser exposes a standard installability audit; Lighthouse/DevTools do, and the tool/version is unstated. The manifest requires an SVG icon, which has no intrinsic raster dimensions, so scenario 2 cannot be satisfied for every icon. "Cold client" and "cold browser" do not define cache, profile, or cookie state. "Correct content type" is not enumerated; only the manifest type is defined.
- **Fix:** Replace each with a named tool, a scoped asset type, a defined cache state, or an explicit list of media types.

### 7. [Major] CSP host references are not host names

- **Scope:** L69, L113.
- **Finding:** "The Google identity, Drive and OAuth hosts" and "Google identity and Drive hosts" are not precise. The exact origins are already listed in FR-040 (`https://accounts.google.com`, `https://www.googleapis.com`, `https://oauth2.googleapis.com`, `https://content.googleapis.com`). "Google identity" could mean GIS, the identity toolkit, or the accounts host.
- **Fix:** In a normative acceptance/test criterion, use the exact origins.

### 8. [Major] `no-cache` is conflated with deploy cadence

- **Scope:** L73.
- **Finding:** "Revalidated on every deploy (`no-cache` semantics)" is technically wrong: `Cache-Control: no-cache` requires revalidation on every use, not on every deploy. The failure mode is also ambiguous.
- **Fix:** State the header value and the required behaviour separately: `Cache-Control: no-cache` for `/index.html`, `/sw.js`, `/manifest.webmanifest`; `immutable` for hashed `/assets/*`.

### 9. [Major] Update-convergence criteria have no single observable bound

- **Scope:** L88, L92, L139, L143, L228, L229, L267.
- **Finding:** The document mixes "by the next launch or by one automatic reload" (L88), "eventually serves a consistent version" (L92), "either keeps the old worker until reload or recovers the new chunk" (L139), "recovery path" (L143), "permanently unable" (L228), "converge on a consistent version" (L229), and "by their second launch" (L267). "Eventually," "consistent," "permanently," "recovery path," and the either/or outcome have no defined event or bound, so none can fail deterministically.
- **Fix:** Choose one condition, e.g., "after the second navigation following activation, every open tab renders the current shell and all imported chunks resolve from the network or the current precache."

### 10. [Major] "MUST NOT claim" has no observable artifact

- **Scope:** L91, L125, L141, L228.
- **Finding:** "The implementation MUST NOT claim to preserve it" / "The app MUST NOT claim offline support" / "no success message claims otherwise" do not identify where the claim lives.
- **Fix:** If the intent is UI copy or documentation, say "no user-facing string, update prompt, install hint, or documentation may state …". Otherwise the requirement cannot be audited.

### 11. [Major] FR-008 has no automated failure mode and the spec admits it

- **Scope:** L167 (FR-008), L136.
- **Finding:** FR-008 requires an opaque full-bleed maskable icon and an 80% safe zone, but the edge case says "the packaging test verifies only that the maskable purpose and file exist" and that the icon is "rejected during review." "Review" is an undefined manual gate.
- **Fix:** Either add a deterministic check (alpha bounds and non-transparent pixel bounding box) or mark FR-008 as manual-only and remove it from claims that every normative sentence is covered by the gate.

### 12. [Major] Undefined verification mechanisms

- **Scope:** L146 ("post-deploy smoke check"), L150 ("the release is blocked").
- **Finding:** Neither mechanism appears in Requirements, Success Criteria, or the gate. An undefined check cannot catch a regression, and an undefined blocker cannot enforce a release rule.
- **Fix:** Add them as explicit requirements with an owner and pass/fail record, or remove the claims.

### 13. [Major] Subjective qualifiers appear inside normative requirements

- **Scope:** L160 ("competing manifest"), L176 ("faithful derivative"), L164 ("standard `any` icon"), L100 ("weakened"), L179 ("stable").
- **Finding:** Each is a pass/fail requirement whose outcome depends on an undefined adjective.
- **Fix:** Replace with observable predicates: "no other manifest file is emitted," "the icon reuses the same path geometry and colours as `public/favicon.svg`," "an icon with `purpose: "any"`," "the no-cache rule for model/Drive traffic is changed," and "the file name and URL do not change between releases."

### 14. [Major] Precache requirements contradict the normative glob

- **Scope:** L184 (FR-019), L389 (config).
- **Finding:** FR-019 requires the precache to contain "any self-hosted font or static asset emitted by the build," but the normative `globPatterns` is `**/*.{js,css,html,svg,png,ico,webmanifest}`, which excludes `.woff`, `.woff2`, `.ttf`, and `.otf`. An implementer following the config violates FR-019. "Any static asset" is also unbounded; decide whether `_headers`/`_redirects`, source maps, and other root files belong in the precache.
- **Fix:** Add font extensions to the glob or narrow FR-019.

### 15. [Major] "Ordinary online website" is not defined

- **Scope:** L191 (FR-026).
- **Finding:** The phrase has no observable meaning.
- **Fix:** State the required behaviour: "until the first install completes, requests are served from the network and no response is served from Cache Storage."

### 16. [Major] "Owned by the app's precache" is not defined

- **Scope:** L224 (FR-053).
- **Finding:** Cache ownership is only observable through cache names/prefixes.
- **Fix:** Specify the exact workbox precache name or prefix that cleanup may delete, and state that all other caches and storage are untouched.

### 17. [Major] MIME-type checks disagree across the spec

- **Scope:** L109, L235 (FR-061), L457.
- **Finding:** The acceptance scenario says "matches its declared MIME type"; FR-061 says "assert the MIME type matches"; the validation table says "type matches extension." These are three different checks. A file extension is not a MIME type.
- **Fix:** Use one criterion: the manifest `type` equals the media type detected from the file signature, with the extension allowed only as a secondary check.

### 18. [Major] The time-zone test requirement is self-contradictory

- **Scope:** L242 (FR-068).
- **Finding:** "MUST NOT use … a specific time zone" cannot be satisfied: a test process always runs in some time zone.
- **Fix:** Say "MUST NOT depend on the runner's time zone," and require an injected zone where a zone is needed.

### 19. [Major] "A service owned by CompAI" is vacuous

- **Scope:** L246 (FR-072).
- **Finding:** CompAI owns no service, so this clause cannot be tested or violated. The same sentence already names the concrete prohibitions (backend, analytics upload, telemetry beacon, push, background sync, periodic sync).
- **Fix:** Delete the vacuous clause or replace it with "any first-party endpoint."

### 20. [Major] SC-002 and SC-010 are not measurable as written

- **Scope:** L264 (SC-002), L272 (SC-010).
- **Finding:** "Mid-range mobile device," "interactive shell," and "broadband connection" are undefined, and neither criterion states a measurement method. A result cannot be reproduced across reviewers or CI.
- **Fix:** Define the reference device class, the definition of "interactive" (e.g., first input handler attached and shell painted), the network profile, and the measurement tool.

### 21. [Major] SC-007 references an undefined mutation check and a different defect set

- **Scope:** L269 (SC-007), L104.
- **Finding:** No requirement defines a "mutation check" or a seeded-defect set. The Independent Test seeds four mutations (corrupt manifest, delete icon, remove header, change redirect), while SC-007 names six (missing field, missing icon, wrong icon size, removed header, altered redirect, permissive CSP).
- **Fix:** Add the seeded-defect set to FR-059/FR-063–FR-066, or delete SC-007.

### 22. [Major] Normative header contains directives with no functional requirement

- **Scope:** L205–210 (FR-037–FR-042), L282, L432.
- **Finding:** The header block includes `form-action 'self'`, `worker-src 'self'`, `style-src 'self' 'unsafe-inline'`, and `Permissions-Policy`, but no FR defines `style-src`, `form-action`, `worker-src`, or `Permissions-Policy`. FR-064's "exact CSP directives from FR-037 to FR-042" therefore excludes them. `style-src 'unsafe-inline'` is justified only by an Assumption ("GIS needs inline styles"), and that claim is unverified and may be unnecessary if GIS renders in its own iframe.
- **Fix:** Add explicit FRs for each directive or remove them; do not introduce a CSP exception only in Assumptions.

### 23. [Major] "In a way that delays it" is unobservable

- **Scope:** L377.
- **Finding:** `meta` and `link` elements in the head do not block a later `async`/`defer` script, so the condition is either vacuous or requires a measurement the spec does not define.
- **Fix:** If the intent is ordering, say "the three tags MUST appear before the GIS script."

### 24. [Major] "Model endpoints remain reachable" is contradicted by the LAN limitation

- **Scope:** L57, L283.
- **Finding:** US3 says learner-configured model endpoints "remain reachable," but the Assumptions exclude plain-HTTP LAN IP endpoints without HTTPS or a loopback tunnel.
- **Fix:** Add the qualifier to the story or the success criterion so the promise and the limitation agree.

### 25. [Major] "Endpoint" is used for four different objects

- **Scope:** L57, L69, L71, L129, L132, L208, L283.
- **Finding:** "Endpoint" refers variously to the configured OpenAI-compatible `baseUrl`, a host/origin, an HTTP path prefix, and a loopback service. This matters because CSP `connect-src` governs origins, while the app config governs a base URL.
- **Fix:** Define "endpoint" once as the configured base URL (scheme + host + port + path prefix) and use "origin" or "host" for CSP sources.

## Nits

### 1. [Nit] Decorative and idiomatic phrasing in narrative sections

- **Scope:** L17 ("the visible outcome"), L36 ("on a train, a plane, or a flaky network"), L38 ("the core promise"), L59 ("worthless"), L80 ("hunting for a refresh"), L82 ("destroy"), L102 ("stays green"), L130 ("severed"), L137 ("flickers"), L152 ("never mask"), L283 ("deliberate security tradeoff").
- **Fix:** These add tone but no testable information; neutral statements would keep the rationale sections objective.

### 2. [Nit] Grammar and wordiness

- **Scope:** L23 ("plus one `maskable` icon …" attachment is ambiguous), L67 (two Given/When/Then scenarios combined with "and given"), L84 ("a settings and memory record"), L88 ("plus no API entries"), L214 ("at the root required by Cloudflare Pages"), L221 ("stall on a closed-tab condition"), L371 ("exactly non-blocking"), L464 ("the file and the missing or incorrect field, path, size, or directive" — the OR scope is unclear).
- **Fix:** Split or tighten each sentence.

### 3. [Nit] Redundant restatement

- **Scope:** L112/L200 (conflicting catch-all is impossible with a single-rule file), L133/L448 (CSP prohibitions repeated), L188/L391/L462 (the `/oauth` pattern already matches `/oauth2/`, so listing both implies two distinct rules are required), L25/L263 (installability restated in narrative and success criterion).
- **Fix:** Consolidate to one normative source and cross-reference it.

### 4. [Nit] Capitalization and formatting drift

- **Scope:** L1/L184/L306 ("Web App Manifest" vs "web app manifest"), L293/L298 ("Web Share Target" vs "share targets"), L36/L44 et al. ("local storage" vs `localStorage`), L15/L26/L357 ("home screen" vs "home-screen"), L186/L128 ("Google OAuth2" vs "OAuth"), L239/L377 ("GIS" used before the acronym is introduced).
- **Fix:** Standardize once.

### 5. [Nit] Minor precision defects

- **Scope:** L165 ("same-origin path" — an origin is not a property of a path), L170 (favicon retention is required but not asserted in the validation table), L213 (`dist` file paths are mixed with served URL paths and leading slashes are inconsistent), L223 ("byte-identical" — `localStorage` stores strings, not bytes), L226 ("remain in service"), L241 (OR list in the failure-message requirement), L255 ("replacing it" — the worker or the precache manifest?), L456 ("icons array non-empty" is weaker than the required icon set).
- **Fix:** Tighten the referents.

### 6. [Nit] Undefined terms in edge cases

- **Scope:** L93 ("routine background check"), L122 ("destructive update"), L132 ("silently loosened"), L134 ("reported as installable" — by whom?), L150 ("environment secret file"), L214 ("static upload" vs L285 "runs `pnpm build`"), L287 ("the interface must not promise more").
- **Fix:** Each needs a concrete artifact or observable state.

### 7. [Nit] Normative keyword casing is inconsistent

- **Scope:** L149 ("must"), L186 ("may"), L194 ("must"), L287 ("must").
- **Fix:** The document otherwise uses uppercase MUST/MAY as normative keywords. Standardize so lowercase "must" is not mistaken for prose.

### 8. [Nit] Title overstates scope

- **Scope:** L1 ("Production Deployment") vs L248 (FR-074) and L300.
- **Finding:** The feature supplies packaging files and a build contract; account/DNS/custom-domain provisioning is out of scope.
- **Fix:** A title such as "PWA Packaging & Cloudflare Pages Hosting Contract" would match the actual deliverable.

### 9. [Nit] CSP-blocked requests are asserted to map to `NETWORK_ERROR` without a defined path

- **Scope:** L132.
- **Finding:** The spec says a CSP-blocked request "surfaces the existing typed network error," but Features 002/003 do not define CSP rejection as a model/Drive failure.
- **Fix:** Either add a test for the mapped typed error or state only the observable fact: the request is rejected and the UI remains navigable.

### 10. [Nit] "Cold-starts" and "interactive" are repeated without definition

- **Scope:** L50, L264.
- **Finding:** "Interactive" is used as a success threshold in two places but never defined.
- **Fix:** Define it once (e.g., the shell is painted and the first input handler is attached) and reuse the definition.
