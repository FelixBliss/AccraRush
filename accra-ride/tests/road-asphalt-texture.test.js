import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildAsphaltTextureData, createAsphaltTexture } from "../src/map/asphalt-texture.js";
import { createRoadMeshes } from "../src/map/three-road-renderer.js";

class Group {
  constructor() { this.children = []; this.userData = {}; }
  add(child) { this.children.push(child); }
}
class BufferGeometry {
  constructor() { this.attributes = {}; this.index = []; }
  setAttribute(name, value) { this.attributes[name] = value; }
  setIndex(value) { this.index = value; }
  computeVertexNormals() {}
  computeBoundingSphere() {}
}
class Float32BufferAttribute { constructor(array, itemSize) { this.array = array; this.itemSize = itemSize; } }
class Mesh { constructor(geometry, material) { this.geometry = geometry; this.material = material; this.userData = {}; } }
class Material { constructor(options) { this.options = options; } }
class DataTexture {
  constructor(data, width, height, format, type) {
    this.image = { data, width, height };
    this.format = format; this.type = type; this.userData = {};
  }
  dispose() { this.disposed = true; }
}
const mockThree = () => ({
  Group, BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial: Material, DataTexture,
  RGBAFormat: "rgba", UnsignedByteType: "ubyte", RepeatWrapping: "repeat",
  LinearFilter: "linear", LinearMipmapLinearFilter: "linear-mipmap-linear", SRGBColorSpace: "srgb"
});

test("asphalt albedo is deterministic, bounded, RGBA and visibly non-uniform", () => {
  const a = buildAsphaltTextureData({ width: 64, height: 64, seed: 1234 });
  const b = buildAsphaltTextureData({ width: 64, height: 64, seed: 1234 });
  const c = buildAsphaltTextureData({ width: 64, height: 64, seed: 5678 });
  assert.deepEqual(a.data, b.data);
  assert.notDeepEqual(a.data, c.data);
  assert.equal(a.data.length, 64 * 64 * 4);
  assert.equal(a.diagnostics.seamless, true);
  assert.equal(a.diagnostics.aggregateGrain, true);
  assert.ok(a.diagnostics.max - a.diagnostics.min >= 8);
  for (let i = 3; i < a.data.length; i += 4) assert.equal(a.data[i], 255);
  for (const channel of [0, 1, 2]) {
    for (let i = channel; i < a.data.length; i += 4) {
      assert.ok(a.data[i] >= 178 && a.data[i] <= 246);
    }
  }
});

test("asphalt texture configures repeat wrapping, mipmaps and sRGB colour space", () => {
  const THREE = mockThree();
  const texture = createAsphaltTexture(THREE, { width: 32, height: 32, seed: 7 });
  assert.equal(texture.image.width, 32);
  assert.equal(texture.image.height, 32);
  assert.equal(texture.wrapS, THREE.RepeatWrapping);
  assert.equal(texture.wrapT, THREE.RepeatWrapping);
  assert.equal(texture.minFilter, THREE.LinearMipmapLinearFilter);
  assert.equal(texture.magFilter, THREE.LinearFilter);
  assert.equal(texture.generateMipmaps, true);
  assert.equal(texture.colorSpace, THREE.SRGBColorSpace);
  assert.equal(texture.needsUpdate, true);
});

test("road batches share one asphalt texture and expose it for deterministic disposal", () => {
  const THREE = mockThree();
  const point = (x, z) => ({ x, y: 0, z });
  const network = { id: "asphalt-test", edges: [{
    id: "road-a", fromNodeId: "a", toNodeId: "b", osm: { highway: "primary" },
    lanes: [{ id: "f", direction: "forward", widthM: 3.5 }, { id: "r", direction: "reverse", widthM: 3.5 }],
    centerline: [point(0, 0), point(0, -30)]
  }] };
  const group = createRoadMeshes(THREE, network);
  const road = group.children.find(child => child.name === "osm-roads:primary");
  assert.ok(road?.material?.options?.map);
  assert.equal(road.material.options.roughness, 0.98);
  assert.equal(group.userData.asphaltTexture, true);
  assert.equal(group.userData.ownedTextures.length, 1);
  assert.equal(road.material.options.map, group.userData.ownedTextures[0]);
  group.userData.ownedTextures[0].dispose();
  assert.equal(group.userData.ownedTextures[0].disposed, true);
});

for (const areaId of ["lapaz", "accra-central", "circle-kaneshie"]) {
  test(`shared asphalt material renders on the ${areaId} road network`, async () => {
    const document = JSON.parse(await readFile(new URL(`../data/osm/${areaId}.network.json`, import.meta.url), "utf8"));
    let verified = false;
    for (const edge of document.network.edges) {
      const group = createRoadMeshes(mockThree(), { ...document.network, edges: [edge] });
      if (group.userData.edgeCount > 0) {
        const road = group.children.find(child => child.name.startsWith("osm-roads:"));
        assert.ok(road?.material?.options?.map, `${areaId} road must use the asphalt texture`);
        assert.equal(group.userData.asphaltTexture, true);
        for (const texture of group.userData.ownedTextures) texture.dispose();
        verified = true;
        break;
      }
      for (const texture of group.userData.ownedTextures) texture.dispose();
    }
    assert.ok(verified, `${areaId} must contain a renderable road edge for asphalt coverage validation`);
  });
}
