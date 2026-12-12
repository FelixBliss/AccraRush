import importlib.util
import unittest
from pathlib import Path

import numpy as np

SCRIPT = Path(__file__).with_name("prepare_dem_tiles.py")
SPEC = importlib.util.spec_from_file_location("prepare_dem_tiles", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
assert SPEC and SPEC.loader
SPEC.loader.exec_module(MODULE)


class TerrariumEncodingTests(unittest.TestCase):
    def test_round_trip_known_elevations(self):
        values = np.array([[-20.5, 0.0, 12.25, 153.75]], dtype=np.float32)
        valid = np.ones(values.shape, dtype=bool)
        rgba = MODULE.terrarium_rgba(values, valid)
        pixels = rgba.astype(np.float32)
        decoded = pixels[..., 0] * 256 + pixels[..., 1] + pixels[..., 2] / 256 - 32768
        np.testing.assert_allclose(decoded, values, atol=1 / 512)

    def test_xyz_bounds_are_ordered_and_match_zoom_scale(self):
        left, bottom, right, top = MODULE.xyz_tile_bounds(2048, 2048, 12)
        self.assertLess(left, right)
        self.assertLess(bottom, top)
        self.assertAlmostEqual(right - left, 9783.93962050256, places=5)

    def test_route_extent_resolves_to_xyz_tiles(self):
        tiles = MODULE.xyz_tiles((-0.2510, 5.5580, -0.1380, 5.6745), 12)
        self.assertGreaterEqual(len(tiles), 4)
        self.assertTrue(all(0 <= x < 4096 and 0 <= y < 4096 for x, y in tiles))

    def test_nodata_encodes_as_zero_metres_not_invalid_rgb(self):
        values = np.array([[42.0, np.nan]], dtype=np.float32)
        valid = np.array([[True, False]])
        rgba = MODULE.terrarium_rgba(values, valid)
        pixels = rgba.astype(np.float32)
        decoded = pixels[..., 0] * 256 + pixels[..., 1] + pixels[..., 2] / 256 - 32768
        self.assertAlmostEqual(float(decoded[0, 0]), 42.0, delta=1 / 512)
        self.assertEqual(float(decoded[0, 1]), 0.0)
        self.assertEqual(int(rgba[0, 1, 3]), 0)


if __name__ == "__main__":
    unittest.main()
