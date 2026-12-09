# AccraRush Stage 0 — Existing World Audit and Implementation Readiness

**Status:** Stage 0 audit complete; production implementation intentionally not started.  
**Audit branch:** `docs/stage-0-accra-world-audit`  
**Audited production ref:** `master` at `8ffb6bf8700f6bb753f1d0fdebc326c073fc606f` (2026-12-05)  
**Engine:** Three.js r160 / WebGL  
**Target:** landscape Android browser; preserve the current game and road graph.

## 1. Scope and non-negotiable preservation rules

AccraRush is an existing playable driving game. This work is an in-place world-quality programme, not a game rewrite.

Keep:
- The existing Three.js game entry point and gameplay flow.
- Existing OSM-derived road networks, selected route manifests, route endpoints, lane direction policy and navigation graph.
- Existing steering, pedals, gear selector, HUD, garage and vehicle-selection behaviour.
- Existing AI/navigation contracts unless a separately scoped defect requires a targeted correction.

Improve or add:
- Road surface appearance and geometry.
- Medians, kerbs, walkways, pedestrian crossings and road-edge transitions.
- Terrain and road/ground elevation alignment.
- Buildings and the wider Accra streetscape.
- Traffic lights, signs, streetlights, barriers, bus facilities and other road furniture.
- Existing vehicle models, materials, animation, collision and tuning.

No route graph regeneration, route rerouting, engine migration, wholesale scene replacement or unrelated HUD work is authorised by this audit.

## 2. Production repository baseline

The current `master` head is `8ffb6bf8700f6bb753f1d0fdebc326c073fc606f`, the steering-responsiveness correction. The repository's default branch is `master`.

The production entry point is `accra-ride/accrarush.html`. It imports Three.js and the route-lane policy, loads the selected OSM network through `src/map/road-network-runtime.js`, and uses `GLTFLoader` for the selectable Corolla and Vitz models.

The production world currently creates a 12,000 m × 12,000 m flat grass plane at Y = -0.28. The game scene does not yet load the separate terrain viewer or a building environment layer. This is the most important reason the existing game can have a formed road network while the surrounding world still looks unfinished.

### Current architecture inventory

| Concern | Existing implementation | Stage 0 conclusion |
|---|---|---|
| Game scene | `accrarush.html` | Preserve. Add world layers around the existing scene. |
| Road graph | `selected-road-graph.js`, `road-network-runtime.js`, generated OSM network JSON | Existing network is authoritative; do not rebuild it. |
| Road geometry | `road-foundations.js`, `road-surface-geometry.js`, `three-road-renderer.js` | Improve surface/marking/cross-section quality in place. |
| Roadside features | `road-features.js`, `road-feature-renderer.js` | Existing feature pipeline is narrow and uses simplified primitive representations. |
| Terrain | Separate draft PR #76 viewer | Not part of production master; keep isolated until its visual/device acceptance is complete. |
| Buildings / urban scene | No building-footprint importer or production building renderer in the audited master tree | Missing system; this is an additive environment layer, not a reason to replace roads. |
| Vehicle models | Corolla taxi GLB and Toyota Vitz Hybrid rebuilt GLB | Both assets exist; inspect current runtime loader and actual device presentation before declaring them final. |
| Automated tests | Node tests, road geometry tests, browser smoke and web build workflows | Existing CI on the audited master commit is green (see Section 8). |

Key source files:
- `accra-ride/accrarush.html`
- `accra-ride/src/map/selected-road-graph.js`
- `accra-ride/src/map/road-network-runtime.js`
- `accra-ride/src/map/road-foundations.js`
- `accra-ride/src/map/road-surface-geometry.js`
- `accra-ride/src/map/three-road-renderer.js`
- `accra-ride/src/map/road-features.js`
- `accra-ride/src/map/road-feature-renderer.js`

## 3. Road network inventory — preserve the graph

The latest committed OSM import report records successful selected-network imports:

| Area package | Selected edges | Source edges | Connected components | Independent audit |
|---|---:|---:|---:|---|
| Lapaz | 15,498 | 38,744 | 59 | Passed |
| Accra Central / Route 2 package | 3,921 | 9,801 | 42 | Passed |
| Circle–Kaneshie | 1,151 | 2,876 | 26 | Passed |

The Lapaz network package covers a wider area than the playable Lapaz–Madina route. The existing Lapaz–Madina route manifest remains the approved route and has 125 outbound steps and 112 return steps (18,738 m outbound and 16,716 m return). Its route and section manifests must remain unchanged during environment work unless the user separately authorises a route correction.

The section manifest contains 14 named/unnamed route sections. It already distinguishes shared two-way, single-direction, divided dual-carriageway and mixed-carriageway arrangements. It also records paired-carriageway evidence and whether a median is measurable from the opposing carriageways.

