#!/usr/bin/env node
/**
 * Build Circle–Kaneshie from the imported OSM routing graph.
 * The outbound path is a legal directed OSM route. Return is the exact same
 * physical edge/lane sequence in reverse order, with a route-only traversal
 * overlay for one-way edges. Source OSM lane tags are never rewritten.
 */
import { readFile, writeFile } from "node:fs/promises";
import { buildNavigationIndex } from "../src/map/road-navigation.js";
import { selectHighwayRouteGraph } from "../src/map/selected-road-graph.js";
import { PLAYABLE_ROUTE_LANE_POLICY } from "../src/map/route-lane-policy.js";

const ROOT = "accra-ride/data/osm";
const NETWORK_PATH = ROOT + "/circle-kaneshie-routing.network.json";
const WAYPOINT_PATH = ROOT + "/circle-kaneshie-waypoints.json";
const OUTPUT_PATH = ROOT + "/circle-kaneshie-route.json";
const OUTPUT_NETWORK_PATH = ROOT + "/circle-kaneshie.network.json";
const EARTH_RADIUS_M = 6371008.8;
const CLASS_FACTOR = Object.freeze({
  motorway: 1, motorway_link: 1.12, trunk: 1.04, trunk_link: 1.16,
  primary: 1.08, primary_link: 1.2, secondary: 1.22, secondary_link: 1.35,
  tertiary: 1.55, tertiary_link: 1.7, unclassified: 2.8,
  residential: 4.5, living_street: 7
});

function distanceM(a, b) {
  const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const lat1 = a.lat * rad, lat2 = b.lat * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

function nearestRoadNode(network, waypoint, maxDistanceM = 1000) {
  const candidates = [];
  for (const node of network.nodes) {
    if (!Number.isFinite(node.osm?.lat) || !Number.isFinite(node.osm?.lon)) continue;
    const distance = distanceM({ lat: node.osm.lat, lon: node.osm.lon }, waypoint);
    if (distance <= maxDistanceM) candidates.push({ node, distance });
  }
  candidates.sort((a, b) => a.distance - b.distance);
  if (!candidates.length) throw new Error("No OSM graph node within " + maxDistanceM + " m of " + waypoint.name);
  return candidates[0];
}

function weightedRoute(index, startNodeId, endNodeId) {
  const distances = new Map([[startNodeId, 0]]), previous = new Map(), heap = [], settled = new Set();
  const push = item => {
    heap.push(item); let i = heap.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (heap[p].cost <= item.cost) break; heap[i] = heap[p]; i = p; }
    heap[i] = item;
  };
  const pop = () => {
    if (!heap.length) return null;
    const root = heap[0], last = heap.pop();
    if (heap.length) {
      let i = 0;
      while (true) {
        let child = i * 2 + 1;
        if (child >= heap.length) break;
        if (child + 1 < heap.length && heap[child + 1].cost < heap[child].cost) child++;
        if (heap[child].cost >= last.cost) break;
        heap[i] = heap[child]; i = child;
      }
      heap[i] = last;
    }
    return root;
  };
  push({ id: startNodeId, cost: 0 });
  while (heap.length) {
    const current = pop();
    if (settled.has(current.id)) continue;
    settled.add(current.id);
    if (current.id === endNodeId) break;
    for (const arc of index.outgoing.get(current.id) || []) {
      if (settled.has(arc.to)) continue;
      const factor = CLASS_FACTOR[arc.edge.osm?.highway] ?? 5.5;
      const cost = current.cost + arc.edge.lengthM * factor;
      if (cost < (distances.get(arc.to) ?? Infinity)) {
        distances.set(arc.to, cost);
        previous.set(arc.to, { from: current.id, arc });
        push({ id: arc.to, cost });
      }
    }
  }
  if (!distances.has(endNodeId)) return null;
  const steps = [];
  for (let node = endNodeId; node !== startNodeId;) {
    const item = previous.get(node);
    if (!item) return null;
    const arc = item.arc;
    steps.push({
      edgeId: arc.edge.id, laneId: arc.lane.id, direction: arc.direction,
      fromNodeId: item.from, toNodeId: node,
      name: arc.edge.osm?.name || null, highway: arc.edge.osm?.highway || null
    });
    node = item.from;
  }
  steps.reverse();
  return { steps, distanceM: steps.reduce((sum, step) => sum + index.edges.get(step.edgeId).lengthM, 0) };
}

