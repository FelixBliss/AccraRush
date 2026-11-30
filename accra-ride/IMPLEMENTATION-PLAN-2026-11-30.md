# AccraRush — Staged Implementation and Integration Plan

**Plan date:** 2026-11-30  
**Status:** Proposed execution plan; stages require evidence and user acceptance  
**Repository baseline:** `master`  
**Product target:** Three.js/WebGL, landscape-first web game tested in Chrome on the user's Android phone  
**Scope rule:** Web-browser testing is required. APK/native Android builds and tests are excluded unless separately requested.

## 1. Executive decision

Use the current `master` branch as the only integration source of truth. The Claude review identifies real integration risks: competing road implementations, overlapping HUD/menu/vehicle edits, inconsistent vehicle-selection approaches, and an unaccepted Android-browser experience.

Do not merge the road branch or any competing feature PR merely to make the branches current. First reconcile the repository and establish a reproducible baseline. Then proceed one stage at a time, with one active implementation branch/PR at a time.

This plan reconciles:
- The current `accra-ride/MASTER-FOUNDATION.md` product contracts and acceptance rules.
- The Claude branch/PR conflict report supplied on 2026-11-30.
- The approved implementation sequence: HUD/controls, road integrity, then vehicle system.
- The user's web-first requirement: test the deployed web game in Android Chrome, not an APK.

The master foundation remains authoritative if a detail in an experimental PR or older planning note conflicts with it. Any genuine product-level contradiction must be raised for a decision, not silently resolved by code.

## 2. Non-negotiable controls

1. **Protect master.** No force-push, reset, destructive rewrite, or direct feature work on `master`.
2. **One active implementation PR.** Do not run parallel feature merges that edit the same entry files or runtime contracts.
3. **Preserve working commits.** Before retiring a branch/PR, record its unique useful commits and assets. Do not delete or close work until its value and dependencies are reviewed.
4. **No bulk merges.** Cherry-pick or reimplement only isolated, reviewed changes with clear provenance.
5. **No speculative completion claims.** Build success, unit tests, a screenshot, or deployment success alone do not prove gameplay acceptance.
6. **Evidence-based gates.** Every test is PASS, FAIL, or NOT RUN. NOT RUN is not accepted.
7. **Android browser is the user acceptance target.** Test the web build in landscape Chrome on the user's Android phone. Do not build or request an APK for this plan.
8. **Keep the production fallback recoverable.** Do not damage or replace the protected Three.js reference page before its replacement has passed the required acceptance gate.
9. **Keep routes and area packages data-led.** Do not invent road links, junctions, or geography to make a test pass. Use the current master route/area contracts and verify any route changes against approved source data.
10. **No paid dependencies or backend by default.** Stay within the existing Three.js and free-tool workflow unless a specific need is demonstrated and approved.

## 3. Reconciliation of Claude's recommendations

| Claude finding/recommendation | Plan decision |
|---|---|
| Road branch conflicts with master in three files and trial merge reports ten failures | Do not merge it yet. Reproduce the conflict/test report in an isolated integration branch and classify every failure. |
| PR #57 has a large history and a competing DEM-based elevation API | Do not merge PR #57 wholesale. Evaluate the DEM data/algorithm as a separate evidence-backed option only after comparing it with the master road contract and the OSM-derived approach. |
| PRs #53/#54/#51/#52/#40 overlap in road work | Build a file/commit/dependency matrix. Retain only independently useful, validated changes. Retire superseded work only after preserving unique value. |
| PR #63 is the large cockpit/tilt direction and reportedly conflicts with the accepted HUD | Treat the rejected cockpit treatment as out of scope. Confirm whether any unique useful code exists before closing/retiring the PR. |
| PR #65 contains PNG touch-control art and is closer to the intended HUD direction | Audit it against the actual approved master HUD, touch behavior and asset quality. It is a candidate, not automatically accepted. |
| PR #55 adds launch feedback | Audit separately and integrate only if it does not reintroduce promotional/test branding or duplicate launch UI. |
| PRs #59/#60/#64 implement vehicle selection differently | Do not merge separately. Consolidate behind one catalogue/manifest and one loader/selection contract. |
| Vehicle roadmap calls for real GLBs | Keep the Corolla GLB as the accepted visual/handling baseline until alternatives pass. Do not treat procedural placeholders as finished vehicle assets. |
| PNG perspective cars may reduce modelling work | Add a controlled 2.5D PNG vehicle experiment during the vehicle stage. It must be compared against the GLB baseline for perspective, steering-angle coverage, collision, transparency cost, visual quality and Android performance. It is not a commitment to replace all GLBs. |
| CI has web build, tests and Playwright smoke; CDN may be unavailable in some sessions | Run deterministic checks locally/CI where possible. Record environmental limitations explicitly; use CI for CDN-dependent browser checks. Then perform real Android Chrome acceptance. |
| Claude's road branch is four commits behind master and at c6adabd | Verify the live branch SHA and master SHA at execution time. Do not rely on the report's historical commit relationship. |