Important observation: the road graph is not the same thing as a complete physical road model. Many widths remain inferred from highway class/default lane width. The import report records only 30 OSM width-tagged edges in the Lapaz source graph (38,744 source edges); most road widths therefore remain inferred. Stage 1 must preserve the source-vs-inferred distinction and must not treat every generated width as surveyed fact.

## 4. Road infrastructure and roadside-feature audit

### What exists

- The road renderer builds batched road surfaces, lane/edge markings, stop lines, directional arrows and junction patches from the existing road graph.
- Raised median geometry is derived from conservatively paired opposing one-way carriageways. The renderer header explicitly says only measured median gaps receive a low visual curb.
- OSM feature extraction is a separate enrichment pipeline and does not rewrite the road network.
- The current feature renderer draws crossings, signal poles/heads, stop/give-way/other signs, bollards, speed humps, bus stops, street lamps, gantries, barriers and limited mapped sidewalks.

### Measured feature inventory in the committed OSM extracts

The current `lapaz.features.json` contains 1,409 road-related features:

| Feature kind | Count |
|---|---:|
| Bus stops | 940 |
| Traffic signals | 58 |
| Stop signs | 26 |
| Speed humps / traffic calming | 56 |
| Crossings | 207 |
| Bollards | 9 |
| Other signs | 6 |
| Give-way signs | 4 |
| Street lamps | 76 |
| Speed cameras | 4 |
| Sidewalk ways | 23 |

The `accra-central.features.json` extract contains 595 features: 385 bus stops, 40 traffic signals, 113 crossings, 21 sidewalk ways, 16 speed humps, 11 bollards, 6 stop signs, 2 signs and 1 give-way sign.

These are mapped OSM features, not a complete inventory of everything physically present on the streets. The Lapaz extract's broad bounding box also includes places outside the actual selected route; the route-section manifest is the better source for deciding what is actually near each playable section.

### Confirmed implementation limitations

1. **No building feature class:** `import-osm-features.js` filters road-specific point/line tags. It does not extract building polygons, building levels/heights, landuse, shops, walls, fences, trees or water for a city environment.
2. **Walkways are simplified:** the current renderer represents a mapped sidewalk line as a fixed 1.6 m-wide, 0.14 m-high box strip. Road-tagged sidewalks use the same fixed-width treatment. This is a useful placeholder, not a finished Ghanaian pavement/kerb system.
3. **Roadside object geometry is generic:** signs, bus shelters, signal heads, bollards and streetlights are built from simple boxes. The traffic signal representation in the current renderer has a red aspect only; a complete three-aspect, correctly oriented and controlled signal system is still required.
4. **Roadside feature heights are not terrain-aware:** several features use fixed Y positions around zero. They need a shared ground/road-height source when terrain is introduced.
5. **Medians are not universally evidenced:** paired-carriageway detection provides useful evidence on divided roads, but a road without a mapped/paired carriageway must not receive a fabricated median. Medians need section-specific geometry and visual evidence.
6. **Kerbs, walls and fences are not comprehensively imported:** the current classifier intentionally rejects wall/fence/kerb line tags from its barrier class. A separate environment/infrastructure data layer is needed.
7. **Surface appearance is still a separate quality task:** the graph and lane geometry are present, but asphalt texture, patching, wear, edge transitions, drainage and locally appropriate surface variation require dedicated work and visual acceptance.

## 5. Urban environment audit

### Current status

The audited production tree contains no dedicated building geometry module, no building-footprint dataset for the playable sections and no reusable library of Accra roadside buildings. The two current OSM feature extracts are road-infrastructure extracts, not building datasets.

Therefore, the environment implementation must be additive:
- Import OSM building footprints and useful tags from the same Ghana PBF snapshot where possible.
- Retain source IDs and original tags.
- Use explicit `height` and `building:levels` when mapped.
- Mark estimated heights and procedural facade details as estimates.
- Add landuse, shops, amenities, walls/fences, vegetation, water and utility features as separate semantic classes.
- Build Ghana/Accra-specific procedural building families and reusable GLB assets for notable landmarks.
- Stream environment assets in bounded chunks around the player; do not instantiate the whole route's city at once.

### Data coverage limitation

The current feature importer does not tell us how many buildings are mapped along Lapaz–Madina because it never requests building features. This is a known data gap, not evidence that buildings are absent in OSM.

Stage 1's first data task must be a building-coverage extraction and quality report for the first corridor section, then successive sections. Report building count, polygon validity, footprint area, levels/height availability, building-use tags, source date and unmapped/unknown attributes. Do not silently fill unknown heights with claimed real values.

