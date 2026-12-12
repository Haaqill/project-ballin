import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import { CONFIG } from "../js/settings.js";
import { Level } from "../js/Level.js";
import { createSim } from "./harness.mjs";

const T = 16;
const near = (a, b, label) => assert.ok(Math.abs(a - b) < 0.1, `${label}: ${a} is not within 0.1 of ${b}`);
const LEVEL_INDEX = CONFIG.levels.indexOf("level_03.js");

const json = JSON.parse(fs.readFileSync(new URL("../assets/data/levels/level_03.json", import.meta.url), "utf8"));

test("level 3 is registered and its JSON source matches the runtime module", async () => {
  assert.equal(LEVEL_INDEX, 2);
  const { default: moduleData } = await import("../js/level_03.js");
  assert.deepEqual(moduleData, json, "run: node scripts/build-level-modules.mjs");
});

test("level 3 passes validation and has the expected content", () => {
  const level = new Level(json);
  assert.equal(json.meta.id, "level_03");
  assert.equal(json.size.w, 112);
  assert.equal(json.size.h, 24);
  const byType = {};
  for (const e of json.entities) byType[e.type] = (byType[e.type] ?? 0) + 1;
  assert.equal(byType.PlayerStart, 1);
  assert.equal(byType.Goal, 1);
  assert.equal(byType.Collectible, 3, "three Data Chips");
  assert.ok(byType.Checkpoint >= 3);
  for (const type of ["LaserGrid", "Lever", "Door", "ImpactButton", "BreakablePanel", "Turret", "Roller", "Spiker"]) {
    assert.ok(byType[type] >= 1, `uses ${type}`);
  }
  assert.ok(level.rows.join("").includes("~"), "has an electric tile strip");
  const ids = json.entities.map((e) => e.id).filter(Boolean);
  assert.equal(new Set(ids).size, ids.length, "entity ids are unique");
});

test("level 3 has a bottomless void that kills instead of letting the player stand", async () => {
  const sim = await createSim(LEVEL_INDEX);
  sim.player.x = 91 * T;
  sim.player.y = 19 * T - 20;
  sim.player.vx = 0;
  sim.player.vy = 0;
  sim.seconds(2);
  assert.equal(sim.last("player:died")?.payload.cause, "fall");
});

/**
 * Full scripted playthrough with the real PlayScene: laser timing, parkour to the lever,
 * the electric strip, an Orb shot at the impact button, the turret hall, an Orb shot through
 * the Roller into the breakable panel, the void jump (collecting a chip on the arc), an Orb
 * shot at the Spiker, and the goal. If this passes, the level is completable with normal
 * Biped controls and Orb shots. Chip 3 (Orb-only slab) is covered by its own test below.
 */
