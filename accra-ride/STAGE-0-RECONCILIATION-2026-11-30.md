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


## 9. Follow-up PR metadata inspection (2026-11-30)

The current master baseline can be identified from the latest PR base that tracks master: **`1daf55eaec1feba96c4be90b43c5f6c444ef8fe7`**. Its commit message is "Add files via upload" and it adds `Brake.png` and `Steer.png`. The repository search's latest commits are not sufficient on their own to prove branch HEAD, so this baseline is cross-checked against PR #65's `base_sha`.

### Exact PR relationships

| PR | Base branch / SHA | Head branch / SHA | Mergeable flag | Changed files |
|---|---|---|---|---:|
| #65 | master / `1daf55e` | `feat/master-hud-png-controls-rework` / `19ff04e` | true | 4 |
| #63 | master / `510dc02` | `feat/hud-modern-cockpit-tilt` / `77b7848` | true | 3 |
| #64 | master / `510dc02` | `feat/garage-settings-qwen` / `b0209dc` | true | 5 |
| #57 | master / `d8dcd55` | `fix/road-median-vehicle-elevation` / `c26c964` | false | 29 |
| #53 | master / `d8dcd55` | `feature/lapaz-madina-road-design` / `0bf761e` | false | 26 |
| #54 | #53 head / `0bf761e` | `fix/road-3d-engineering` / `288c661` | true | 5 |
| #55 | master / `d8dcd55` | `fix/play-game-launch-feedback` / `a135b3b` | true | 2 |
| #59 | master / `c50a31f` | `feature/second-vehicle-suv` / `d173b58` | true | 5 |
| #60 | master / `c50a31f` | `feat/rav4-corolla-performance` / `660d260` | true | 3 |

A GitHub `mergeable=true` value means GitHub sees no merge conflict at that snapshot; it does **not** mean tests pass or the feature is accepted. PR #57 and #53 are explicitly reported as not mergeable. PR #54 is stacked on #53, not on master, so it cannot be evaluated as an independent master-ready road PR.

### Important corrections to the preliminary disposition

- **PR #57 is a focused road correction candidate but not a clean integration candidate today.** Its 29-file / 174-commit branch includes DEM generation, OSM feature refresh workflows, road terrain/elevation, roadside access, road runtime, renderer and tests. It is based on the older `d8dcd55` baseline, not current master `1daf55e`, and GitHub reports `mergeable=false`. Its description claims Core and browser smoke pass and Cloudflare preview deployment succeeded, but physical Android-browser acceptance remains outstanding.
- **PR #53 has essentially the same core road implementation surface as #57** (same terrain/elevation/feature/runtime/rendering files), is also based on `d8dcd55`, and is also `mergeable=false`. It has 135 commits and 26 files. Treat #53 and #57 as competing overlapping road stacks, not separate road features to combine wholesale.
- **PR #54 is a small five-file continuation stacked on #53** (road-terrain, three-road-renderer, tests and audit docs). It should be evaluated only after a road base is chosen; it must not be merged directly into master.
- **PR #65 is the closest HUD candidate to current master.** It is based on the current master SHA and changes only `accrarush.html`, the new PNG control CSS/JS and a focused test. Its Cloudflare Pages bot comment reports a successful preview deployment at `https://feat-master-hud-png-controls.accrarush.pages.dev` for commit `19ff04e`. It is still draft and has not had the user's physical Android Chrome acceptance.
- **PR #63 and #64 are based on `510dc02`, not current master `1daf55e`.** Both require a baseline refresh/review before any later integration. PR #63 is the alternative cockpit HUD; #64 is garage/settings. Neither is accepted.
- **PR #59 and #60 are based on `c50a31f`**, predating current master. Their reported mergeable flag does not remove the need to rebase/reconcile them against current master and resolve overlap.
- PR #55 has a Cloudflare preview trail in its comments but is based on `d8dcd55`. It remains a candidate for launch reliability only after verifying whether the current master launch path still reproduces the reported issue.

### CI / deployment evidence refinement

- Fetching workflow runs associated with `1daf55e` returned an empty list because the connector wrapper only reports PR-triggered workflow runs; this is **not evidence that master CI passed or failed**.
- PR #65 includes a Cloudflare Pages bot comment reporting a successful preview deployment at the branch URL above. PR #63, #64, #57, #53, #51 and #59 also contain historical Cloudflare preview-success comments. These are branch-preview deployment records, not proof of production deployment or device acceptance.
- The #65 PR discussion also includes Vercel deployment-rate-limit failures. Treat the Cloudflare Pages preview as the relevant preview evidence; do not treat the Vercel rate-limit message as a code build failure.
- A fresh clean-checkout build/test execution and current workflow-run status are still not available from this read-only repository inspection.

