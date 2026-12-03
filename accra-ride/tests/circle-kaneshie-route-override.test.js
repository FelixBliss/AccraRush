import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { selectHighwayRouteGraph } from "../src/map/selected-road-graph.js";
import { buildNavigationIndex, buildDirectedRoute, sampleDirectedRoute } from "../src/map/road-navigation.js";

function fixture(laneCount = 1, reverseLaneCount = 0) {
  const laneId = (edge, index) => laneCount === 1 ? `lane-${edge}-forward` : `lane-${edge}-forward-${index + 1}`;
  const network = {
    id: "circle-kaneshie-test-network",
    nodes: [
      { id: "A", position: { x: 0, y: 0, z: 0 }, osm: { lat: 5.57, lon: -0.21 } },
      { id: "B", position: { x: 0, y: 0, z: 100 }, osm: { lat: 5.571, lon: -0.22 } },
      { id: "C", position: { x: 0, y: 0, z: 200 }, osm: { lat: 5.572, lon: -0.23 } }
    ],
    edges: [
      {
        id: "edge-AB", fromNodeId: "A", toNodeId: "B", lengthM: 100,
        centerline: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 100 }],
        lanes: [
          ...Array.from({ length: laneCount }, (_, index) => ({ id: laneId("AB", index), direction: "forward", widthM: 3.5 })),
          ...Array.from({ length: reverseLaneCount }, (_, index) => ({ id: "lane-AB-reverse-" + (index + 1), direction: "reverse", widthM: 3.5 }))
        ],
        osm: { highway: "primary", name: "Test Road", oneway: "yes", wayId: "1001" }
      },
      {
        id: "edge-BC", fromNodeId: "B", toNodeId: "C", lengthM: 100,
        centerline: [{ x: 0, y: 0, z: 100 }, { x: 0, y: 0, z: 200 }],
        lanes: [
          ...Array.from({ length: laneCount }, (_, index) => ({ id: laneId("BC", index), direction: "forward", widthM: 3.5 })),
          ...Array.from({ length: reverseLaneCount }, (_, index) => ({ id: "lane-BC-reverse-" + (index + 1), direction: "reverse", widthM: 3.5 }))
        ],
        osm: { highway: "primary", name: "Test Road", oneway: "yes", wayId: "1002" }
      }
    ]
  };
  const steps = [
    { edgeId: "edge-AB", laneId: laneId("AB", 0), direction: "forward", fromNodeId: "A", toNodeId: "B" },
    { edgeId: "edge-BC", laneId: laneId("BC", 0), direction: "forward", fromNodeId: "B", toNodeId: "C" }
  ];
  const returnSteps = [...steps].reverse().map(step => ({
    edgeId: step.edgeId, laneId: step.laneId,
    direction: "reverse", fromNodeId: step.toNodeId, toNodeId: step.fromNodeId
  }));
  const manifest = {
    schemaVersion: 1, areaId: "circle-kaneshie", routeId: "circle-kaneshie",
    networkId: network.id, title: "Circle to Kaneshie", closed: false,
    startNodeId: "A", endNodeId: "C", steps, returnSteps,
    lanePolicy: {
      enabled: true, scope: "playable-route-only", maxLanesPerDirection: 3,
      allowedLaneCounts: [1, 2, 3], preserveOsmSourceTags: true, preserveGlobalNavigation: true
    },
    directionPolicy: {
      mode: "same-corridor-reversible",
      oneWayOverride: {
        enabled: true, scope: "This playable game route only",
        preserveOsmSourceTags: true, preserveSourceGeometry: true,
        doNotChangeGlobalRoadGraph: true,
        doNotEnableReverseTravelForAiOrFreeDrive: true
      }
    }
  };
  return { network, manifest };
}

test("Circle–Kaneshie permits reverse traversal only through its explicit route-scoped overlay", () => {
  const { network, manifest } = fixture();
  const selected = selectHighwayRouteGraph(network, manifest);
  const selectedEdge = selected.network.edges.find(edge => edge.id === "edge-AB");
  assert.equal(selectedEdge.lanes.filter(lane => lane.direction === "forward").length, 1);
  assert.equal(selectedEdge.routeScopedLanes.filter(lane => lane.direction === "forward").length, 1);
  assert.equal(selectedEdge.routeScopedLanes.filter(lane => lane.direction === "reverse").length, 1);
  assert.ok(selectedEdge.routeScopedLanes.filter(lane => lane.direction === "reverse").every(lane => lane.routeScopedOverride));
  const index = buildNavigationIndex(selected.network);
  const outbound = buildDirectedRoute(index, {
    networkId: manifest.networkId, routeId: manifest.routeId, closed: false,
    startNodeId: manifest.startNodeId, endNodeId: manifest.endNodeId, steps: manifest.steps
  });
  const returning = buildDirectedRoute(index, {
    networkId: manifest.networkId, routeId: manifest.routeId, closed: false,
    startNodeId: manifest.endNodeId, endNodeId: manifest.startNodeId,
    steps: manifest.returnSteps,
    routeScopedOverride: {
      enabled: true, routeId: manifest.routeId, scope: "route-only",
      allowOppositeDirection: true, edgeIds: manifest.steps.map(step => step.edgeId)
    }
  });

  assert.deepEqual(returning.steps.map(step => step.edgeId), outbound.steps.map(step => step.edgeId).reverse());
  assert.deepEqual(returning.steps.map(step => step.direction), ["reverse", "reverse"]);
  assert.ok(returning.steps.every(step => step.routeScopedOverride === true));
  assert.equal(returning.distanceM, outbound.distanceM);
  const outboundPose = sampleDirectedRoute(outbound, 50);
  const reversePose = sampleDirectedRoute(returning, 50);
  assert.equal(outboundPose.direction, "forward");
  assert.equal(reversePose.direction, "reverse");
  assert.equal(reversePose.routeScopedOverride, true);
  assert.equal(outboundPose.leftX, 1);
  assert.equal(reversePose.leftX, -1, "the route-local return pose mirrors the lateral lane side without changing source lane data");
  assert.equal(network.edges[0].lanes[0].direction, "forward");
  assert.equal(selected.network.edges[0].lanes[0].direction, "forward");
  assert.equal(index.outgoing.get("B").some(arc => arc.edge.id === "edge-AB" && arc.direction === "reverse"), false);
  assert.equal(index.outgoing.get("C").length, 0);
});

