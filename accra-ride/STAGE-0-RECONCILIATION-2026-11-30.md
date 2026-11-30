# AccraRush Stage 0 — Repository Reconciliation

**Date:** 2026-11-30  
**Status:** IN PROGRESS — NOT ACCEPTED  
**Baseline:** `master`  
**Scope:** Read-only repository inspection. No gameplay changes, merges, PR closures, branch deletion, or APK/native validation.

## 1. Verified repository contracts

- `package.json` defines `npm run build` as `node accra-ride/scripts/validate-web-entry.mjs`.
- `npm test` runs `node --test accra-ride/tests/*.test.js`.
- `android:sync` exists but is outside this web-first stage and was not run.
- The web validator requires `accra-ride/index.html`, `accrarush.html`, and `3d-prototype.html`; it checks the landing-page redirect, viewport declaration, and local dependencies.
- README.md describes `index.html` as the project entry and `3d-prototype.html` as the current playable reference. The foundation's later Phase 1C note says `accrarush.html` is the integrated game entry and `3d-prototype.html` remains the fallback.
- The current `accra-ride/index.html` redirects to `accrarush.html`. The current `accrarush.html` imports the road-network runtime and standalone HUD.
- `vercel.json` and `wrangler.toml` were not found at repository root. The actual Cloudflare Pages project build/root configuration has not been independently verified from repository files or deployment settings.

## 2. Entry-point reconciliation

**Provisional conclusion:** the in-repository web path is `accra-ride/index.html` → `accra-ride/accrarush.html`; `accra-ride/3d-prototype.html` is retained as a fallback/reference. This is supported by the current index redirect and the web validator, but the live Cloudflare Pages build/root-directory configuration and deployed URL were not inspected. Do not change entry-point files until deployment configuration is verified.

## 3. PR inventory — open at time of inspection

The GitHub PR search returned these open PRs:

- #65 Restore master HUD with PNG driving controls
- #64 Garage vehicle selection and gameplay settings integration
- #63 Modern sports cockpit HUD and tilt steering
- #61 Documentation roadmap reconciliation
- #60 Corolla/RAV4 reference top speeds and Camry geometry
- #59 Urban SUV
- #57 Road medians, carriageway boundaries, markings and vehicle height
- #55 Play Game launch visibility and recovery
- #54 Staged 3D road engineering/infrastructure correction
- #53 Lapaz–Madina road infrastructure/median design
- #52 Lapaz–Madina corridor infrastructure
- #51 Lapaz–Akweteyman entry signs/section marker
- #40 OSM-aware roadside infrastructure
- #29 Road development roadmap/data audit
- #26 OSM import pipeline
- #25 Graph navigation/AI traffic
- #24 Road graph foundation
- #15 Phase 2 menu/area/garage

This inventory is a search snapshot, not a full PR diff or mergeability audit. Exact head/base SHAs, file-level overlap, review comments, checks and complete commit ancestry remain to be collected.

## 4. Preliminary disposition — not final

| PR | Preliminary handling | Reason / required next check |
|---|---|---|
| #65 | Candidate for HUD lane; do not merge | Matches the stated preference to preserve master HUD and use PNG controls. Full diff, tests, deployment and Android Chrome acceptance remain outstanding. |
| #63 | Keep isolated; do not merge | Competing cockpit redesign. Prior user direction favours restoring master HUD rather than adopting a large cockpit. Review for any unique reusable tilt/gear code before later disposition. |
| #64 | Keep isolated; coordinate with HUD work | Garage/settings hooks depend on gameplay APIs; verify compatibility with #65 and actual master runtime. |
| #59 and #60 | Do not merge independently | Competing/overlapping vehicle catalogue and gameplay changes. Consolidate only after manifest/controller contract review. |
| #57 | Strong road-correction candidate; do not merge | Claims focused median/boundary/marking/vehicle-height corrections and preserved route. Must inspect exact diff, base, CI and runtime evidence. |
| #53 and #54 | Keep isolated; do not stack into master | Overlapping road/terrain APIs and incomplete or conflicting validation are reported. Compare against #57 and current master before selecting any implementation. |
| #51 and #52 | Preserve for route-specific infrastructure review | Potentially useful signage, footbridge, bus-bay and median work, but require route integrity and visual/device acceptance. |
| #55 | Candidate for launch reliability | Verify whether current master still exhibits the startup/loading failure and whether this change overlaps #65 or other entry work. |
| #40 | Defer | Large data diff reported previously; inspect scope and provenance before considering. |
| #61, #29, #26, #25, #24, #15 | Audit individually for unique documentation/code | Do not merge historical prototypes or assume they represent current architecture. |

## 5. Branch hygiene

The branch search returned a large number of historical and experimental branches, including multiple road, HUD, vehicle, menu and integration branches. This conflicts with the foundation's one-active-development-branch principle. No branch was deleted or modified. Before selecting a development branch, record its head SHA, base SHA, unique commits/assets and PR ownership. Preserve all unique work.

## 6. Test and acceptance status

| Check | Status | Evidence |
|---|---|---|
| Confirm build command | PASS | `package.json` |
| Inspect web-entry validator | PASS | `accra-ride/scripts/validate-web-entry.mjs` |
| Confirm automated test command | PASS | `package.json` |
| Execute `npm run build` in a clean checkout | NOT RUN | GitHub connector inspection does not execute repository scripts |
| Execute `npm test` in a clean checkout | NOT RUN | GitHub connector inspection does not execute repository scripts |
| Inspect latest master CI workflow runs | NOT RUN | Current master commit SHA and associated workflow run evidence not yet established |
| Chromium landscape gameplay smoke | NOT VERIFIED | PR descriptions contain historical claims, not a fresh current-master run |
| Cloudflare deployment root/build settings | NOT VERIFIED | Root configuration files were not found; dashboard settings not inspected |
| Samsung Android Chrome landscape gameplay | NOT RUN | Requires user-side physical device acceptance |
| APK/AAB/native build | OUT OF SCOPE | Explicitly excluded |

## 7. Risks identified

1. README and foundation describe different levels of entry-point status; current redirect and validator support `accrarush.html`, but deployment configuration must be checked.
2. PR #63 and #65 are competing HUD directions. Do not combine them by default.
3. PR #59 and #60 overlap vehicle selection and gameplay implementation.
4. Road work is split across several branches with reported overlapping elevation/terrain/median implementations. Do not choose a base by PR age or claimed test count alone.
5. Historical branch count makes accidental integration of obsolete prototypes a material risk.
6. Automated source tests and successful deployment do not establish actual Android Chrome gameplay acceptance.

## 8. Stage 0 remaining work

- Establish exact current `master` HEAD SHA and fetch its CI status/workflow runs.
- Fetch complete metadata for each open PR: base/head branch and SHA, mergeability, changed files, commits, checks and review comments.
- Compare the road PRs' changed files and API contracts, especially elevation/terrain and route manifests.
- Verify Cloudflare Pages production project root, build command, output directory and deployed commit.
- Run `npm ci`, `npm run build`, and `npm test` in a clean checkout, excluding APK/native tasks.
- Run the current-master Chromium landscape smoke and record artifacts.
- Obtain the user's Samsung Android Chrome landscape acceptance before marking the current baseline fully accepted.

**Stop condition:** Stage 0 remains open. No Stage 1 or feature implementation is authorized until the remaining checks are completed and the report is reviewed.