## 4. Stage-by-stage delivery plan

A stage may be split into smaller PRs only when a technical dependency requires it. Do not start the next stage until the current stage's exit gate is passed and the user has reviewed the evidence.

### Stage 0 — Repository stabilization and roadmap reconciliation

**Purpose:** Establish the exact production baseline and remove uncertainty before feature implementation.

**Work**
- Verify current `master` SHA, default branch, deployment source/entry point, build scripts and protected fallback.
- Read the current foundation and all active roadmap/status documents. Reconcile stale route assumptions and phase numbering without changing gameplay.
- Inventory all open PRs and active branches, including #40, #51–#57, #59, #60, #63–#65 and any newer work.
- For each PR, record base/head SHA, changed files, commits, checks, dependencies, unique assets, overlap and whether it is superseded.
- Reproduce the reported road-branch merge conflict in a disposable branch. Resolve only to diagnose; do not merge the result to master.
- Run `npm run build`, `npm test`, road/graph tests and the browser smoke test. Record exact commands, results and environment limitations.
- Confirm the active web game entry and verify that the test target is the deployed web build, not an APK.
- Produce a decision log for branch/PR disposition and the selected road-data/elevation evaluation method. Do not select an implementation based only on branch size or author preference.

**Deliverables**
- Baseline SHA and deployment/entry-point record.
- PR/branch overlap and dependency matrix.
- Reproducible build/test report.
- Conflict-resolution notes, with no production merge.
- Updated staged plan/status tracker.

**Exit gate**
- Master remains unchanged and recoverable.
- Build and relevant automated test results are known and classified.
- The source of the deployed web game is confirmed.
- Every active overlapping PR has a documented disposition.
- User approves the baseline and integration order.

### Stage 1 — Phase 3: HUD and driving controls

**Purpose:** Stabilize the approved driving interface before changing roads or vehicle architecture.

**Work**
- Compare the current master HUD with the approved reference and the user's latest decisions. Preserve the accepted speedometer design and minimap placement/behavior unless a specific approved correction is recorded.
- Audit PR #65 control artwork and #55 launch feedback; reuse only assets/code that meet the current design and interaction contract.
- Retire the rejected large-cockpit direction in #63 only after checking for unique reusable work.
- Verify steering, accelerator, brake, gear, pause, camera and utility controls are functional and responsive.
- Keep the HUD compact and road visibility dominant. Avoid text-heavy indicators and intrusive location/loading toasts.
- Check landscape safe areas, touch target sizes, pressed states, scaling and accidental browser gestures.

**Exit gate**
- UI tests and web build pass.
- No duplicate or inert controls.
- User confirms appearance and touch behavior in Android Chrome landscape.
- No road, route, vehicle-physics or protected fallback changes are bundled into this stage.

### Stage 2 — Phase 4: Road network and infrastructure integrity

**Purpose:** Establish stable, connected, correctly rendered and drivable roads.

**Work**
- Use master road graph/data contracts as the baseline.
- Compare the OSM-tag-derived elevation method with PR #57's DEM option using measured test cases; select per area only when evidence supports it.
- Consolidate road elevation, ground alignment, road mesh, lane/median, boundaries, grade separation and collision responsibilities behind one coherent API.
- Resolve reported runtime conflicts in `road-network-runtime.js`, `phase-2-navigation.js` and related tests without removing valid master behavior.
- Verify Route 1/Route 2 and any other master-supported areas against their actual approved graph definitions. Do not silently replace area scope or route baselines.
- Correct road/terrain vertical alignment, car-to-road contact, road boundaries, median placement, bridges, footbridges, sidewalks, barriers, bus bays and junction continuity where those features are in the approved scope.
- Ensure navigation, minimap, traffic and renderer consume the same authoritative graph and legal connections.
- Keep OSM extraction reproducible and restrict imported roads to the intended area boundary/corridor.