test("Circle–Kaneshie reverse traversal is rejected without the route-scoped override", () => {
  const { network, manifest } = fixture();
  const selected = selectHighwayRouteGraph(network, manifest);
  const index = buildNavigationIndex(selected.network);
  assert.throws(() => buildDirectedRoute(index, {
    networkId: manifest.networkId, routeId: manifest.routeId, closed: false,
    startNodeId: manifest.endNodeId, endNodeId: manifest.startNodeId,
    steps: manifest.returnSteps
  }), /not a legal directed lane movement/);
});

test("Circle–Kaneshie selector rejects any return sequence that is not the exact reverse of outbound", () => {
  const { network, manifest } = fixture();
  manifest.returnSteps[0] = { ...manifest.returnSteps[0], edgeId: "edge-AB" };
  assert.throws(() => selectHighwayRouteGraph(network, manifest), /exact reversed outbound edge\/lane sequence/);
});

test("route-scoped override does not relax unrelated route or lane legality", () => {
  const { network, manifest } = fixture();
  const selected = selectHighwayRouteGraph(network, manifest);
  const index = buildNavigationIndex(selected.network);
  assert.throws(() => buildDirectedRoute(index, {
    networkId: manifest.networkId, routeId: "another-route", closed: false,
    startNodeId: "C", endNodeId: "A", steps: manifest.returnSteps,
    routeScopedOverride: {
      enabled: true, routeId: "another-route", scope: "route-only",
      allowOppositeDirection: true, edgeIds: manifest.steps.map(step => step.edgeId)
    }
  }), /not a legal directed lane movement/);
});

test("Circle–Kaneshie route builder and game entry are wired to the scoped corridor", async () => {
  const builder = await readFile(new URL("../scripts/build-circle-kaneshie-corridor.js", import.meta.url), "utf8");
  const importer = await readFile(new URL("../scripts/import-osm-areas.js", import.meta.url), "utf8");
  const runtime = await readFile(new URL("../src/map/road-network-runtime.js", import.meta.url), "utf8");
  const menu = await readFile(new URL("../src/ui/phase-2-navigation.js", import.meta.url), "utf8");
  const html = await readFile(new URL("../accrarush.html", import.meta.url), "utf8");
  const hud = await readFile(new URL("../src/ui/standalone-game-hud.js", import.meta.url), "utf8");
  assert.match(importer, /id: "circle-kaneshie"/);
  assert.match(importer, /area\.id \+ "\-routing\.network\.json"/);
  assert.match(builder, /\[\.\.\.outbound\.steps\]\.reverse\(\)/,
    "the return builder must reverse the exact outbound physical edge sequence");
  assert.match(builder, /direction: step\.direction === "forward" \? "reverse" : "forward"/);
  assert.match(builder, /selectHighwayRouteGraph\(source, route\)/);
  assert.match(runtime, /"circle-kaneshie"/);
  assert.match(runtime, /circle-kaneshie-route\.json/);
  assert.match(runtime, /routeScopedOverride/);
  assert.match(menu, /"circle-kaneshie"/);
  assert.match(menu, /circle-kaneshie-route\.json/);
  assert.match(html, /data-area-card="circle-kaneshie"/);
  assert.ok(hud.includes("map.areaId==='circle-kaneshie'?'CIRCLE TO KANESHIE'"));
});

test("route-only rendering duplicates the full outbound lane count without mutating OSM", () => {
  const { network, manifest } = fixture(5, 4);
  const selected = selectHighwayRouteGraph(network, manifest);
  const edge = selected.network.edges.find(item => item.id === "edge-AB");
  assert.equal(edge.lanes.filter(lane => lane.direction === "forward").length, 5);
  assert.equal(edge.lanes.filter(lane => lane.direction === "reverse").length, 4);
  assert.equal(edge.routeScopedLanes.filter(lane => lane.direction === "forward").length, 3);
  assert.equal(edge.routeScopedLanes.filter(lane => lane.direction === "reverse").length, 3);
  assert.equal(edge.routeScopedLanePolicy.sourceLaneCounts.reverse, 4);
  assert.equal(edge.routeScopedLanePolicy.sourceLaneCounts.forward, 5);
  assert.equal(edge.routeScopedLanePolicy.outboundLaneCount, 3);
  assert.equal(edge.routeScopedLanePolicy.returnLaneCount, 3);
  assert.ok(edge.routeScopedLanes.filter(lane => lane.direction === "reverse")
    .every(lane => lane.routeScopedOverride && lane.sourceLaneId));
});
