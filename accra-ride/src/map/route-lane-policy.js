export const PLAYABLE_ROUTE_LANE_POLICY = Object.freeze({
  enabled: true,
  scope: "playable-route-only",
  maxLanesPerDirection: 3,
  allowedLaneCounts: Object.freeze([1, 2, 3]),
  preserveOsmSourceTags: true,
  preserveGlobalNavigation: true
});

/**
 * Route-local lane placement policy.
 *
 * Lane geometry is derived from the edge's RD-02 lane records. When a route
 * carries a routeScopedLanes overlay, it is used for rendering/placement only;
 * navigation continues to consume edge.lanes and therefore keeps OSM legality.
 */

function laneRecords(edge) {
  return Array.isArray(edge?.routeScopedLanes) ? edge.routeScopedLanes :
    Array.isArray(edge?.lanes) ? edge.lanes : [];
}

function directionFor(pose) {
  return pose?.direction === "reverse" ? "reverse" : "forward";
}

export function directionalRouteLanes(pose) {
  const lanes = laneRecords(pose?.edge);
  const direction = directionFor(pose);
  let matching = lanes.filter(lane => lane.direction === direction || lane.direction === "both");
  if (!matching.length && pose?.routeScopedOverride) {
    const opposite = direction === "forward" ? "reverse" : "forward";
    matching = lanes.filter(lane => lane.direction === opposite || lane.direction === "both");
  }
  return matching;
}

export function routeLaneCount(pose) {
  return directionalRouteLanes(pose).length;
}

/**
 * Returns the centre offset of a lane on the vehicle's RIGHT, relative to the
 * sampled route's left vector. laneIndex=0 is the rightmost lane; increasing
 * indices move progressively left. Positive adjustmentM moves left for overtaking.
 */
export function routeRightLaneOffset(pose, laneIndex = 0, adjustmentM = 0) {
  const edge = pose?.edge;
  if (!edge) return 0;
  const lanes = directionalRouteLanes(pose);
  if (!lanes.length) return 0;
  const direction = directionFor(pose);
  const all = laneRecords(edge);
  const hasOpposing = all.some(lane =>
    direction === "forward" ? lane.direction === "reverse" : lane.direction === "forward"
  );
  const sharedOnly = lanes.every(lane => lane.direction === "both");
  const medianHalfM = Number.isFinite(edge.routeScopedMedianWidthM)
    ? Math.max(0, edge.routeScopedMedianWidthM / 2) : 0;
  const centres = [];
  if (sharedOnly) {
    const total = lanes.reduce((sum, lane) => sum + lane.widthM, 0);
    let offset = -total / 2;
    for (const lane of lanes) {
      const sourceOffset = offset + lane.widthM / 2;
      centres.push(direction === "reverse" ? -sourceOffset : sourceOffset);
      offset += lane.widthM;
    }
  } else if (hasOpposing) {
    let offset = 0;
    for (const lane of lanes) {
      const sourceOffset = offset + lane.widthM / 2 + medianHalfM;
      centres.push(-sourceOffset);
      offset += lane.widthM;
    }
  } else {
    const total = lanes.reduce((sum, lane) => sum + lane.widthM, 0);
    let offset = -total / 2;
    for (const lane of lanes) {
      const sourceOffset = offset + lane.widthM / 2;
      centres.push(direction === "reverse" ? -sourceOffset : sourceOffset);
      offset += lane.widthM;
    }
  }

  // For a divided cross-section, lane records are ordered from median outward.
  // For a single carriageway, records are ordered across the centreline.
  const rightToLeft = hasOpposing
    ? [...centres].reverse()
    : direction === "forward" ? centres : [...centres].reverse();
  const maxIndex = rightToLeft.length - 1;
  const index = Math.max(0, Math.min(maxIndex, Math.floor(Number(laneIndex) || 0)));
  const base = rightToLeft[index];
  const min = Math.min(...centres), max = Math.max(...centres);
  const adjustment = Number.isFinite(adjustmentM) ? adjustmentM : 0;
  return Math.max(min, Math.min(max, base + adjustment));
}