## 6. Terrain and height integration

The production game still has a flat fallback ground plane. PR #76, `terrain/stage-2-real-accra-dem`, is an open draft and is not merged into production master. It contains a standalone Three.js terrain viewer using `three-map-terrain` and Copernicus GLO-30 tiles.

The PR's own description reports:
- Four 256 × 256 Terrarium tiles generated from Copernicus GLO-30.
- Three.js compatibility prototype using the project's Three.js 0.160.0.
- 860 route vertices sampled against the DEM.
- A standalone viewer, not live-game terrain integration.
- Remaining Samsung Android visual, memory and frame-time acceptance.

Keep this work isolated until the viewer is visually accepted and device performance is measured. Copernicus GLO-30 is a 30 m digital surface model (DSM): it includes buildings, infrastructure and vegetation. It is suitable for broad landform context, not exact road camber, kerbs, potholes or surveyed road elevation. Do not create false precision by merely resampling it to a smaller grid.

The production integration contract should be one shared height query used by terrain rendering, road surfaces, medians, walkways, roadside assets, vehicle ground contact and collision. No separate subsystem should invent its own vertical offset.

## 7. Existing vehicle asset audit

The repository contains:
- `accrarush_corolla_taxi.glb`
- `Toyota Vitz Hybrid rebuilt.glb`
- Corolla source GLB and procedural build scripts.
- Vehicle preview screenshots and model report.

The current game entry point imports Three.js GLTFLoader and loads the selected Corolla/Vitz GLB into the driving scene. The Vitz has provisional game tuning and a provisional visual length fit. The vehicle documentation is partly stale: the Corolla README/model report says the driving scene does not use the GLB, while the current `accrarush.html` contains a GLTFLoader-based player-model loading path. This discrepancy must be reconciled in the next vehicle audit.

Stage 1/vehicle work should not begin by replacing either model. First validate the existing model's dimensions, orientation, wheel pivots, steering pivots, wheel contact, material separation, draw calls, cockpit view and Android loading. The Vitz engine variant is still unconfirmed, so its current game tuning must remain explicitly provisional.

## 8. Existing tests and verification status

The current master commit `8ffb6bf8700f6bb753f1d0fdebc326c073fc606f` has three successful GitHub Actions runs:

