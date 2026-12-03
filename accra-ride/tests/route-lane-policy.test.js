import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { routeLaneCount, routeRightLaneOffset } from "../src/map/route-lane-policy.js";
import { buildRoadFoundation } from "../src/map/road-foundations.js";
import { selectHighwayRouteGraph } from "../src/map/selected-road-graph.js";
import { buildNavigationIndex } from "../src/map/road-navigation.js";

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

test("playable route geometry caps every directional group at three while preserving OSM navigation", () => {
  const nodes = ["A", "B", "C"].map((id, index) => ({
    id, position: { x: 0, y: 0, z: index * 100 },
    osm: { lat: 5.57 + index * 0.001, lon: -0.21 }
  }));
  const edges = ["AB", "BC"].map((id, index) => ({
    id: "edge-" + id,
    fromNodeId: nodes[index].id,
    toNodeId: nodes[index + 1].id,
    lengthM: 100,
    centerline: [
      { x: 0, y: 0, z: index * 100 },
      { x: 0, y: 0, z: (index + 1) * 100 }
    ],
    lanes: [
      ...lanes("forward", 5, id + "-f"),
      ...lanes("reverse", 2, id + "-r")
    ],
    osm: { highway: "primary", oneway: "no", name: "Test Corridor", wayId: id }
  }));
  const network = { id: "lapaz-route-test-network", nodes, edges };
  const steps = edges.map((edge, index) => ({
    edgeId: edge.id, laneId: edge.lanes[0].id, direction: "forward",
    fromNodeId: nodes[index].id, toNodeId: nodes[index + 1].id
  }));
  const returnSteps = [...edges].reverse().map((edge, index) => ({
    edgeId: edge.id, laneId: edge.lanes.find(lane => lane.direction === "reverse").id,
    direction: "reverse", fromNodeId: nodes[2 - index].id, toNodeId: nodes[1 - index].id
  }));
  const manifest = {
    areaId: "lapaz", routeId: "lapaz-madina-highway", networkId: network.id,
    closed: false, startNodeId: "A", endNodeId: "C", steps, returnSteps,
    lanePolicy: {
      enabled: true, scope: "playable-route-only", maxLanesPerDirection: 3,
      allowedLaneCounts: [1, 2, 3], preserveOsmSourceTags: true, preserveGlobalNavigation: true
    }
  };
  const selected = selectHighwayRouteGraph(network, manifest);
  const index = buildNavigationIndex(selected.network);
  for (const edge of selected.network.edges) {
    assert.equal(edge.lanes.filter(lane => lane.direction === "forward").length, 5);
    assert.equal(edge.lanes.filter(lane => lane.direction === "reverse").length, 2);
    assert.equal(edge.routeScopedLanes.filter(lane => lane.direction === "forward").length, 3);
    assert.equal(edge.routeScopedLanes.filter(lane => lane.direction === "reverse").length, 3);
    assert.equal(edge.routeScopedLanePolicy.maxLanesPerDirection, 3);
    assert.equal(edge.routeScopedLanePolicy.renderedLaneCounts.forward, 3);
    assert.equal(edge.routeScopedLanePolicy.renderedLaneCounts.reverse, 3);
    assert.equal(index.outgoing.get(edge.fromNodeId).filter(arc =>
      arc.edge.id === edge.id && arc.direction === "forward"
    ).length, 5, "global navigation must retain all source forward lanes");
    assert.equal(index.outgoing.get(edge.toNodeId).filter(arc =>
      arc.edge.id === edge.id && arc.direction === "reverse"
    ).length, 2, "global navigation must retain all source reverse lanes");
    assert.equal(edge.routeScopedLanePolicy.matchedOutboundLaneCount, 3);
    assert.equal(edge.routeScopedLanePolicy.laneCountMatchApplied, true);
    assert.equal(routeLaneCount(pose(edge, "forward")), 3);
    assert.equal(routeLaneCount(pose(edge, "reverse")), 3);
  }
});

test("paired return carriageways match the outbound lane count by verified physical-road identity", () => {
  const nodes = ["A", "B", "C"].map((id, index) => ({
    id, position: { x: 0, y: 0, z: index * 100 },
    osm: { lat: 5.57 + index * 0.001, lon: -0.21 }
  }));
  const makeEdge = (id, from, to, count, physicalRoadId) => ({
    id, fromNodeId: from, toNodeId: to, lengthM: 100,
    centerline: [{ x: 0, y: 0, z: nodes.find(n => n.id === from).position.z },
      { x: 0, y: 0, z: nodes.find(n => n.id === to).position.z }],
    lanes: lanes("forward", count, id),
    roadModel: { physicalRoadId, groupingSource: "osm:paired-oneway-carriageways" },
    osm: { highway: "primary", oneway: "yes", wayId: id }
  });
  const edges = [
    makeEdge("out-AB", "A", "B", 3, "road-AB"),
    makeEdge("out-BC", "B", "C", 2, "road-BC"),
    makeEdge("return-CB", "C", "B", 3, "road-BC"),
    makeEdge("return-BA", "B", "A", 1, "road-AB")
  ];
  const network = { id: "paired-road-test", nodes, edges };
  const steps = [
    { edgeId: "out-AB", laneId: "out-AB-1", direction: "forward", fromNodeId: "A", toNodeId: "B" },
    { edgeId: "out-BC", laneId: "out-BC-1", direction: "forward", fromNodeId: "B", toNodeId: "C" }
  ];
  const returnSteps = [
    { edgeId: "return-CB", laneId: "return-CB-1", direction: "forward", fromNodeId: "C", toNodeId: "B" },
    { edgeId: "return-BA", laneId: "return-BA-1", direction: "forward", fromNodeId: "B", toNodeId: "A" }
  ];
  const manifest = {
    areaId: "lapaz", routeId: "lapaz-madina-highway", networkId: network.id,
    closed: false, startNodeId: "A", endNodeId: "C", steps, returnSteps,
    lanePolicy: {
      enabled: true, scope: "playable-route-only", maxLanesPerDirection: 3,
      allowedLaneCounts: [1, 2, 3], preserveOsmSourceTags: true, preserveGlobalNavigation: true
    }
  };
  const selected = selectHighwayRouteGraph(network, manifest);
  const returnAB = selected.network.edges.find(edge => edge.id === "return-BA");
  const returnBC = selected.network.edges.find(edge => edge.id === "return-CB");
  assert.equal(returnAB.lanes.length, 1);
  assert.equal(returnAB.routeScopedLanes.length, 3);
  assert.equal(returnAB.routeScopedLanePolicy.matchedOutboundLaneCount, 3);
  assert.equal(returnAB.routeScopedLanePolicy.returnLaneCount, 3);
  assert.equal(returnBC.lanes.length, 3);
  assert.equal(returnBC.routeScopedLanes.length, 2);
  assert.equal(returnBC.routeScopedLanePolicy.matchedOutboundLaneCount, 2);
  assert.equal(returnBC.routeScopedLanePolicy.returnLaneCount, 2);
  assert.equal(routeLaneCount(pose(returnAB, "forward")), 3);
  assert.equal(routeLaneCount(pose(returnBC, "forward")), 2);
  assert.deepEqual(returnAB.lanes, edges.find(edge => edge.id === "return-BA").lanes,
    "route-only cloned lanes must not mutate source OSM lane records");
});
