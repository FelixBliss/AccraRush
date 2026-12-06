# Terrain Stage 2 — real Accra elevation prototype

**Status:** In progress; isolated experiment only  
**Base:** `master`  
**Branch:** `terrain/stage-2-real-accra-dem`  
**Protected:** `accra-ride/3d-prototype.html`, road-network data, route manifests, vehicle logic, HUD and live scene remain unchanged.

## Objective

Replace Stage 1's synthetic elevation fixture with a real, geographically referenced elevation sample covering the existing AccraRush corridors. This stage proves data acquisition, coordinate registration, terrain generation and road-overlay alignment in a standalone prototype. It does not integrate terrain into live driving.

## Coverage target

The two existing route corridors are within the same one-degree geographic cell:

- Accra–Labadi route: approximately 5.5593–5.5644° N, 0.1974–0.1390° W.
- Lapaz–Madina route: approximately 5.6095–5.6732° N, 0.2507–0.1661° W.
- Candidate source cell: 5–6° N, 1–0° W (Copernicus tile key candidate `N05_00_W001_00`).

The candidate tile key is a geographic lookup, **not proof that the GLO-30 public bucket contains the tile**. Confirm object availability and inspect its GeoTIFF metadata before treating it as acquired. If the public GLO-30 tile is absent, use the official Copernicus Data Space download route or the public GLO-90 source for a coarse fallback; record the actual source and resolution used.

## Elevation source and limitations

Preferred source: Copernicus DEM GLO-30, subject to tile availability and its licence/attribution requirements.

Copernicus DEM is a **digital surface model (DSM)**, not bare-earth terrain. It can include buildings, vegetation and infrastructure. Its source measurements date primarily from 2011–2015, so it is suitable for broad landform context, not current road engineering, kerbs, potholes or building-scale detail. Do not use its height samples to claim surveyed road elevations.

Official references:

- Copernicus Data Space collection description: https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM
- AWS Open Data Registry and public bucket details: https://registry.opendata.aws/copernicus-dem/
- Digital Earth Africa technical access notes and tile naming: https://docs.digitalearthafrica.org/en/latest/data_specs/COP_DEM_specs.html

## Processing contract

1. Acquire the source GeoTIFF for the required cell(s); record URL, product, release, acquisition/production metadata, licence, checksum and retrieval date.
2. Inspect CRS, pixel size, NoData, vertical units/datum and raster bounds. Reject unexpected CRS or missing/invalid metadata.
3. Clip a buffered area around the existing route corridors. Keep the source raster out of the browser bundle.
4. Reproject/resample to a local metric grid using the same horizontal origin and axis convention as the existing OSM road graph. Document the transform; do not infer it from a visual match.
5. Preserve absolute source elevations in the processed artifact, then apply one documented local vertical offset for rendering. Do not silently exaggerate elevation.
6. Export a compact height grid plus a JSON manifest (bounds, dimensions, spacing, horizontal CRS/transform, vertical reference, NoData policy, source attribution and checksum).
7. Build a standalone Three.js terrain mesh in AccraRush coordinates: X east, Z south, Y up. North maps to negative Z.
8. Overlay the existing route centreline(s) as diagnostic geometry only. Measure horizontal registration and vertical separation; do not drape, reshape or move production road meshes in this stage.
9. Test missing-data edges, coastline/water handling, tile boundaries, mesh normals, clipping, floating/embedded road diagnostics, memory use and Android Chrome frame time.

## Required outputs

- A provenance-checked real elevation extract (or a recorded reason why the preferred public tile is unavailable).
- A deterministic raster-to-game-grid preprocessing script.
- A manifest and checksums for the processed grid.
- A standalone Stage 2 browser prototype with route overlays and diagnostic readouts.
- Automated tests for coordinate transforms, raster bounds, NoData handling, sampling and deterministic output.
- Android Chrome review before any proposal to integrate terrain with live roads.

## Non-negotiable safeguards

- No production game entry/module, road graph, route manifest, road mesh, vehicle, steering, HUD or gameplay edits.
- No synthetic data may be labelled as real elevation.
- No route centreline may be altered to make it fit the DEM.
- No missing or unavailable tile may be replaced with guessed heights.
- No PR merge or production integration until the real-data prototype, automated checks and Android review pass.


