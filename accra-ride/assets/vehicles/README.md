# Accra Rush Vehicle Assets

## Corolla taxi model

File: `accrarush_corolla_taxi.glb`

Source: preserved from the `accraride/road-network-integration` branch and copied into `master` as a standalone asset. The source branch was not merged.

Previously inspected asset metadata: GLB 2.0, approximately 633 KB, 33 mesh definitions, 44 nodes, 22 materials and 4 embedded textures. The model includes exterior taxi geometry and interior-related nodes, plus wheel/steering pivot nodes.

Actual use today: the main-menu garage preview loads it with `<model-viewer>` (`accrarush.html`, `#taxi-model`). The driving scene builds its own procedural car and does not use this file yet. If it is adopted in-game, load it through Three.js `GLTFLoader`. Keep the physics body separate from the rendered GLB. Check model scale, forward axis, wheel pivot names, materials, and cockpit camera position in the actual game before integrating it into the production scene.

Important: copying the asset into master does not mean it has been integrated into the driving game or verified on Android. Keep it as an isolated reusable asset until the vehicle integration test passes.

## v2 (issue #30)

The model was improved in place (interior, steering wheel node, exterior fixes). See `MODEL_REPORT.md` for numbers, the animation contract, evidence and what was not verified. Rebuild with `source/build_corolla_taxi.py`. Preview: `accra-ride/prototypes/corolla-taxi-preview.html` (serve the repo root over HTTP).


## Toyota Vitz Hybrid (provisional integration)

File: `Toyota Vitz Hybrid rebuilt.glb`

The GLB is present in the repository and is selectable as the second garage vehicle. The asset filename and badge do not independently confirm the exact hybrid engine/market variant. Until verified, the game uses provisional tuning values (165 km/h forward cap, 80 km/h reverse cap; acceleration 68, handling 82, braking 74 and sound 70 out of 100). These are game-balance inputs, not Toyota factory specifications.

The Vitz model is loaded independently from the Corolla. Its visual length is fitted to a provisional 3.78 m target; inspect orientation, ground contact, wheel pivots, materials and proportions in the actual Android browser before acceptance. AI traffic retains the Corolla model. The Corolla's existing tuning and garage choice remain unchanged.
