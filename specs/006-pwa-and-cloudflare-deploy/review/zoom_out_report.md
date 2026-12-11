# Stage 5 — Initial Zoom Out Report

**Target**: `specs/006-pwa-shell-deployment/spec.md`
**Range**: lines 1–464 (full file)
**Reviewer**: `egm-zoom-out`
**Standard**: `zoom-out-standard.md` (workspace copy; external bundle path was not readable in the child session)
**Date**: 2026-12-11

## Procedural note

The required standard at `/home/jumidi/.cache/opencode/npm/opencode-egm@latest/1796931659478/node_modules/opencode-egm/assets/egm/resources/document_standards/zoom-out-standard.md` could not be read (`permission.rejected: external_directory`). The reviewer applied the workspace copy at `specs/001-second-brain/review/standards/zoom-out-standard.md` (same title and sections). If the external file is authoritative and differs, re-run Stage 5 with it readable.

## Blocker — Deep-link acceptance criteria are built on routing that does not exist

- **Affected scope:** User Story 2, scenario 6 (line 49); User Story 2 edge cases (line 127); User Story 3, scenario 2 (line 66); FR-033 (line 201); Key Entities "SPA route" (line 257).
- **Evidence:** Feature 004 explicitly puts "deep-link routing, browser-history entries, and shareable view URLs" out of scope (`specs/004-bilingual-ui/spec.md:179`). The shell keeps the active view in `useState<ViewId>('studio')` (`src/components/layout/AppShell.tsx:56`), and `src/App.tsx` has no router. A cold request to `/wiki` will serve `index.html` but render Written Studio, not Wiki. The spec's own edge case says "the client route renders"; nothing implements that.
- **Simplicity rationale:** This is a deployment/packaging feature, not a routing feature. It cannot assert a route that does not exist. Either add a router as a separate feature (which contradicts Feature 004's scope) or narrow deep-link criteria to the root shell and stop claiming `/wiki` and `/studio/anything` render.

## Blocker — The mandated single `_redirects` rule cannot produce the required 404 for missing `/assets/` requests

- **Affected scope:** User Story 3, scenario 3 (line 67); FR-032 (line 200); FR-034 (line 202); normative `_redirects` (lines 415–421); edge case `Missing asset under /assets/` (line 147).
- **Evidence:** Cloudflare Pages applies `_redirects` when no static asset matches. A request for `/assets/missing.js` therefore falls through to `/* /index.html 200` and returns `index.html` with HTTP 200. The spec simultaneously requires that missing assets return 404 (FR-034) and that `_redirects` contain "this single rule" with "no conflicting earlier catch-all" (line 421), which forbids the more specific `/assets/* … 404` rule needed to satisfy FR-034.
- **Simplicity rationale:** These requirements are mutually unsatisfiable. The deployment contract must define a non-catch-all 404 rule (or use Cloudflare's asset routing) and stop asserting a single rule. As written, the production site violates its own acceptance scenario.

## Major — The Google Identity Services baseline is false and internally inconsistent

- **Affected scope:** User Story 1, scenario 6 (line 28); FR-012 (line 171); FR-065 (line 239); normative document head (lines 371–377); Assumptions (line 281). Baseline: `index.html:1–13`.
- **Evidence:** The current `index.html` contains no `https://accounts.google.com/gsi/client` script, and a repository-wide search found none in `src/`. Feature 003's research says the application shell ships the tag (`specs/003-drive-persistence-stores/research.md:7`), while its quickstart says to add it manually (`specs/003-drive-persistence-stores/quickstart.md:148`). Feature 006's Given says the page "still loads" GIS, while FR-012 says "if the tag is absent, this feature MUST add it." A fresh implementer cannot tell whether to preserve or create it.
- **Simplicity rationale:** This is a pre-existing Feature 003 integration gap being smuggled into a deployment feature. Resolve ownership and make the acceptance scenario conditional: either Feature 003 fixes `index.html`, or Feature 006 explicitly adds the tag and FR-065 tests the added state.

## Major — Root-problem drift: the spec packages a full offline/update platform for a network-dependent SPA

- **Affected scope:** User Story 2 (lines 34–51); User Story 4 (lines 78–94); FR-049–FR-058 (lines 220–229); SC-002, SC-005, SC-006, SC-010 (lines 264–272).
- **Evidence:** CompAI's core value — LLM turns and Drive persistence — requires network. Offline mode preserves only the shell, local settings, and cached memory. Yet the spec adds service-worker install/activate timing, cache-eviction recovery, multi-tab convergence, update-failure retention, and "no cache accumulation" guarantees. That is a second platform layer, not the deployment problem.
- **Simplicity rationale:** YAGNI. If the actual requirement is "installable and deployable," manifest + icons + HTTPS + SPA fallback + headers is the minimum. Keep the service worker as a small precache only if offline shell loading is a proven user requirement, and drop the US4 lifecycle guarantees that the chosen `generateSW` strategy cannot enforce.

## Major — The "Normative Technical Contracts" are an implementation plan, not a high-altitude specification

- **Affected scope:** Lines 302–464 as a whole, especially manifest JSON 308–351, document head 365–377, `vite.config.ts` 381–405, `_headers` 425–446, and test suite 450–464; also FR-061 IHDR detail (line 235) and FR-030 config introspection (line 195).
- **Evidence:** The spec hardcodes exact file contents, regexes, a full CSP string, a full Vite config object, and test implementation details. The Zoom-Out Standard §3 says high-level sections must focus on architecture, interfaces, and data flows, not code-level implementation.
- **Simplicity rationale:** Exact static contracts belong in `plan.md`, a contracts file, or the files themselves. The spec should state invariants — manifest fields, root scope, one manifest, SPA fallback, security headers, cache policy — and defer syntax to the plan. As written, the spec is a second copy of the implementation and will drift.

## Major — Test design duplicates the spec and inspects source text instead of behavior; the test location violates convention

- **Affected scope:** FR-059–FR-068 (lines 233–242); test table (450–464); `src/config/pwaManifest.test.ts` (line 233); "importable or otherwise statically inspectable" (line 412).
- **Evidence:** FR-060 requires the test to assert "every required field and exact value from this specification"; FR-064 requires "the exact CSP directives"; FR-066 requires the `vite.config.ts` shape. That makes the suite a transcription of the spec: an intentional design change requires editing the spec, the test, and the config. Reading `vite.config.ts` as text is a workaround; all existing tests live under `src/test/` (for example `src/test/localeParity.test.ts`, `src/test/noLiteralAudit.test.ts`), while `src/config/` is language presets and the default memory factory.
- **Simplicity rationale:** The standard's "leverage existing" and "avoid workarounds" both point to invariant tests in the existing `src/test/` convention. Extract a typed `pwaConfig` object and import it in both `vite.config.ts` and the test, or inspect built output in the build gate. This reduces maintenance and false failures.

## Major — `autoUpdate` plus `skipWaiting`/`clientsClaim` cannot uphold the multi-tab hashed-chunk guarantee

- **Affected scope:** FR-018 (line 183); FR-049 and FR-050 (lines 220–221); FR-058 (line 229); User Story 4, scenario 5 (line 92); edge case (line 139).
- **Evidence:** Immediate activation plus `cleanupOutdatedCaches` can delete the old precache while an old tab is still running. That tab may request a hashed chunk from the previous deployment that no longer exists. The spec asserts "each tab eventually serves a consistent version" and "no tab requests a hashed chunk that the active deployment removed without recovering," but provides no recovery mechanism.
- **Simplicity rationale:** Either use `registerType: 'prompt'` or defer activation, or explicitly accept that an in-flight tab may need a reload and remove the unenforceable guarantee. As written it is an architectural dead-end presented as a requirement.

## Major — The CSP may block the service-worker registration the spec requires, and the GIS allow-list is under-specified

- **Affected scope:** FR-018 and config line 385 (`injectRegister: 'auto'`); FR-038 and header line 432 (no `'unsafe-inline'` in `script-src`); FR-039 and FR-040 (lines 207–208); Assumption line 282.
- **Evidence:** `vite-plugin-pwa`'s `injectRegister: 'auto'` can emit an inline registration script. With `script-src 'self' https://accounts.google.com` and no nonce or hash, CSP blocks that script, so the service worker never registers. Separately, the spec assumes `style-src 'unsafe-inline'` is sufficient for GIS, but Google's documented GIS CSP typically requires a Google style/connect/frame source such as `accounts.google.com/gsi/...`; the current `style-src` lists no Google host.
- **Simplicity rationale:** These requirements can cancel each other. Choose `injectRegister: 'script-defer'` (external registration file) or add a nonce/hash, and verify the GIS CSP against Google's official GIS CSP guidance. This is a deployment-blocking integration risk, not a minor detail.

## Major — `/` is not covered by the `Cache-Control: no-cache` rule

- **Affected scope:** FR-043 (line 211); normative `_headers` lines 434–435; User Story 3, scenario 9 (line 73).
- **Evidence:** The header block adds `Cache-Control: no-cache` only for `/index.html`; the catch-all `/*` has no cache directive. Cloudflare `_headers` matches request paths, so a request for `/` matches `/*`, not `/index.html`. Since `start_url` is `/`, the document the spec says must revalidate can be cached.
- **Simplicity rationale:** Add a `/` rule, or use a `/*` rule with per-path exceptions. Otherwise the update story is undermined at the exact URL users open.

## Major — Verification strategy is self-contradictory: success criteria require a browser and deployed origin; the tests forbid both

- **Affected scope:** FR-068 (line 242); FR-070 (line 244); SC-001, SC-002, SC-004, SC-006, SC-010 (lines 263–272); User Story 3 Independent Test (line 61).
- **Evidence:** FR-068 says the suite must not use a network, browser, real service worker, or live Cloudflare deployment. Yet SC-001 (install affordance), SC-002 (offline cold start), SC-004 (zero CSP violations on the deployed origin), SC-006 (Cache Storage inspection), and SC-010 (interactivity) require exactly those. No manual or deploy-time verification plan is defined.
- **Simplicity rationale:** A gate cannot certify what it refuses to run. Either add a separate deploy smoke or manual checklist, or rewrite the SCs to static invariants the suite can prove. Do not present both as one Definition of Done.

## Major — Vite/plugin compatibility and stack drift are unaddressed

- **Affected scope:** FR-018 (line 183); line 413; `package.json:39` (`vite: ^8.4.0`); constitution line 157 and `AGENTS.md:13` (Vite 6).
- **Evidence:** The repository already runs Vite 8 while the constitution pins Vite 6, and the spec adds `vite-plugin-pwa` without pinning a compatible version or noting the peer range. `pnpm build` is part of the gate (FR-070), so an incompatible plugin breaks completion.
- **Simplicity rationale:** The plan's Constitution Check must reconcile the Vite major and pin a compatible plugin. This is pre-existing drift, but 006 is the first feature that depends on it for deployment.

## Major — The header contract is internally inconsistent and overstates restrictiveness

- **Affected scope:** FR-035–FR-042 (lines 203–210); normative `_headers` line 431 (`Permissions-Policy`); line 432 (`connect-src … https:`); Assumption line 283.
- **Evidence:** `Permissions-Policy` appears in the example header block but not in FR-035, FR-064, or the test table. `connect-src` allows every `https:` origin, so the claim of a "restrictive security policy" (line 57) is only true for script/frame directives, not the highest-risk data channel. The assumption acknowledges the tradeoff, but the requirements and test table do not encode it.
- **Simplicity rationale:** Either make every header a numbered requirement and test it, or remove it from the normative file. State explicitly that `connect-src https:` is an intentional availability tradeoff, and do not let the test claim broader enforcement.

## Nit — The navigation denylist is speculative and partly redundant

- **Affected scope:** FR-023 and FR-024 (lines 188–189); config 391–397; FR-066 (line 240).
- **Evidence:** With `runtimeCaching: []`, no API response can be cached; `navigateFallbackDenylist` only affects navigation fallback. The app's API traffic is cross-origin (`www.googleapis.com`, arbitrary `baseUrl`), and the same-origin prefixes `/api/`, `/v1/`, `/oauth`, `/oauth2/`, `/drive/` are not routes in the current app. `/^\/oauth/` already matches `/oauth2/`; `/^\/api\//` does not match `/api`.
- **Simplicity rationale:** Keep the denylist only for paths the app actually navigates to, or drop it and rely on the empty runtime cache. Testing the exact prefix list is a change-detector.

## Nit — The icon set is larger than the minimum

- **Affected scope:** FR-005 and FR-009 (lines 164, 168); manifest 318–349.
- **Evidence:** The spec requires 192/512 `any`, 192/512 maskable, an SVG `any`, and a 180×180 apple-touch icon. For installability, 192/512 `any` plus one maskable is typically sufficient; the SVG is optional when PNGs exist, and the 192 maskable may be redundant with the 512 maskable.
- **Simplicity rationale:** YAGNI. Add sizes only when a target platform requires them; every extra asset is another file to generate, test, and keep in sync with the brand.

## Nit — "Manifest/meta tags do not delay the GIS script" is unenforceable; the IPv6 CSP source needs validation

- **Affected scope:** User Story 1, scenario 6 (line 28); normative head line 377; FR-040 line 208 and header line 432 (`http://[::1]:*`).
- **Evidence:** `<link>` and `<meta>` elements do not delay an `async`/`defer` script; the requirement has no failure mode. Separately, `http://[::1]:*` may not be a valid CSP host-source (bracketed IPv6 with a wildcard port), and an invalid source can be ignored or invalidate the directive.
- **Simplicity rationale:** Drop the meaningless meta/script ordering rule. Validate the IPv6 source with a CSP parser or use explicit loopback hosts and ports.

## Nit — Build-output claims are not verifiable by the repository-only suite

- **Affected scope:** User Story 1, scenario 8 (line 30); FR-001 (line 160); FR-068 (line 242); FR-060/FR-066 (lines 234, 240).
- **Evidence:** "No second, plugin-generated manifest competes" and "no secret in `dist`" are properties of `dist`, but the packaging suite reads repository files and never builds. Inspecting `vite.config.ts` for `manifest: false` is a proxy, not proof.
- **Simplicity rationale:** Either add a post-build artifact check to the build gate, or narrow the claim to "the config sets `manifest: false` and `index.html` has one manifest link" and accept the residual risk.

## Overall verdict

The spec is context-rich but not implementation-ready. Two blockers make stated acceptance criteria unsatisfiable (deep-link routing and `_redirects` 404 behavior), and the document has drifted from a feature specification into a config/test plan. Resolve the blockers, correct the GIS baseline, and cut the normative contract mass before coding.
