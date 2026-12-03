import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { routeLaneCount, routeRightLaneOffset } from "../src/map/route-lane-policy.js";
import { buildRoadFoundation } from "../src/map/road-foundations.js";

function lanes(direction, count, prefix) {
  return Array.from({ length: count }, (_, index) => ({
    id: prefix + "-" + (index + 1), direction, widthM: 3.5
  }));
}

function pose(edge, direction, routeScopedOverride = false) {
  return { edge, direction, routeScopedOverride };
}

test("right-hand placement follows the mapped lane count for one, two and three lanes", () => {
  for (const count of [1, 2, 3]) {
    const edge = {
      lanes: lanes("forward", count, "f"),
      centerline: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 100 }]
    };
    const sampled = pose(edge, "forward");
    assert.equal(routeLaneCount(sampled), count);
    const offsets = Array.from({ length: count }, (_, index) =>
      routeRightLaneOffset(sampled, index)
    );
    assert.equal(offsets.length, count);
    assert.ok(offsets.every(Number.isFinite));
    assert.ok(offsets.every((value, index) => index === 0 || value > offsets[index - 1]),
      "lane index must move from the rightmost lane progressively left");
    if (count === 1) assert.equal(offsets[0], 0);
    if (count === 3) assert.deepEqual(offsets, [-3.5, 0, 3.5]);
  }
});

test("both legal directions place vehicles on their own right-hand carriageway", () => {
  const edge = {
    lanes: [...lanes("forward", 3, "f"), ...lanes("reverse", 2, "r")]
  };
  const forward = pose(edge, "forward");
  const reverse = pose(edge, "reverse");
  assert.equal(routeLaneCount(forward), 3);
  assert.equal(routeLaneCount(reverse), 2);
  assert.equal(routeRightLaneOffset(forward, 0), -8.75);
  assert.equal(routeRightLaneOffset(reverse, 0), -5.25);
  assert.ok(routeRightLaneOffset(forward, 1) > routeRightLaneOffset(forward, 0));
  assert.ok(routeRightLaneOffset(reverse, 1) > routeRightLaneOffset(reverse, 0));
});

test("route-scoped reverse lanes mirror the outbound lane count without changing OSM lanes", () => {
  const sourceLanes = lanes("forward", 3, "source");
  const edge = {
    lanes: sourceLanes,
    routeScopedLanes: [
      ...sourceLanes,
      ...sourceLanes.map(lane => ({
        ...lane, id: "route-only:" + lane.id, direction: "reverse",
        routeScopedOverride: true, sourceLaneId: lane.id
      }))
    ]
  };
  const outbound = pose(edge, "forward");
  const returning = pose(edge, "reverse", true);
  assert.equal(routeLaneCount(outbound), 3);
  assert.equal(routeLaneCount(returning), 3);
  assert.equal(routeRightLaneOffset(outbound, 0), -8.75);
  assert.equal(routeRightLaneOffset(returning, 0), -8.75);
  assert.deepEqual(edge.lanes, sourceLanes, "source OSM lane records must remain unchanged");
  assert.ok(edge.routeScopedLanes.filter(lane => lane.direction === "reverse")
    .every(lane => lane.routeScopedOverride === true));
});

test("render-only route lanes widen the route surface but do not enter navigation lane records", () => {
  const sourceLanes = lanes("forward", 1, "source");
  const edge = {
    id: "one-way-edge", fromNodeId: "A", toNodeId: "B",
    centerline: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 100 }],
    lanes: sourceLanes,
    routeScopedLanes: [
      ...sourceLanes,
      { ...sourceLanes[0], id: "route-only:reverse", direction: "reverse", routeScopedOverride: true }
    ]
  };
  const foundation = buildRoadFoundation(edge);
  assert.equal(foundation.crossSection.lanes.length, 2);
  assert.equal(foundation.crossSection.lanes.filter(lane => lane.direction === "forward").length, 1);
  assert.equal(foundation.crossSection.lanes.filter(lane => lane.direction === "reverse").length, 1);
  assert.equal(edge.lanes.length, 1);
  assert.equal(foundation.crossSection.physicalWidthM, 7);
});

test("right-side overtaking adjustment is clamped to the mapped lane envelope", () => {
  const edge = { lanes: lanes("forward", 2, "f") };
  const sampled = pose(edge, "forward");
  const rightmost = routeRightLaneOffset(sampled, 0);
  const adjusted = routeRightLaneOffset(sampled, 0, 99);
  assert.equal(rightmost, -1.75);
  assert.equal(adjusted, 1.75);
});

test("gameplay and route previews consistently communicate right-hand traffic", async () => {
  const html = await readFile(new URL("../accrarush.html", import.meta.url), "utf8");
  const menu = await readFile(new URL("../src/ui/phase-2-navigation.js", import.meta.url), "utf8");
  assert.match(html, /routeRightLaneOffset/);
  assert.match(html, /roadLaneOffset\(u\.pose,u\.laneIndex,u\.lateralOffset\|\|0\)/);
  assert.match(html, /routeLaneCount\(u\.pose\)/);
  assert.match(html, /Follow the road · Keep right/);
  assert.match(html, /Manual steering · Keep right on the main road/);
  assert.doesNotMatch(html, /Keep left/);
  assert.doesNotMatch(menu, /Keep left/);
  assert.match(menu, /Keep right/);
});