## 10. Updated recommendation

1. Keep Stage 0 open. Do not merge or close PRs.
2. Make #65 the first candidate for a controlled HUD device review because it is based on current master and preserves the master HUD design. Review its exact diff, then test its Cloudflare preview in Samsung Android Chrome in landscape.
3. Do not start the road merge by choosing either #53 or #57 solely on description. Both share most of the road file surface, both target an older master base and both currently report merge conflicts. Compare their actual implementation deltas and retain only one coherent road foundation, then selectively port any unique safe corrections.
4. Do not integrate #54 until its parent road foundation is selected.
5. Refresh #63/#64/#59/#60 against the current master only when their respective stages are authorized; do not bulk merge them.
6. Continue the remaining Stage 0 tasks: clean checkout test execution, current master workflow status via the appropriate Actions listing, complete PR file/commit/review audit, Cloudflare Pages production configuration verification, and physical Android Chrome baseline acceptance.


## 11. Renderer patch inspection update (2026-11-30)

A further source-level patch inspection was completed for PRs #53, #54 and #57. This is static diff inspection only; it does not execute Three.js or prove rendered behaviour.

### Confirmed source changes

- **#53 `road-elevation.js`** adds a DEM profile application path, constrains node-to-node grades, updates node and centerline heights, and reports applied nodes/edges and grade statistics.
- **#53 `road-terrain.js`** builds a terrain grid interpolated from road graph nodes and edge centerlines. It caps the grid at a configurable vertex budget (default 180,000) and cuts the terrain corridor below the road surface. This is a proposed terrain reconstruction from sparse road samples, not a surveyed continuous terrain dataset. Its output, boundary behaviour and Samsung-device performance remain unverified.
- **#53 `three-road-renderer.js`** adds shoulder resolution, median styling (tiles, metal guardrails, flowers), generated junction signals, procedural asphalt texture, and additional renderer diagnostics. These are code-level additions; actual visual correctness, collision, junction clearance and frame rate are NOT TESTED here.
- **#54 `road-terrain.js`** changes the default corridor cut from 0.55m to 0.05m, validates non-negative finite cut values, and changes terrain material `depthWrite` from false to true. The comments explain the intended ground-plane occlusion correction, but the fix has not been reproduced in a browser test.
- **#54 `three-road-renderer.js`** adds polygon offset settings to asphalt and junction materials. This is a z-fighting mitigation, not proof that road markings, cars, terrain and road surfaces now render in the correct depth order.

### Current PR status correction

A fresh metadata read reports PR #65 as **`mergeable=false`**, still draft, despite its successful Cloudflare preview record. The previous section's `mergeable=true` value was a prior snapshot and is superseded. Re-check mergeability immediately before any integration attempt.

PR #53's current changed-file list does **not** include `lapaz-madina-route.json` or `lapaz-madina-sections.json`. Therefore the older PR discussion comment alleging those files were modified is not corroborated by the current changed-file listing. This does not prove route preservation: the actual route data and runtime selection still require a direct baseline comparison before road integration.

### Updated technical disposition

1. Keep #53 as a source candidate only; its terrain approach needs browser visual verification and mobile performance measurement.
2. Treat #54's depth-write/corridor-cut changes as candidate corrections to test on the chosen road foundation, not as an accepted fix.
3. Do not merge #57 or #53 wholesale. Select one coherent road base only after a full source/data comparison against the accepted route baseline.
4. Keep the road rendering acceptance criteria explicit: asphalt at correct elevation; terrain conforming without floating gaps; markings below vehicle geometry; continuous boundaries; median openings and guardrails correctly placed; vehicle wheels on the road; no pass-through boundaries; stable frame rate on Samsung Android Chrome.
5. Stage 0 remains IN PROGRESS. No clean-checkout test execution, current master CI confirmation, Cloudflare production configuration inspection, or physical-device acceptance has been completed by this audit.


## 12. Direct #53 vs #57 comparison and current-master route check (2026-11-30)

### Commit ancestry and divergence

GitHub compare results:

