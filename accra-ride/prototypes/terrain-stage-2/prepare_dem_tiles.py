#!/usr/bin/env python3
"""Build a small XYZ Terrarium tile set from a Copernicus GLO-30 GeoTIFF.

Dependencies: rasterio, numpy, Pillow.
The input GeoTIFF is deliberately kept outside the browser bundle.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image
from rasterio.warp import Resampling, reproject
from rasterio.transform import from_bounds
from rasterio.crs import CRS
from datetime import datetime, timezone

DEFAULT_BOUNDS = (-0.2510, 5.5580, -0.1380, 5.6745)  # west, south, east, north; route buffer
TILE_SIZE = 256
WEB_MERCATOR_HALF_WORLD = 20037508.342789244


def lon_to_tile_x(lon: float, zoom: int) -> float:
    return (lon + 180.0) / 360.0 * (2 ** zoom)


def lat_to_tile_y(lat: float, zoom: int) -> float:
    radians = math.radians(lat)
    return (1.0 - math.asinh(math.tan(radians)) / math.pi) * 0.5 * (2 ** zoom)


def xyz_tile_bounds(x: int, y: int, zoom: int):
    span = (2.0 * WEB_MERCATOR_HALF_WORLD) / (2 ** zoom)
    left = -WEB_MERCATOR_HALF_WORLD + x * span
    right = left + span
    top = WEB_MERCATOR_HALF_WORLD - y * span
    bottom = top - span
    return left, bottom, right, top


def xyz_tiles(bounds, zoom: int):
    west, south, east, north = bounds
    n = 2 ** zoom
    x0 = max(0, min(n - 1, math.floor(lon_to_tile_x(west, zoom))))
    x1 = max(0, min(n - 1, math.floor(lon_to_tile_x(math.nextafter(east, -math.inf), zoom))))
    y0 = max(0, min(n - 1, math.floor(lat_to_tile_y(north, zoom))))
    y1 = max(0, min(n - 1, math.floor(lat_to_tile_y(math.nextafter(south, math.inf), zoom))))
    return [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def terrarium_rgba(elevation: np.ndarray, valid: np.ndarray) -> np.ndarray:
    safe = np.where(valid, elevation, 0.0)
    encoded = np.clip(np.rint((safe + 32768.0) * 256.0), 0, 16777215).astype(np.uint32)
    rgba = np.empty((*safe.shape, 4), dtype=np.uint8)
    rgba[..., 0] = (encoded >> 16) & 255
    rgba[..., 1] = (encoded >> 8) & 255
    rgba[..., 2] = encoded & 255
    rgba[..., 3] = np.where(valid, 255, 0).astype(np.uint8)
    return rgba


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, type=Path, help="Source Copernicus GLO-30 COG GeoTIFF")
    parser.add_argument("--out", required=True, type=Path, help="Output folder for XYZ PNG tiles and manifest")
    parser.add_argument("--zoom", type=int, default=12, help="XYZ tile zoom; default 12")
    parser.add_argument("--bounds", nargs=4, type=float, default=DEFAULT_BOUNDS,
                        metavar=("WEST", "SOUTH", "EAST", "NORTH"))
    args = parser.parse_args()

    if not args.input.is_file():
        raise SystemExit(f"Input GeoTIFF not found: {args.input}")
    west, south, east, north = args.bounds
    if not (-180 <= west < east <= 180 and -85 <= south < north <= 85):
        raise SystemExit("Invalid geographic bounds")
    if not 0 <= args.zoom <= 22:
        raise SystemExit("Zoom must be between 0 and 22")

    args.out.mkdir(parents=True, exist_ok=True)
    web_mercator = CRS.from_epsg(3857)
    produced: list[dict] = []

    with rasterio.open(args.input) as source:
        if source.crs is None:
            raise SystemExit("Source DEM has no CRS; refusing to guess")
        if source.count < 1:
            raise SystemExit("Source DEM has no elevation band")
        source_nodata = source.nodata
        source_bounds = source.bounds
        source_crs = source.crs.to_string()
        source_resolution = list(source.res)
        source_unit = source.units[0] if source.units else None
        source_tags = source.tags()
        if source_unit not in (None, "m", "metre", "meter", "metres", "meters"):
            raise SystemExit(f"Unexpected vertical unit {source_unit!r}; convert explicitly first")

        tiles = xyz_tiles((west, south, east, north), args.zoom)
        if not tiles:
            raise SystemExit("No XYZ tiles intersect the requested bounds")

        for tile_x, tile_y in tiles:
            left, bottom, right, top = xyz_tile_bounds(tile_x, tile_y, args.zoom)
            dst_transform = from_bounds(left, bottom, right, top,
                                         TILE_SIZE, TILE_SIZE)
            elevation = np.full((TILE_SIZE, TILE_SIZE), np.nan, dtype=np.float32)
            reproject(
                source=rasterio.band(source, 1),
                destination=elevation,
                src_transform=source.transform,
                src_crs=source.crs,
                src_nodata=source_nodata,
                dst_transform=dst_transform,
                dst_crs=web_mercator,
                dst_nodata=np.nan,
                resampling=Resampling.bilinear,
            )
            valid = np.isfinite(elevation)
            if not valid.any():
                continue
            rgba = terrarium_rgba(elevation, valid)
            tile_path = args.out / "tiles" / str(args.zoom) / str(tile_x) / f"{tile_y}.png"
            tile_path.parent.mkdir(parents=True, exist_ok=True)
            Image.fromarray(rgba, mode="RGBA").save(tile_path, optimize=True)
            produced.append({
                "z": args.zoom, "x": tile_x, "y": tile_y,
                "path": tile_path.relative_to(args.out).as_posix(),
                "sha256": sha256(tile_path),
                "valid_pixels": int(valid.sum()),
                "min_elevation_m": float(np.nanmin(elevation)),
                "max_elevation_m": float(np.nanmax(elevation)),
            })

    if not produced:
        raise SystemExit("No valid elevation pixels were produced; inspect source coverage and bounds")

    manifest = {
        "schema": "accrarush-terrain-stage-2/1",
        "source": {
            "product": "Copernicus DEM GLO-30 Public",
            "source_file": args.input.name,
            "source_sha256": sha256(args.input),
            "horizontal_crs": source_crs,
            "source_bounds": [source_bounds.left, source_bounds.bottom, source_bounds.right, source_bounds.top],
            "source_pixel_size": source_resolution,
            "vertical_unit": source_unit or "m",
            "vertical_reference": "EGM2008 geoid (orthometric height; EPSG:3855), per Copernicus DEM product specification",
            "source_nodata": source_nodata,
            "tags": source_tags,
            "model": "DSM; includes surface objects such as vegetation and buildings",
            "retrieved_at_utc": datetime.now(timezone.utc).isoformat(),
        },
        "processing": {
            "target_crs": "EPSG:3857",
            "encoding": "Mapzen Terrarium RGB; elevation_m = R*256 + G + B/256 - 32768",
            "resampling": "bilinear",
            "tile_size": TILE_SIZE,
            "zoom": args.zoom,
            "bounds_wsen": [west, south, east, north],
            "vertical_exaggeration": 1.0,
            "nodata_policy": "source NoData pixels are encoded as 0 m because three-map-terrain decodes RGB and ignores alpha; verify inland voids and coastline before acceptance",
        },
        "tiles": produced,
    }
    manifest_path = args.out / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(json.dumps({"manifest": str(manifest_path), "tiles": len(produced),
                      "source_sha256": manifest["source"]["source_sha256"]}, indent=2))


if __name__ == "__main__":
    main()