- [Accra Rush Core Tests](https://github.com/FelixBliss/AccraRush/actions/runs/47550974031) — success.
- [AccraRush Browser Gameplay Smoke](https://github.com/FelixBliss/AccraRush/actions/runs/47550974057) — success.
- [AccraRush Web Build and Core Checks](https://github.com/FelixBliss/AccraRush/actions/runs/47550974077) — success.

The repository includes tests for road foundations, surface geometry, road features, the Three.js road renderer, route integrity, vehicle GLB metadata, HUD and browser gameplay smoke.

**Limit of this Stage 0 validation:** this execution environment could not resolve `github.com` for a local clone, so I could not independently execute `npm test` or launch Chromium locally. The successful GitHub Actions results above are the verified test evidence for the exact audited master SHA; they are not claimed as tests of the new documentation branch. A real Samsung Android browser visual review remains a separate acceptance gate.

## 9. External repositories and sources reviewed

These repositories are technique references, not instructions to replace AccraRush's road graph or import an entire application.

| Repository | License / compatibility evidence | Useful techniques | Decision |
|---|---|---|---|
| [whidrubeld/three-map-terrain](https://github.com/whidrubeld/three-map-terrain) | MIT; peer dependency Three.js >= 0.152 | DEM terrain, OSM buildings/roads/vegetation layers, custom feature layers, terrain sampling and LOD | Retain the existing isolated #76 compatibility work. Do not merge before Android acceptance. |
| [lorenzoMezza/Three-geo-play](https://github.com/lorenzoMezza/Three-geo-play) | MIT; Three.js peer dependency >= 0.150 | OSM vector-tile building extrusion, roads/water/landuse, worker-built tiles, per-material batching, height queries | Strong reference for semantic building/landuse layer design. Do not use its live road tiles as a replacement for the established game graph; evaluate only an isolated building-layer adapter if useful. |
| [achrefelouafi/ProceduralBuildingsThreeJS](https://github.com/achrefelouafi/ProceduralBuildingsThreeJS) | MIT; current project uses Three.js 0.185.1 | Modular facades, shopfronts, roofs, balconies, procedural sidewalk/curb assemblies, instanced urban massing and geometry verification | Best reference for authoring reusable building families. Its French/New York/Chinese styles are not Ghanaian assets; adapt the procedural method, not the visual designs. |
| [rebollo507/Metropolis](https://github.com/rebollo507/Metropolis) | License needs a separate check before reuse | Large procedural city architecture, chunked modules, tests and explicit performance/architecture documentation | Research reference only until licence and relevant module dependencies are verified. |

### Public data and visual-reference sources

- [OpenStreetMap](https://www.openstreetmap.org/) and [OSM Wiki — 3D buildings](https://wiki.openstreetmap.org/wiki/Simple_3D_Buildings): footprints, building tags, road and amenity metadata. OSM data is ODbL; preserve attribution and comply with database share-alike obligations where applicable.
- [Geofabrik Ghana extract](https://download.geofabrik.de/africa/ghana.html): current project source for a single Ghana PBF import. The repository import report records a 117,249,262-byte source snapshot with SHA-256 `fc846948afa2651f4a4735391acf2d6bf1111945f2ffd57f59307aa3549d6394`.
- [Ghana Road Design Guide 2023](https://mrh.gov.gh/wp-content/uploads/2024/11/GHANA-ROAD-DESIGN-GUIDE_2023_v.pdf): Ghana-specific guidance for road safety, vertical alignment, barriers, medians, surfacing, drainage, kerbs, signs, markings and lighting.
- [Ghana Highway Authority standards](https://www.highways.gov.gh/rs_standards): road design, road signs/markings and traffic-calming manuals.
- [Copernicus DEM documentation](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM): authoritative description of GLO-30 as a 30 m DSM.
- [Mapillary](https://www.mapillary.com/): possible street-level visual reference where coverage exists; check image/API terms before any redistribution or use in a shipped asset.
- [Google Maps / Street View](https://www.google.com/maps) and [Google Earth](https://earth.google.com/): visual comparison and manual reference only; do not scrape, bake or redistribute proprietary imagery without the relevant rights.

## 10. Implementation sequence after Stage 0

Work remains component-by-component and section-by-section. The existing road network stays fixed.

1. **Road surface correction:** establish road-class material standards, asphalt texture/roughness, lane/edge markings, shoulder and road-edge geometry. Start with a representative short section and verify on the live game.
2. **Median and kerb correction:** audit each section's physical carriageway arrangement; redesign only where measured geometry or visual evidence supports a median. Validate openings, junction transitions, height and collision.
3. **Walkway correction:** generate proper offset pavement polygons from the road edge, with kerbs, ramps, crossings and terrain draping; do not use a single fixed-width box as the final system.
4. **Terrain connection:** use the isolated terrain prototype only after its visual/device acceptance; share the height sampler with roads and all roadside features.
5. **Urban building data:** add a building/landuse extraction from the existing Ghana PBF pipeline, then implement the first route section before expanding.
6. **Accra building families and roadside assets:** use verified footprints plus locally appropriate facade modules, compounds, shopfronts, walls, gates, kiosks, signage and vegetation.
7. **Traffic infrastructure:** upgrade signals to full aspects and control logic; model Ghana-relevant signs, gantries, bus stops, streetlights, barriers and crossings.
8. **Vehicle finalisation:** reconcile model documentation, inspect both existing GLBs in the real game, then tune and optimise.
9. **Section-by-section rollout:** complete each named Lapaz–Madina section against its own inventory and evidence before moving to the next.

Each implementation task must have:
- An explicit affected component and route section.
- Source evidence and confidence level.
- Tests for geometry/data invariants.
- Actual-game screenshot/browser review.
- Android performance and visual acceptance when the change affects the live world.
- No route graph or gameplay regressions.

## 11. User-supplied assets needed

No custom binary asset is required to finish Stage 0. For a more exact Accra recreation, the most valuable user contribution for the first environment section will be **recent street-level photos or a short slow video of the Lapaz New Market / Mampon Okai Avenue to Akweteyman stretch**, captured facing forward and showing both road edges.

Useful views:
- Road surface and lane markings.
- Median/kerbs/walkway transitions.
- Shopfronts, kiosks, houses, compound walls and gates.
- Streetlights, signs, bus stops, drains and utility poles.
- Any distinctive landmark that should be recognisable in the game.

Original photos/video are preferred to screenshots from proprietary map imagery. If the user already owns licensed GLB/FBX building, traffic-light, sign or vegetation assets, provide those separately with their source/licence. Otherwise the first pass can use OSM footprints and original procedural geometry.

## 12. Stage 0 exit decision

**Stage 0 is complete at the repository-audit and architecture-definition level.** The production game, road network, vehicles, HUD and gameplay have not been modified. The audit identifies what can be reused, what is missing, which external repositories are worth adapting, the data limitations, the test gates and the first assets that would materially improve local accuracy.

Stage 1 should begin with the road-surface component on the existing first Lapaz–Madina section, while the first-section building/feature coverage extraction is prepared as a separate data task. Do not start by generating generic buildings across the whole route.
