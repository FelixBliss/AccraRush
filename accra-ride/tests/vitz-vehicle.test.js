import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const game = readFileSync(new URL("../accrarush.html", import.meta.url), "utf8");
const menu = readFileSync(new URL("../src/ui/phase-2-navigation.js", import.meta.url), "utf8");
const asset = readFileSync(new URL("../assets/vehicles/Toyota Vitz Hybrid rebuilt.glb", import.meta.url));

test("Toyota Vitz is a real selectable garage asset", () => {
  assert.equal(asset.subarray(0, 4).toString(), "glTF");
  assert.ok(game.includes('data-model="toyota-vitz-hybrid"'));
  assert.ok(game.includes("Toyota%20Vitz%20Hybrid%20rebuilt.glb"));
  assert.ok(menu.includes('"toyota-vitz-hybrid"'));
  assert.ok(menu.includes("selectedVehicle"));
});

test("Vitz tuning is provisional and does not overwrite Corolla tuning", () => {
  assert.ok(game.includes("maxForwardKmh:180,maxReverseKmh:100"));
  assert.ok(game.includes("maxForwardKmh:165,maxReverseKmh:80"));
  assert.ok(menu.includes("PROVISIONAL GAME TUNING"));
  assert.ok(menu.includes("version:3"));
});

test("selected player model and Corolla traffic model load independently", () => {
  assert.ok(game.includes("function loadPlayerVehicle(modelId)"));
  assert.ok(game.includes("trafficCorollaModel"));
  assert.ok(game.includes("await playerModelReady"));
  assert.ok(game.includes("(playerVehicle.acceleration/72)"));
  assert.ok(game.includes("(playerVehicle.braking/70)"));
  assert.ok(game.includes("(playerVehicle.handling/78)"));
  assert.ok(menu.includes("vehicle:selectedVehicle"));
  assert.ok(menu.includes("window.AccraRushApplyVehicleConfig"));
});