test("level 3 can be completed from start to goal", async () => {
  const sim = await createSim(LEVEL_INDEX);
  const find = (id) => sim.level.dynamicEntities.find((e) => e.id === id);
  const byType = (type) => sim.level.dynamicEntities.find((e) => e.type === type);
  const laser = find("laser_1");
  const door1 = find("door_1");
  const door2 = find("door_2");
  const panel = find("panel_1");
  const turret = byType("Turret");
  const noDeaths = (label) => assert.equal(
    sim.count("player:died"), 0,
    `died before: ${label} (${sim.events.filter((e) => e.name === "player:died").map((e) => `${e.payload.cause}@${e.tick}`).join(", ")})`,
  );

  // S2: wait for the laser to be off with plenty of time left, then walk through.
  sim.walkTo(19 * T);
  for (let i = 0; i < 2400 && !(!laser.active && laser.timer % 3.0 > 1.3 && laser.timer % 3.0 < 1.5); i += 1) sim.step();
  sim.key("KeyD", true);
  for (let i = 0; i < 200 && sim.cx < 24.5 * T; i += 1) sim.step();
  sim.key("KeyD", false);
  sim.walkTo(25 * T + 7);
  noDeaths("laser gate");
  assert.equal(sim.count("checkpoint:activated"), 1);

  // S3: parkour up to the lever (3 tiles per step is within the 3.5 tile jump).
  sim.walkTo(27 * T + 8);
  sim.hop({ dir: 1, jumpAt: 28.0 * T, stopAt: 30.0 * T });
  near(sim.feetY, 17 * T, "on platform 1");
  sim.walkTo(31 * T - 4, { tolerance: 5 });
  sim.hop({ dir: 1, jumpAt: 31.0 * T, stopAt: 32.6 * T });
  near(sim.feetY, 14 * T, "on platform 2");
  sim.walkTo(33 * T + 8, { tolerance: 4 });
  sim.interact();
  assert.equal(door1.open, true, "lever opens door 1");

  // Chip 1 on platform 3, then drop back down.
  sim.walkTo(34 * T + 8, { tolerance: 3 });
  sim.hop({ dir: 1, jumpAt: 34.2 * T, stopAt: 37.2 * T });
  near(sim.feetY, 11 * T, "on platform 3");
  assert.equal(sim.count("collectible:collected"), 1, "chip 1");
  sim.walkTo(39.6 * T, { tolerance: 6, maxFrames: 600 });
  sim.run(90);

  // Electric strip (x 41..43): jump it, then through door 1 to checkpoint 2.
  sim.walkTo(40 * T + 4, { tolerance: 3 });
  sim.hop({ dir: 1, jumpAt: 40.6 * T, stopAt: 44.6 * T, hold: 70 });
  sim.walkTo(47 * T + 8, { tolerance: 3 });
  noDeaths("electric strip and door 1");
  assert.equal(sim.count("checkpoint:activated"), 2);

  // S4: Orb shot along the floor into the impact button (gentle pull: no rebound into the strip).
  const button = find("btn_1");
  sim.transform();
  assert.equal(sim.player.mode, "orb");
  const shot = sim.findShot(
    { x: button.x + button.width / 2, y: button.y + button.height / 2, radius: 6 },
    { minSpeed: 240, pulls: [45, 40, 50] },
  );
  assert.ok(shot, "a shot that hits the button exists");
  sim.shoot(shot.dx, shot.dy);
  sim.seconds(2.5);
  assert.equal(button.active, true);
  assert.equal(door2.open, true, "button opens door 2");
  noDeaths("button shot");
  sim.transform();
  assert.equal(sim.player.mode, "biped", "Orb can turn back into the Biped once it has stopped");

  // Turret hall: wait until a shot has just landed, then dash and jump both cover blocks.
  for (let i = 0; i < 1500 && !(sim.scene.projectiles.length === 0 && turret.fireTimer > 1.4); i += 1) sim.step();
  const jumps = [51.2 * T, 55.6 * T];
  let jumpIndex = 0;
  let hold = 0;
  for (let i = 0; i < 1600 && sim.cx < 67.6 * T; i += 1) {
    sim.key("KeyD", true);
    if (jumpIndex < jumps.length && sim.cx >= jumps[jumpIndex] && sim.player.ground) {
      sim.key("Space", true);
      hold = 55;
      jumpIndex += 1;
    }
    if (hold > 0) {
      hold -= 1;
      if (hold === 0) sim.key("Space", false);
    }
    sim.step();
    sim.key("KeyD", false);
  }
  sim.key("Space", false);
  sim.run(40);
  noDeaths("turret hall");
  assert.ok(sim.cx > 66 * T, "past door 2");
  assert.equal(sim.count("checkpoint:activated"), 3, "checkpoint just after door 2");

  // S5: one Orb shot rolls through the Roller and smashes the panel.
  sim.transform();
  sim.shoot(-48, 0);
  sim.seconds(2.5);
  assert.equal(sim.count("enemy:defeated"), 1, "Roller defeated");
  assert.equal(panel.broken, true, "panel broken by a real Orb hit");
  noDeaths("panel");
  sim.transform();
  assert.equal(sim.player.mode, "biped");

  // S6: through the gap, grab chip 2 on the jump arc over the void (x 90..93).
  sim.walkTo(89.2 * T, { tolerance: 4, maxFrames: 2400 });
  sim.hop({ dir: 1, jumpAt: 89.4 * T, stopAt: 95.0 * T, hold: 75 });
  noDeaths("void jump");
  assert.ok(sim.cx > 94 * T, "landed beyond the void");
  assert.equal(sim.count("collectible:collected"), 2, "chip 2 collected on the arc");

  // Spiker: only a fast Orb beats it.
  const spiker = byType("Spiker");
  sim.transform();
  const spikerShot = sim.findShot(
    { x: spiker.x + spiker.width / 2, y: spiker.y + spiker.height / 2, radius: 8 },
    { minSpeed: 240, pulls: [70, 60, 55] },
  );
  assert.ok(spikerShot, "a shot that hits the Spiker exists");
  sim.shoot(spikerShot.dx, spikerShot.dy);
  sim.seconds(2.5);
  assert.equal(spiker.dead, true, "Spiker defeated");
  noDeaths("spiker");
  sim.transform();
  assert.equal(sim.player.mode, "biped");

  // Goal.
  sim.walkTo(109 * T + 9, { tolerance: 4, maxFrames: 2400 });
  sim.run(20);
  assert.equal(sim.count("goal:reached"), 1, "goal reached");
  noDeaths("goal");
});

test("chip 3 (Orb-only slab above the hall) is reachable with an Orb shot", async () => {
  const sim = await createSim(LEVEL_INDEX);
  const chip = sim.level.dynamicEntities.find((e) => e.id === "chip_3");
  sim.level.dynamicEntities.find((e) => e.id === "door_1").open = true;
  sim.player.x = 48 * T;
  sim.player.y = 20 * T - 20;
  sim.run(10);
  sim.transform();
  const shot = sim.findShot(
    { x: chip.x + chip.width / 2, y: chip.y + chip.height / 2, radius: 8 },
    { minSpeed: 0, pulls: [70, 65, 60, 55, 50, 45, 40] },
  );
  assert.ok(shot, "a shot reaching the chip slab exists");
  const turret = sim.level.dynamicEntities.find((e) => e.type === "Turret");
  turret.fireTimer = 99; // isolate the aiming test from turret fire
  sim.shoot(shot.dx, shot.dy);
  sim.seconds(2);
  assert.equal(sim.count("collectible:collected"), 1, "chip 3 collected");
});