**Exit gate**
- Build, all core tests, road geometry/graph tests and browser smoke pass.
- No unresolved road/ground/vehicle vertical mismatch, boundary pass-through or disconnected required route.
- Browser evidence demonstrates forward/reverse, curves, junctions and relevant grade-separated structures.
- User completes a real Android Chrome drive test and accepts the road presentation and handling.
- Any unverified road or collision case remains explicitly NOT ACCEPTED.

### Stage 3 — Phase 5: Vehicle catalogue, player vehicle and handling

**Purpose:** Unify vehicle loading and make the player vehicle system extensible without duplicating physics.

**Work**
- Define one `vehicles.json` (or equivalent repository-approved manifest) contract: stable ID, asset path/type, scale, dimensions, wheel and steering pivots, collision layout, handling profile, paint slots, preview camera and availability.
- Implement one loader and one selection/configuration flow shared by menu, garage, setup and gameplay.
- Keep the existing Corolla GLB as the baseline and verify its wheel pivots, wheel centres, scale, paint and collision bounds.
- Reconcile #59, #60 and #64 into the single contract; do not merge their separate selection systems.
- Add SUV, executive sedan and pickup only when each real asset satisfies the manifest and test requirements. Procedural placeholders are not final assets.
- Run a PNG perspective-car prototype as a separate experiment: one player car and one traffic car, multi-angle/sprite-sheet coverage, 3D world positioning, collision proxies and steering animation. Compare against GLB for quality and performance before deciding where PNGs are appropriate.
- Keep the simulation/controller separate from the visual representation so a PNG/GLB choice does not fork vehicle physics.

**Exit gate**
- Vehicle selection is carried correctly from garage/setup into gameplay.
- Corolla behavior remains stable; each added vehicle has validated scale, wheel alignment, handling and collision.
- Paint configuration works without duplicating model files.
- PNG experiment has documented visual/performance results on Android Chrome; no wholesale renderer switch without approval.
- User accepts the vehicle appearance and handling.

### Stage 4 — Phase 6–7: Traffic, collision and damage

**Work**
- Unify AI traffic with the vehicle catalogue and shared vehicle-state contract.
- Add vehicle classes incrementally: cars first, then motorbikes and trotro/minibus where feasible.
- Validate lane following, speed variation, safe overtaking, yielding, collision avoidance and recovery.
- Implement collision response and readable damage/repair states without teleporting or instantly deleting vehicles.
- Add impact/scrape audio only when the state and event system is stable.

**Exit gate**
- Repeatable traffic and collision tests pass.
- No persistent clipping, trapped traffic, illegal reversal, vanishing or uncontrolled recovery.
- Android Chrome performance remains within the agreed target.

### Stage 5 — Phase 8: Accra world and area navigation

**Work**
- Build one independently loadable area package at a time.
- Prioritize recognisable road infrastructure and landmarks before decorative building density.
- Add buildings, interchanges, signs, roadside shops/kiosks, shelters, billboards, trees and street furniture using a documented Android asset budget.
- Implement area loading, boundaries, map previews and route navigation using the authoritative road graph.
- Keep unrelated areas unloaded; dispose of unused meshes and textures.

**Exit gate**
- A player can select and load the area.
- Roads, junctions and selected landmarks are recognisable and correctly positioned.
- No unapproved cross-area route or invented connector.
- Android Chrome memory, loading and frame performance are acceptable.

### Stage 6 — Audio and presentation polish

**Work**
- Replace placeholder/synthesised sounds where justified with appropriately licensed engine, horn, ambient, impact and UI audio.
- Tune mix, volume controls, interaction feedback, loading transitions and menu presentation.
- Keep audio optional and performance-conscious.

**Exit gate**
- Audio triggers are correctly tied to gameplay state, controls are usable, and no sound blocks core gameplay.

### Stage 7 — Phase 9–10: Passenger missions and AI competition

**Work**
- Implement valid pickup/drop-off state transitions, passenger ownership, route/deadline/fare rules and first-valid-delivery winner logic.
- Ensure AI and player competitors use equivalent passenger objectives and the same legal road graph.
- Add difficulty and recovery rules without granting AI impossible route or physics advantages.

