/**
 * Small, deterministic, seamless asphalt albedo for the existing batched road mesh.
 * The generated map is a neutral aggregate/grain base, not a claim to reproduce a
 * surveyed Accra road surface. A locally matched PBR set can replace it later.
 */
const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
function hashNoise(x, y, seed) {
  let hash = Math.imul((x ^ seed) >>> 0, 0x45d9f3b);
  hash = Math.imul((hash ^ y) >>> 0, 0x45d9f3b);
  hash ^= hash >>> 16;
  return (hash >>> 0) / 0xffffffff * 2 - 1;
}

export function buildAsphaltTextureData({ width = 256, height = 256, seed = 0xACCA2026 } = {}) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 16 || height < 16 ||
      width > 2048 || height > 2048 || !Number.isInteger(seed)) {
    throw new Error("Asphalt texture dimensions must be integers from 16 to 2048 and seed must be an integer");
  }
  const data = new Uint8Array(width * height * 4);
  const phaseSeed = Math.imul(seed >>> 0, 0x9e3779b1) >>> 0;
  const phase = (phaseSeed / 0xffffffff) * TAU;
  const harmonics = [
    [1, 2, 5.2, 0.1], [2, 3, 4.1, 1.3], [5, 2, 2.8, 2.1],
    [11, 13, 2.0, 0.7], [29, 23, 1.5, 1.8], [61, 47, 1.1, 2.7],
    [97, 131, 0.8, 0.4], [173, 149, 0.6, 2.4]
  ];
  let min = 255, max = 0, total = 0;
  for (let y = 0; y < height; y++) {
    const v = y / height;
    for (let x = 0; x < width; x++) {
      const u = x / width;
      let grain = 0;
      for (const [fx, fy, amplitude, offset] of harmonics) {
        grain += Math.sin(TAU * (fx * u + fy * v) + phase + offset) * amplitude;
      }
      // A very low-contrast binder variation keeps the surface from reading as a flat fill.
      const binder = Math.sin(TAU * (3 * u - 2 * v) + phase * 0.73) * 2.4;
      // Fine deterministic aggregate speckle adds the granular breakup visible on
      // bituminous roads while keeping the compact tile inexpensive on mobile.
      const aggregate = hashNoise(x, y, seed >>> 0) * 4.2;
      const clusteredGrain = hashNoise(Math.floor(x / 2), Math.floor(y / 2), (seed ^ 0x51f15e) >>> 0) * 2.1;
      const value = clamp(Math.round(220 + grain + binder + aggregate + clusteredGrain), 178, 246);
      const index = (y * width + x) * 4;
      data[index] = value;
      data[index + 1] = value;
      data[index + 2] = value;
      data[index + 3] = 255;
      min = Math.min(min, value);
      max = Math.max(max, value);
      total += value;
    }
  }
  return {
    data, width, height, channels: 4,
    diagnostics: { min, max, mean: total / (width * height), seamless: true, seed: seed >>> 0, aggregateGrain: true }
  };
}

export function createAsphaltTexture(THREE, options = {}) {
  if (typeof THREE?.DataTexture !== "function") throw new Error("Three.js DataTexture is required");
  const source = buildAsphaltTextureData(options);
  const texture = new THREE.DataTexture(
    source.data, source.width, source.height, THREE.RGBAFormat, THREE.UnsignedByteType
  );
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  texture.userData = {
    kind: "accrarush-procedural-asphalt-albedo",
    worldRepeatM: 8,
    diagnostics: source.diagnostics
  };
  return texture;
}