async function main() {
  const document = JSON.parse(await readFile(NETWORK_PATH, "utf8"));
  const source = document.network;
  if (!source?.nodes?.length || !source?.edges?.length) throw new Error("Circle–Kaneshie OSM routing graph is empty");
  const waypointDocument = JSON.parse(await readFile(WAYPOINT_PATH, "utf8"));
  const waypoints = waypointDocument.waypoints;
  if (!Array.isArray(waypoints) || waypoints.length !== 2) throw new Error("Circle–Kaneshie requires exactly two approved endpoint waypoints");

  const snapped = waypoints.map(waypoint => {
    const nearest = nearestRoadNode(source, waypoint);
    return { ...waypoint, nodeId: nearest.node.id, snapDistanceM: Math.round(nearest.distance) };
  });
  const index = buildNavigationIndex(source);
  const outbound = weightedRoute(index, snapped[0].nodeId, snapped[1].nodeId);
  if (!outbound?.steps?.length || outbound.steps.length < 2) {
    throw new Error("No connected legal directed OSM route from Circle to Kaneshie");
  }
  if (outbound.distanceM < 1500 || outbound.distanceM > 8000) {
    throw new Error("Circle–Kaneshie OSM route length is outside the plausibility gate: " +
      (outbound.distanceM / 1000).toFixed(2) + " km");
  }

  const returnSteps = [...outbound.steps].reverse().map(step => ({
    edgeId: step.edgeId,
    laneId: step.laneId,
    direction: step.direction === "forward" ? "reverse" : "forward",
    fromNodeId: step.toNodeId,
    toNodeId: step.fromNodeId,
    name: step.name,
    highway: step.highway
  }));
  const namedRoads = [...new Set(outbound.steps.map(step => step.name).filter(Boolean))];
  const returnNamedRoads = [...new Set(returnSteps.map(step => step.name).filter(Boolean))];
  const route = {
    schemaVersion: 1,
    areaId: "circle-kaneshie",
    routeId: "circle-kaneshie",
    returnRouteId: "circle-kaneshie",
    networkId: source.id,
    title: "Circle to Kaneshie",
    direction: "Kwame Nkrumah Circle → Kaneshie",
    closed: false,
    lanePolicy: PLAYABLE_ROUTE_LANE_POLICY,
    startNodeId: snapped[0].nodeId,
    endNodeId: snapped[1].nodeId,
    routeReference: waypointDocument.routeReference || null,
    distanceM: Math.round(outbound.distanceM),
    returnDistanceM: Math.round(outbound.distanceM),
    stepCount: outbound.steps.length,
    returnStepCount: returnSteps.length,
    namedRoads,
    returnNamedRoads,
    waypoints: snapped.map((waypoint, i) => ({
      order: i + 1, name: waypoint.name, nodeId: waypoint.nodeId,
      lat: waypoint.lat, lon: waypoint.lon, snapDistanceM: waypoint.snapDistanceM,
      afterStep: i === 0 ? 0 : outbound.steps.length
    })),
    steps: outbound.steps,
    returnSteps,
    directionPolicy: waypointDocument.directionPolicy
  };
  const { network, report: selectionReport } = selectHighwayRouteGraph(source, route);
  if (!selectionReport.connected || selectionReport.routeScopedOverride !== true) {
    throw new Error("Circle–Kaneshie route graph did not retain its explicit route-scoped override");
  }
  await writeFile(OUTPUT_PATH, JSON.stringify(route, null, 2) + "\n");
  await writeFile(OUTPUT_NETWORK_PATH, JSON.stringify({
    areaId: document.areaId, bounds: document.bounds, source: document.source,
    elementCount: document.elementCount, network
  }, null, 2) + "\n");
  process.stdout.write("Circle–Kaneshie built: " + route.stepCount + " physical OSM edges, " +
    (route.distanceM / 1000).toFixed(2) + " km, " + selectionReport.routeScopedOverrideEdgeCount +
    " route-only reverse lane traversals.\n");
}

main().catch(error => { console.error(error); process.exitCode = 1; });