## Stage 2 implementation added

This branch now contains the first executable Stage 2 scaffold:

- `prepare_dem_tiles.py` converts a locally acquired Copernicus GLO-30 GeoTIFF into deterministic XYZ Terrarium PNG tiles in EPSG:3857.
- `index.html` loads `three-map-terrain@3.5.4` with Three.js `0.160.0`, supplies a custom `ElevationSource.load()`, and renders the resulting terrain in AccraRush's Y-up coordinate convention.
- The viewer reads the existing Accra–Labadi and Lapaz–Madina route manifests and draws their OSM route centre-lines as diagnostic overlays sampled against the DEM. It does not load or modify live road meshes.
- The viewer has no synthetic fallback. Missing processed tiles produce an explicit error rather than invented terrain.
- The input GeoTIFF remains outside the browser bundle. Only the derived XYZ PNG tiles and their manifest belong under `accra-ride/data/terrain-stage-2/`.

### Acquire and process the source

The candidate GLO-30 COG object URL is:

`https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N05_00_W001_00_DEM/Copernicus_DSM_COG_10_N05_00_W001_00_DEM.tif`

This URL follows the documented Copernicus tile naming scheme and is also used by an independent Accra terrain project. A live Firecrawl request reached the object and identified its response as `image/tiff`, confirming that the URL is serving a TIFF response. **The raw bytes have not yet been acquired and checksummed in this session.** The Stage 2 GitHub Actions workflow now performs the actual download, processing and manifest validation on the isolated branch. If that download fails, test the official GLO-90 object and clearly record the coarser resolution instead of fabricating a GLO-30 result.

Example local workflow (run from repository root):

```bash
python -m venv .venv
. .venv/bin/activate
python -m pip install rasterio numpy mercantile Pillow
mkdir -p data/source-dem
curl -fL --retry 3 \
  'https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N05_00_W001_00_DEM/Copernicus_DSM_COG_10_N05_00_W001_00_DEM.tif' \
  -o data/source-dem/copernicus-glo30-N05-W001.tif
python accra-ride/prototypes/terrain-stage-2/prepare_dem_tiles.py \
  --input data/source-dem/copernicus-glo30-N05-W001.tif \
  --out accra-ride/data/terrain-stage-2
```

Serve the repository using its normal static web server and open:

`/prototypes/terrain-stage-2/index.html`

The viewer expects the generated manifest at `/data/terrain-stage-2/manifest.json` and tiles under `/data/terrain-stage-2/tiles/{z}/{x}/{y}.png`. Keep the source GeoTIFF outside the published site. The script writes a manifest with source checksum, raster metadata, tile checksums, bounds, resampling method and NoData policy. It writes `manifest.json` at the output root and the PNG tiles under its `tiles/` child.

### Library-specific integration notes

The Copernicus heights are orthometric metres referenced to the EGM2008 geoid (EPSG:3855); this vertical reference is recorded in the generated manifest. The viewer uses the library's documented custom elevation loader. Copernicus float elevations are first reprojected into Web Mercator XYZ tiles and encoded as Terrarium RGB, which is the library's supported custom elevation encoding. The map terrain is then rotated by `-π/2` around X: package Z-up becomes game Y-up, package north (+Y) becomes game north (-Z). See the library's [ElevationSource implementation](https://github.com/whidrubeld/three-map-terrain/blob/master/src/sources/ElevationSource.class.ts) and [README](https://github.com/whidrubeld/three-map-terrain).

### Current verification state

- Repository code for the custom `ElevationSource.load()` contract and map constructor was inspected.
- The preprocessing script and standalone viewer have been committed to this isolated branch.
- **Source URL check:** live fetch returned `image/tiff`; raw data acquisition and checksum remain pending the branch workflow.
- **Not yet verified:** generated tile files, browser rendering with real Accra heights, route-overlay alignment, Android Chrome performance. The automated encoding and XYZ projection unit tests are present but have not yet been run in this environment.
- No production game code, route manifest, or `master` branch has been changed.
