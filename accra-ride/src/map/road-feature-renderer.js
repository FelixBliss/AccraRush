/**
 * Renders real OSM road features (see road-features.js) as one batched vertex-coloured mesh:
 * zebra crossings, signal poles/heads, stop/give-way/other signs, bollards, speed humps and
 * guard-rail style barriers. Only features that selectRoadFeatures() matched to the selected
 * graph are drawn, at their OSM positions.
 */
const COLORS = {
  stripe: [0.93, 0.92, 0.85], pole: [0.32, 0.34, 0.36], signalHead: [0.08, 0.09, 0.1], signalRed: [0.9, 0.12, 0.1],
  stop: [0.8, 0.08, 0.08], giveWay: [0.95, 0.95, 0.95], sign: [0.1, 0.35, 0.75], bollard: [0.9, 0.9, 0.9],
  hump: [0.9, 0.75, 0.1], rail: [0.62, 0.65, 0.68], lamp: [0.95, 0.9, 0.7], gantry: [0.45, 0.47, 0.5],
  panel: [0.05, 0.45, 0.25], shelter: [0.2, 0.45, 0.6], bench: [0.45, 0.3, 0.18], camera: [0.85, 0.85, 0.85], walk: [0.62, 0.62, 0.6]
};

import { MeshBatch } from "./mesh-batch.js";
import { ROAD_SURFACE_Y, GROUND_Y, MARKING_LIFT_Y, DEPTH_BIAS, RENDER_ORDER } from "./road-surface-contract.js";

/** Height and along-road slope of an edge's centreline at the point nearest (x, z). */
function edgeSurface(edge, x, z) {
  const pts = edge.centerline;
  let best = null;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz, len = Math.sqrt(l2);
    if (!len) continue;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
    const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    if (!best || d < best.d) best = { d, y: a.y + (b.y - a.y) * t, ux: dx / len, uz: dz / len, slope: (b.y - a.y) / len };
  }
  return best || { d: 0, y: 0, ux: 1, uz: 0, slope: 0 };
}

const roadWidth = edge => Math.max(3, (edge.lanes || []).reduce((s, l) => s + (l.widthM || 3.5), 0));

