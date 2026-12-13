import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { CONFIG } from "../js/settings.js";
import { Level } from "../js/Level.js";
import { DebugOverlay } from "../js/DebugOverlay.js";
import { EventBus } from "../js/EventBus.js";
import { Player } from "../js/Player.js";

test("level_02.json is a valid 60x20 level with required entities", () => {
  const filePath = path.resolve("assets/data/levels/level_02.json");
  const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
  const level = new Level(data);

  assert.equal(data.size.w, 60);
  assert.equal(data.size.h, 20);
  assert.ok(level.entities.some((e) => e.type === "PlayerStart"));
  assert.ok(level.dynamicEntities.some((e) => e.type === "Goal"));
  assert.ok(level.dynamicEntities.some((e) => e.type === "Checkpoint"));
  assert.ok(level.dynamicEntities.some((e) => e.type === "Lever"));
  assert.ok(level.dynamicEntities.some((e) => e.type === "Door"));
  assert.ok(level.dynamicEntities.some((e) => e.type === "Collectible"));
});

test("CONFIG.levels lists the packaged level modules", () => {
  assert.deepEqual(CONFIG.levels, [1, 2, 3, 4, 5, 6, 7].map((n) => `level_0${n}.js`));
});

test("HTML entry point loads the UNIT-B bootstrap module", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /src="\.\/js\/unitb-bootstrap\.js"/);
  assert.ok(fs.existsSync(new URL("../js/unitb-bootstrap.js", import.meta.url)));
  assert.match(html, /href="\.\/css\/styles\.css"/);
  const jsEntries = fs.readdirSync(path.resolve("js"), { withFileTypes: true });
  assert.ok(jsEntries.every((entry) => entry.isFile()));
});

test("packaged level modules stay in sync with their JSON source files", async () => {
  for (const moduleFile of CONFIG.levels) {
    const jsonFile = moduleFile.replace(/\.js$/, ".json");
    const sourcePath = path.resolve("assets/data/levels", jsonFile);
    const sourceData = JSON.parse(fs.readFileSync(sourcePath, "utf8"));
    const { default: runtimeData } = await import(
      new URL(`../js/${moduleFile}`, import.meta.url)
    );

    assert.deepEqual(runtimeData, sourceData, `${moduleFile} is out of sync`);
  }
});

test("DebugOverlay toggles hitboxes, godMode, FPS, and warnings safely", () => {
  const overlay = new DebugOverlay();
  assert.equal(overlay.enabled, false);
  assert.equal(overlay.showHitboxes, false);
  assert.equal(overlay.godMode, false);

  overlay.toggle();
  overlay.toggleHitboxes();
  overlay.toggleGodMode();
  overlay.updateFps(1 / 60);
  overlay.recordWarning("test warning");

  assert.equal(overlay.enabled, true);
  assert.equal(overlay.showHitboxes, true);
  assert.equal(overlay.godMode, true);
  assert.ok(overlay.fps > 0);
  assert.equal(overlay.warnings.length, 1);
});

test("level_01 and level_02 levers open their target doors only in biped mode", () => {
  for (const file of ["level_01.json", "level_02.json"]) {
    const data = JSON.parse(fs.readFileSync(path.resolve("assets/data/levels", file), "utf8"));
    const level = new Level(data);
    const bus = new EventBus();
    const lever = level.dynamicEntities.find((e) => e.type === "Lever");
    const door = level.dynamicEntities.find((e) => e.id === lever.target && e.type === "Door");
    assert.ok(lever && door);

    const player = new Player({ x: lever.x, y: lever.y, bus });
    player.mode = "orb";
    assert.equal(lever.interact(player, bus, level), false);
    assert.equal(door.open, false);

    player.mode = "biped";
    assert.equal(lever.interact(player, bus, level), true);
    assert.equal(door.open, true);
  }
});