**Exit gate**
- A complete match can be played from setup through valid delivery and results.
- Duplicate pickup/reward/winner transitions are prevented.
- Automated and browser gameplay tests pass.

### Stage 8 — Phase 11: Friend multiplayer

**Work**
- Implement room creation/joining, readiness, match state synchronization, area and vehicle configuration sync, disconnect/reconnect and authoritative winner handling.
- Keep multiplayer architecture out of the way of the offline AI mode.

**Exit gate**
- At least two phones complete a fair race with consistent world, vehicle and match state.

### Stage 9 — Phase 12–14: Abilities, progression and monetisation

**Work**
- Add tactical abilities with warning, inventory, cooldown, range, validation, counterplay and recovery.
- Add progression/economy only when rewards can be tied to valid gameplay.
- Add monetisation at appropriate breaks; no intrusive ads during active driving or critical multiplayer moments.
- Keep web and Android ad integrations separate where required by platform policy and the approved product design.

**Exit gate**
- Abilities are fair and recoverable.
- Rewards cannot be trivially duplicated or exploited.
- Ads do not disrupt active gameplay.

### Stage 10 — Phase 15: Optimisation and release readiness

**Work**
- Profile loading, rendering, memory, asset sizes and long-session behavior on target Android Chrome.
- Verify landscape layouts and safe areas across supported screen sizes.
- Complete regression, failure recovery, deployment and release checks.
- Document known limitations and rollback path.

**Exit gate**
- Stable, polished web gameplay is accepted by the user on Android Chrome.
- All required tests have recorded PASS results.
- Release evidence and rollback instructions are complete.
- Native APK work remains out of scope unless separately authorized.

## 5. PR/branch handling policy

The Claude report's PR numbers are a review starting point, not proof of current state. Re-check live GitHub status before taking action.

- **Road PRs #40, #51–#57:** classify by unique files/commits and dependency. No bulk merge. #57's DEM approach is an experiment to evaluate, not the default base.
- **Vehicle PRs #59 and #60:** do not merge independently; extract useful assets/data only after the manifest contract exists.
- **HUD PRs #63 and #65:** retain only the approved HUD/control direction. Preserve useful assets before retiring rejected work.
- **Menu PR #64:** retain only the parts that support the unified vehicle catalogue and setup flow.
- **Launch PR #55:** integrate only if it is consistent with the approved menu and does not reintroduce old promotional/test branding.
- **Stale PRs:** close only after confirming they are superseded and recording any unique useful work.
- Do not close, merge or delete a PR/branch solely because this plan lists it.

## 6. Required stage report template

At the end of every stage, report:

1. Stage and scope completed.
2. Branch name and base SHA.
3. Commit(s) and PR link.
4. Files changed and why.
5. Tests run with exact PASS/FAIL/NOT RUN status.
6. Browser/deployment evidence.
7. Android Chrome user-test instructions and result, if performed.
8. Known defects and deferred items.
9. Whether the stage exit gate is met.
10. Explicit approval request before the next stage.

## 7. Current status

| Stage | Status | Required next action |
|---|---|---|
| 0 — Stabilization | NOT STARTED under this plan | Verify live master, active PRs, deployment entry point and checks; submit baseline report |
| 1 — HUD/controls | BLOCKED by Stage 0 | Audit master HUD and candidate PRs |
| 2 — Road integrity | BLOCKED by Stage 0 and Stage 1 | Reproduce and classify conflicts/failures; evaluate elevation sources |
| 3 — Vehicle system | BLOCKED by earlier gates | Define manifest and loader; preserve Corolla baseline; plan PNG experiment |
| 4 — Traffic/collision | NOT STARTED | Wait for vehicle contract |
| 5 — Accra world | NOT STARTED | Wait for road integrity and asset budget |
| 6 — Audio/polish | NOT STARTED | Wait for stable gameplay events |
| 7 — Passenger/AI competition | NOT STARTED | Wait for reliable route, vehicle and traffic systems |
| 8 — Multiplayer | NOT STARTED | Wait for validated single-player match contract |
| 9 — Abilities/economy/ads | NOT STARTED | Wait for stable match authority and progression rules |
| 10 — Optimisation/release | NOT STARTED | Final Android Chrome acceptance and regression |

**Immediate authorization:** Stage 0 only. No feature implementation, road merge, HUD merge, vehicle merge, PR closure, or production merge is authorized by this plan. After Stage 0, stop and submit the report for user review.
