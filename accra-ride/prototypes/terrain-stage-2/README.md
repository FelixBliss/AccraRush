# Terrain Stage 2 — real Accra elevation prototype

**Status:** Real-data pipeline and headless browser validation pass; Android review pending  
**Base:** `master`  
**Branch:** `terrain/stage-2-real-accra-dem`  
**Draft PR:** https://github.com/FelixBliss/AccraRush/pull/76  
**Protected:** `accra-ride/3d-prototype.html`, road-network data, route manifests, vehicle logic, HUD and live scene remain unchanged.

## Objective

Evaluate `whidrubeld/three-map-terrain@3.5.4` against real Accra elevation data, while retaining AccraRush's Three.js `0.160.0` runtime and coordinate convention. This is a standalone prototype, not a production terrain integration.

## Acquired source and processed coverage

The Copernicus GLO-30 public COG for tile `N05_00_W001_00` was successfully downloaded by the Stage 2 GitHub Actions workflow and processed. The source GeoTIFF is not committed to the repository; only the compact derived PNG tiles and their manifest are included.

- Source: Copernicus DEM GLO-30 Public, a roughly 30 m / 1 arc-second digital surface model.
- Source CRS: EPSG:4326; source pixel size: 0.0002777778°.
- Vertical reference: EGM2008 geoid; orthometric elevations in metres.
- Source SHA-256: `149c3b27ad1009c991ab52d97e38a878dd3fe97a20b583a51e17aacaa0a8634d`.
- Output: four 256×256 XYZ Terrarium tiles at zoom 12, in EPSG:3857.
- Output bounds: west `-0.2510`, south `5.5580`, east `-0.1380`, north `5.6745`.
- Elevation range across the tiles: 0–189.36 m; vertical exaggeration: 1.0×.
- Every generated tile has 65,536 decoded pixels. Individual tile checksums and source metadata are in `accra-ride/data/terrain-stage-2/manifest.json`.

The generated tiles cover both existing route corridors. The browser test sampled all route centre-line vertices against the terrain: **386/386 Accra–Labadi and 474/474 Lapaz–Madina**.

## Source limitations

Copernicus GLO-30 is a **DSM**, not bare-earth terrain. It can include buildings, vegetation and infrastructure. It is suitable for broad landform context, not current road engineering, kerbs, potholes or surveyed road heights. Do not use its height samples to claim precise road elevations.

Official references:

- Copernicus Data Space collection description: https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM
- AWS Open Data Registry and public bucket details: https://registry.opendata.aws/copernicus-dem/
- Digital Earth Africa technical access notes and tile naming: https://docs.digitalearthafrica.org/en/latest/data_specs/COP_DEM_specs.html

## Implementation

- `prepare_dem_tiles.py` deterministically reprojects the source GeoTIFF to EPSG:3857 and encodes 256px XYZ Terrarium PNG tiles.
- `index.html` loads `three-map-terrain@3.5.4` with Three.js `0.160.0`, using the library's custom `ElevationSource.load()` contract.
- The viewer uses the package's terrain-surface position API to draw existing OSM route centre-lines as diagnostic overlays. It does not load or modify live road meshes.
- The package's Z-up XY terrain is rotated by `-π/2) around X: east maps to game +X, north to game -Z, and elevation to game +Y.
- The input GeoTIFF remains outside the browser bundle. Only derived tiles and the manifest are included under `accra-ride/data/terrain-stage-2/`.
- There is no synthetic fallback. Missing DEM tiles are treated as errors.

### Reproduce locally

Run from the repository root:

```bash
python -m venv .venv
. .venv/bin/activate
python -m pip install rasterio numpy Pillow
mkdir -p data/source-dem
curl -fL --retry 3 \
  'https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N05_00_W001_00_DEM/Copernicus_DSM_COG_10_N05_00_W001_00_DEM.tif' \
  -o data/source-dem/copernicus-glo30-N05-W001.tif
python -m unittest discover -s accra-ride/prototypes/terrain-stage-2 -p 'test_*.py' -v
python accra-ride/prototypes/terrain-stage-2/prepare_dem_tiles.py \
  --input data/source-dem/copernicus-glo30-N05-W001.tif \
  --out accra-ride/data/terrain-stage-2
```

Serve the `accra-ride` directory with the project's static server and open `/prototypes/terrain-stage-2/index.html`. The viewer reads the manifest at `/data/terrain-stage-2/manifest.json` and tiles at `/data/terrain-stage-2/tiles/{z}/{x}/{y}.png`.

## Verification

<badge>Passed</badge> **Automated Stage 2 checks**
- Terrarium encoding/decoding and NoData policy unit tests.
- XYZ tile projection and Accra coverage tests.
- Live Copernicus COG download, processing and manifest/tile checksum validation.
- Headless Chromium viewer test: four real elevation tiles loaded; both route overlays sampled successfully (860/860 route vertices).
- Existing AccraRush web build and core regression checks pass on the PR branch.

**Still required before acceptance:** inspect the rendered terrain visually, then test it in Chrome on the user's Android device for visual quality, memory and frame-time impact. The DSM is not a substitute for surveyed road elevations.

## Non-negotiable safeguards

- No production game entry/module, road graph, route manifest, road mesh, vehicle, steering, HUD or gameplay edits.
- No route centreline may be altered to make it fit the DEM.
- No missing or unavailable tile may be replaced with guessed heights.
- No PR merge or production integration until visual inspection and Android Chrome review pass.