- `master...0bf761e`: #53 head is **135 commits ahead and 6 commits behind** the current master reference; comparison status `diverged`.
- `master...c26c964`: #57 head is **174 commits ahead and 6 commits behind** current master; comparison status `diverged`.
- `0bf761e...288c661`: #54 is **6 commits ahead of #53's head**, with no commits behind; it is a continuation of #53.
- `0bf761e...c26c964`: #57 is **39 commits ahead of #53**, with no commits behind. It is not an unrelated road system: it builds on #53 and adds a further renderer/runtime integration layer.

### Shared road foundation

Both #53 and #57 add the same principal new DEM/elevation and roadside-access files and share the same core road-data/runtime scope: `road-elevation.js`, `road-terrain.js`, `roadside-access.js`, `road-network-runtime.js`, `road-feature-renderer.js`, OSM feature data, elevation generation, and route-focused tests. Both use `applyRoadElevationProfile(network, profile)` and `createRoadTerrainMesh(THREE, network, options)` in the runtime. There is no evidence here of two incompatible public function names for those two new modules; the major integration risk is the much larger runtime/renderer/entry changes and assumptions about render order, terrain, feature augmentation, and data.

### What #57 adds over #53

The direct compare shows #57 adds 39 commits and changes 13 files relative to #53. Main additions include:

- `accrarush.html` receives further launch/runtime integration changes.
- `three-road-renderer.js` has a substantial additional 119 additions / 62 deletions relative to #53, including expanded road/median/signal rendering logic.
- `road-terrain.js` adds the #54 engineering corrections (0.05m default corridor cut, finite/non-negative validation, and `depthWrite: true`).
- `road-network-runtime.js` and `road-features.js` receive small follow-up changes; #57 adds a `game-entry-approved-roads.test.js` guard and further road renderer/terrain tests.
- #57 adds the two road-engineering audit documents.

This makes #57 the more developed descendant of #53, but its extra commits do not establish that it is visually or operationally correct. The expanded renderer and entry integration also increase regression surface. #57 should be the preferred *candidate for further controlled validation*, not an approved merge.

### Current master route-data finding

The current master already contains `accra-ride/data/osm/lapaz-madina-route.json` with the approved corridor identity and reference values: Lapaz start node `osm-node-5.6095021_-0.2507127`, Madina endpoint `osm-node-5.6732173_-0.1661282`, outbound distance 18,738m / 125 steps, return distance 16,716m / 112 steps, and the route title “Lapaz to Madina”. The fetched route manifest content on #53 also shows the same identifiers and distance/step values. The current master runtime already selects that manifest for the Lapaz area.

The important distinction is that current master runtime does **not** yet import/apply `road-elevation.js` or create the DEM terrain mesh. Those files exist on #53/#57, not master. Thus the route definition is already on master; the DEM/terrain and infrastructure runtime additions are not.

Current master runtime also supports both `accra-central` and `lapaz`, and its route-selection logic uses the Accra–Labadi route manifest for Accra Central while retaining Lapaz–Madina as the separate Lapaz option. Do not replace or relabel the current Accra–Labadi selection as Lapaz–Madina. Any road integration must preserve both area-specific manifest paths and the current menu/game-entry contracts.

### Decision after direct comparison

1. **Do not select #53 as the final road base.** It is the earlier ancestor and lacks the 39-commit renderer/engineering follow-up present in #57.
2. **Advance #57 as the single road candidate for the next validation pass**, because it contains #53's DEM/access foundation plus #54's depth-order/corridor-cut corrections and later renderer/test changes. This is a candidate selection for audit, not authorization to merge.
3. Do not cherry-pick #54 separately if #57 is the selected candidate; #57 already contains the #54 corrections in its ancestry.
4. Before any port or rebase, validate #57 against current master with a controlled integration branch, resolving the six-commit baseline divergence without changing route manifests or entry-point contracts. The route manifest already exists on current master and should be treated as immutable input during this work.
5. Require tests that verify both route manifests remain selectable and that the Lapaz route's exact start/end nodes, step counts and distances remain unchanged. Also verify the Accra–Labadi route remains unaffected.
6. Require browser render evidence for the road/terrain/vehicle depth stack and a Samsung Android Chrome performance check before considering the road stage accepted.

**Stage 0 remains IN PROGRESS.** No local clean-checkout commands or device tests were run during this GitHub source comparison.