export function createRoadFeatureMeshes(THREE, features, network) {
  if (!THREE?.BufferGeometry || !THREE?.Mesh) throw new Error("Three.js is required");
  const group = new THREE.Group();
  const edges = new Map(network.edges.map(e => [e.id, e]));
  const batch = new MeshBatch({ colors: true }), decals = new MeshBatch({ colors: true });
  // Explicit per-face normals (flat shading): computeVertexNormals() averaged across shared box corners and lit every pole rounded.
  const box = (cx, cy, cz, sx, sy, sz, yaw, color, grade = 0, target = batch) => target.box(cx, cy, cz, sx, sy, sz, yaw, { color, grade });
  const counts = {};
  const isLifted = edge => Boolean(edge.elevation);
  for (const f of features) {
    const edge = edges.get(f.edgeId);
    if (!edge) continue;
    const width = roadWidth(edge), hw = width / 2, lifted = isLifted(edge);
    const dx = f.heading?.x ?? 1, dz = f.heading?.z ?? 0, yaw = Math.atan2(dx, dz);
    const nx = -dz, nz = dx; // left normal
    counts[f.kind] = (counts[f.kind] || 0) + 1;
    if (f.kind === "barrier" && f.line) {
      for (let i = 1; i < f.line.length; i++) {
        const a = f.line[i - 1], b = f.line[i], len = Math.hypot(b.x - a.x, b.z - a.z);
        if (len < 0.1) continue;
        const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, surf = edgeSurface(edge, mx, mz), base = surf.y + ROAD_SURFACE_Y;
        const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len, grade = surf.slope * (ux * surf.ux + uz * surf.uz);
        box(mx, base + 0.55, mz, 0.12, 0.35, len, Math.atan2(ux, uz), COLORS.rail, grade);
        box(mx, base + 0.2, mz, 0.06, 0.4, len, Math.atan2(ux, uz), COLORS.pole, grade);
      }
      continue;
    }
    if (f.kind === "sidewalk" && f.line) {
      for (let i = 1; i < f.line.length; i++) {
        const a = f.line[i - 1], b = f.line[i], len = Math.hypot(b.x - a.x, b.z - a.z);
        if (len < 0.1) continue;
        const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, surf = edgeSurface(edge, mx, mz), ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
        // Kerb: from the terrain up to 0.14 m above the asphalt top's reference, so it is never a floating slab.
        const bottom = lifted ? surf.y + ROAD_SURFACE_Y : surf.y + GROUND_Y, top = surf.y + ROAD_SURFACE_Y + 0.11;
        box(mx, (bottom + top) / 2, mz, 1.6, top - bottom, len, Math.atan2(ux, uz), COLORS.walk, surf.slope * (ux * surf.ux + uz * surf.uz));
      }
      continue;
    }
    const p = f.position;
    if (!p) continue;
    const surf = edgeSurface(edge, p.x, p.z), base = surf.y + ROAD_SURFACE_Y;
    if (f.kind === "crossing") {
      const n = Math.max(3, Math.floor(width / 1.0)), grade = surf.slope * (dx * surf.ux + dz * surf.uz);
      for (let i = 0; i < n; i++) {
        const off = -hw + (i + 0.5) * (width / n);
        // Paint decal on the asphalt: 4 mm thick, depth-biased like every other marking, sloped with the road.
        box(p.x + nx * off, base + MARKING_LIFT_Y / 2 + 0.002, p.z + nz * off, width / n * 0.5, 0.004, 3, yaw, COLORS.stripe, grade, decals);
      }
      continue;
    }
    if (f.kind === "speed_hump") { box(p.x, base + 0.04, p.z, width, 0.08, 0.7, yaw + Math.PI / 2, COLORS.hump, surf.slope * (dx * surf.ux + dz * surf.uz)); continue; }
    // Poles stand at the road edge on the side the OSM node lies on (right-hand side if on the centreline).
    const side = f.side ?? -1; // +1 = left of travel
    // On a deck the ledge ends 0.5 m past the carriageway edge, so keep furniture on it; on the ground use the verge.
    const dist = Math.max(f.offsetM ?? 0, hw + (lifted ? 0.3 : 0.7));
    const cx = p.x - nx * side * (f.offsetM ?? 0), cz = p.z - nz * side * (f.offsetM ?? 0); // point on the centreline
    const px = cx + nx * side * dist, pz = cz + nz * side * dist;
    const cs = edgeSurface(edge, cx, cz), cbase = cs.y + ROAD_SURFACE_Y;
    const pole = (x, z, h, w, d, yawv, color) => {
      const foot = lifted ? edgeSurface(edge, x, z).y + ROAD_SURFACE_Y : edgeSurface(edge, x, z).y + GROUND_Y + 0.02;
      box(x, foot + h / 2, z, w, h, d, yawv, color);
    };
    if (f.kind === "gantry") {
      // Full-width overhead structure: paired legs, base plates, twin cross-beams and sign panels spanning the carriageway.
      for (const sd of [-1, 1]) {
        const gx = cx + nx * sd * (hw + 1), gz = cz + nz * sd * (hw + 1);
        const foot = lifted ? cbase : cs.y + GROUND_Y + 0.02, up = cbase + 6.5 - foot;
        box(gx, foot + up / 2, gz, 0.42, up, 0.42, yaw, COLORS.gantry);
        box(gx, foot + 0.11, gz, 0.9, 0.22, 0.9, yaw, COLORS.gantry);
        box(gx, cbase + 5.75, gz, 0.62, 0.16, 0.62, yaw, COLORS.gantry);
      }
      box(cx, cbase + 6.25, cz, width + 3.0, 0.42, 0.5, yaw, COLORS.gantry);
      box(cx, cbase + 5.82, cz, width + 2.6, 0.18, 0.28, yaw, COLORS.gantry);
      const panelCount = Math.max(2, Math.min(4, Math.ceil(width / 2.8)));
      const panelWidth = (width + 1.8) / panelCount;
      for (let i = 0; i < panelCount; i++) {
        const offset = (i - (panelCount - 1) / 2) * panelWidth;
        const sx = cx + nx * offset - dx * 0.34, sz = cz + nz * offset - dz * 0.34;
        box(sx, cbase + 5.05, sz, panelWidth - 0.12, 1.35, 0.12, yaw, COLORS.panel);
        // White lane/direction legend bars keep the overhead signs legible at game scale.
        box(sx, cbase + 5.22, sz - dz * 0.075, panelWidth * 0.42, 0.08, 0.025, yaw, COLORS.giveWay);
        box(sx, cbase + 4.94, sz - dz * 0.075, panelWidth * 0.25, 0.07, 0.025, yaw, COLORS.giveWay);
      }
      continue;
    }
    const pb = lifted ? edgeSurface(edge, px, pz).y + ROAD_SURFACE_Y : edgeSurface(edge, px, pz).y + ROAD_SURFACE_Y; // height reference for elevated parts
    if (f.kind === "street_lamp") {
      pole(px, pz, pb + 7 - (lifted ? pb : edgeSurface(edge, px, pz).y + GROUND_Y + 0.02), 0.16, 0.16, yaw, COLORS.pole);
      box(px - nx * side * 0.8, pb + 7, pz - nz * side * 0.8, 1.6, 0.1, 0.12, yaw + Math.PI / 2, COLORS.pole);
      box(px - nx * side * 1.5, pb + 6.9, pz - nz * side * 1.5, 0.45, 0.14, 0.25, yaw + Math.PI / 2, COLORS.lamp);
      continue;
    }
    if (f.kind === "bus_stop") {
      for (const sd of [-1, 1]) pole(px + dx * sd * 1.4, pz + dz * sd * 1.4, 2.4 + (lifted ? 0 : ROAD_SURFACE_Y - GROUND_Y - 0.02), 0.1, 0.1, yaw, COLORS.pole);
      box(px, pb + 2.45, pz, 1.8, 0.1, 3.2, yaw, COLORS.shelter);
      box(px, pb + 0.45, pz, 0.5, 0.1, 2.4, yaw, COLORS.bench);
      continue;
    }
    const tall = h => h + (lifted ? 0 : ROAD_SURFACE_Y - GROUND_Y - 0.02); // pole height measured from its foot
    if (f.kind === "speed_camera") {
      pole(px, pz, tall(5), 0.14, 0.14, yaw, COLORS.pole);
      box(px - dx * 0.2, pb + 5.1, pz - dz * 0.2, 0.3, 0.3, 0.6, yaw, COLORS.camera);
      continue;
    }
    if (f.kind === "traffic_signals") {
      pole(px, pz, tall(5.2), 0.14, 0.14, yaw, COLORS.pole);
      box(px, pb + 4.7, pz, 0.38, 1.1, 0.3, yaw, COLORS.signalHead);
      box(px - dx * 0.17, pb + 5.05, pz - dz * 0.17, 0.2, 0.2, 0.05, yaw, COLORS.signalRed);
    } else if (f.kind === "stop_sign" || f.kind === "give_way_sign" || f.kind === "sign") {
      pole(px, pz, tall(2.4), 0.08, 0.08, yaw, COLORS.pole);
      const color = f.kind === "stop_sign" ? COLORS.stop : f.kind === "give_way_sign" ? COLORS.giveWay : COLORS.sign;
      box(px - dx * 0.06, pb + 2.35, pz - dz * 0.06, 0.7, 0.7, 0.05, yaw, color);
    } else if (f.kind === "bollard") {
      box(p.x, base + 0.45, p.z, 0.2, 0.9, 0.2, yaw, COLORS.bollard);
    }
  }
  // Sidewalks mapped as OSM tags on the road itself (sidewalk=left|right|both), unless a mapped footway already covers the edge.
  // A grade-separated deck has no pavement beside it (the ledge and guardrail are built with the deck), so skip lifted edges.
  const covered = new Set(features.filter(x => x.kind === "sidewalk").map(x => x.edgeId));
  for (const edge of network.edges) {
    const tag = edge.osm?.sidewalk;
    if (!["left", "right", "both"].includes(tag) || covered.has(edge.id) || !(edge.centerline?.length >= 2) || isLifted(edge)) continue;
    const hw = roadWidth(edge) / 2, sides = tag === "both" ? [1, -1] : [tag === "left" ? 1 : -1];
    for (let i = 1; i < edge.centerline.length; i++) {
      const a = edge.centerline[i - 1], b = edge.centerline[i], len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 0.5) continue;
      const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len, off = hw + 1.0, slope = (b.y - a.y) / len;
      const mid = (a.y + b.y) / 2, bottom = mid + GROUND_Y, top = mid + ROAD_SURFACE_Y + 0.11;
      for (const sd of sides) box((a.x + b.x) / 2 - uz * sd * off, (bottom + top) / 2, (a.z + b.z) / 2 + ux * sd * off, 1.6, top - bottom, len, Math.atan2(ux, uz), COLORS.walk, slope);
      counts.sidewalk_tagged = (counts.sidewalk_tagged || 0) + 1;
    }
  }
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05 });
  const decalMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, ...DEPTH_BIAS.marking });
  const mesh = new THREE.Mesh(batch.toGeometry(THREE), material);
  mesh.name = "osm-road-features";
  mesh.renderOrder = RENDER_ORDER.feature;
  mesh.userData = { counts, featureCount: features.length };
  if (batch.positions.length) group.add(mesh);
  const decalMesh = new THREE.Mesh(decals.toGeometry(THREE), decalMaterial);
  decalMesh.name = "osm-road-feature-decals";
  decalMesh.renderOrder = RENDER_ORDER.marking;
  if (decals.positions.length) group.add(decalMesh);
  group.userData = { counts, featureCount: features.length };
  return group;
}
