import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import { CONFIG } from "../js/settings.js";
import { Level } from "../js/Level.js";
import { Player } from "../js/Player.js";
import { SaveData } from "../js/SaveData.js";
import { MenuScene } from "../js/MenuScene.js";
import { LevelSelectScene } from "../js/LevelSelectScene.js";
import { PauseScene } from "../js/PauseScene.js";
import { createSim } from "./harness.mjs";

const T = 16;
const tick = () => new Promise((resolve) => setTimeout(resolve, 30));

function flatLevel(extraEntities = [], { w = 40, h = 10 } = {}) {
  const rows = [];
  for (let y = 0; y < h; y += 1) {
    rows.push(y === 0 || y === h - 1 ? "#".repeat(w) : `#${".".repeat(w - 2)}#`);
  }
  return {
    meta: { id: "flat", name: "flat" },
    size: { w, h },
    tiles: { legend: { "#": "solid", ".": "empty" }, rows },
    entities: [{ type: "PlayerStart", x: 32, y: 144 }, ...extraEntities],
  };
}

// ---------------------------------------------------------------- void / falling

test("below the map is a void; left, right and top stay solid", () => {
  const level = new Level(flatLevel());
  assert.equal(level.getTile(5, level.size.h), "empty");
  assert.equal(level.getTile(5, level.size.h + 20), "empty");
  assert.equal(level.getTile(-1, 3), "solid");
  assert.equal(level.getTile(level.size.w, 3), "solid");
  assert.equal(level.getTile(5, -1), "solid");
});

test("regression: falling into level 1's bottomless gap kills (it used to stand on the map edge)", async () => {
  // Gap at tiles 89..94 has no floor down to the map's bottom row.
  const biped = await createSim(0);
  biped.player.x = 91 * T;
  biped.player.y = 22 * T - 20;
  biped.seconds(3);
  assert.equal(biped.last("player:died")?.payload.cause, "fall", "Biped dies falling");
  assert.ok(biped.last("player:died").tick < 400, "...promptly");

  const orb = await createSim(0);
  orb.player.x = 91 * T;
  orb.player.y = 22 * T - 20;
  orb.transform();
  orb.input.onMouseDown({ button: 2, clientX: 0, clientY: 0, preventDefault() {} }); // cancel the air-shot aim
  orb.step();
  orb.seconds(3);
  assert.equal(orb.last("player:died")?.payload.cause, "fall", "Orb dies falling");
});

test("the safe pit in level 1 (with a floor) still lets the player stand and climb out", async () => {
  const sim = await createSim(0);
  sim.player.x = 16 * T + 2;
  sim.player.y = 23 * T - 20;
  sim.seconds(1);
  assert.equal(sim.count("player:died"), 0);
  assert.equal(sim.player.ground, true);
});

test("after a fall the player respawns at the checkpoint or start", async () => {
  const sim = await createSim(0);
  sim.player.x = 91 * T;
  sim.player.y = 22 * T - 20;
  sim.seconds(3);
  assert.equal(sim.count("player:died"), 1);
  assert.ok(sim.player.y < sim.level.pixelHeight - 3 * T, "back on solid ground");
  assert.equal(sim.player.mode, "biped");
});

// ---------------------------------------------------------------- breakable panel

test("regression: a real Orb hit breaks a panel (the Orb used to be bounced back too slow and too far)", async () => {
  for (const pull of [70, 60]) {
    const sim = await createSim(0);
    sim.scene.level = new Level(flatLevel([{ type: "BreakablePanel", id: "pn", x: 320, y: 144 }]));
    sim.scene.player = new Player({ x: 48, y: 144, bus: sim.bus });
    const panel = sim.level.dynamicEntities.find((e) => e.type === "BreakablePanel");
    sim.run(20);
    sim.transform();
    sim.shoot(-pull, 0);
    sim.seconds(3);
    assert.equal(panel.broken, true, `pull ${pull} breaks the panel`);
  }
});

test("a weak Orb hit does not break a panel", async () => {
  const sim = await createSim(0);
  sim.scene.level = new Level(flatLevel([{ type: "BreakablePanel", id: "pn", x: 120, y: 144 }]));
  sim.scene.player = new Player({ x: 48, y: 144, bus: sim.bus });
  const panel = sim.level.dynamicEntities.find((e) => e.type === "BreakablePanel");
  sim.run(20);
  sim.transform();
  sim.shoot(-22, 0); // ~140 px/s, below the 225 attack threshold
  sim.seconds(3);
  assert.equal(panel.broken, false);
});

// ---------------------------------------------------------------- false crush

test("regression: a fast Orb rolling along a floor is not 'crushed' by sub-pixel floor contact", async () => {
  // Rolling at ~365 px/s used to sink 0.01 px into the floor and trip the crush check.
  const sim = await createSim(2);
  sim.player.x = 78 * T;
  sim.player.y = 20 * T - 10;
  sim.run(10);
  sim.transform();
  sim.shoot(-70, 0);
  sim.seconds(4);
  const causes = sim.events.filter((e) => e.name === "player:died").map((e) => e.payload.cause);
  assert.ok(!causes.includes("crush"), `causes: ${causes.join(",")}`);
  assert.deepEqual(causes.slice(0, 1), ["fall"], "it rolls into the void and falls");
});

test("penetrationInto: real overlap counts, resting contact does not, the Orb uses its circle", async () => {
  const sim = await createSim(0);
  const scene = sim.scene;
  const tol = CONFIG.physics.crushTolerance;
  const tileX = 10 * T;
  const tileY = 10 * T;

  // Biped 6 px deep into a floor tile: crushed.
  scene.player.mode = "biped";
  Object.assign(scene.player, { x: tileX + 2, y: tileY - scene.player.height + 6 });
  assert.ok(scene.penetrationInto(tileX, tileY) > tol);
  // Biped standing exactly on the tile: not penetrating.
  scene.player.y = tileY - scene.player.height;
  assert.ok(scene.penetrationInto(tileX, tileY) <= tol);

  // Orb sunk 0.01 px into the floor (rolling contact): not a crush.
  scene.player.mode = "orb";
  scene.player.radius = 5;
  Object.assign(scene.player, { x: tileX + 4, y: tileY - 10 + 0.01 });
  assert.ok(scene.penetrationInto(tileX, tileY) <= tol);
  // Orb's bounding box corner overlaps the tile, but the circle does not: not a crush.
  Object.assign(scene.player, { x: tileX - 9.9, y: tileY - 9.9 });
  assert.ok(scene.penetrationInto(tileX, tileY) <= 0);
  // Orb centre inside the tile: full radius.
  Object.assign(scene.player, { x: tileX + 4, y: tileY + 4 });
  assert.ok(scene.penetrationInto(tileX, tileY) > tol);
});

// ---------------------------------------------------------------- save data

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    map,
  };
}

test("SaveData starts empty: no continue, only level 1 unlocked", () => {
  const save = new SaveData(memoryStorage(), 3);
  assert.equal(save.hasProgress(), false);
  assert.equal(save.continueLevel(), 0);
  assert.equal(save.isUnlocked(0), true);
  assert.equal(save.isUnlocked(1), false);
});

test("SaveData: entering and completing levels unlocks, tracks continue, and merges chips", () => {
  const storage = memoryStorage();
  const save = new SaveData(storage, 3);
  save.enterLevel(0);
  assert.equal(save.hasProgress(), true);
  assert.equal(save.continueLevel(), 0);
  save.completeLevel(0, ["chip_1", "chip_2"]);
  assert.equal(save.isUnlocked(1), true);
  assert.equal(save.isUnlocked(2), false);
  assert.equal(save.continueLevel(), 1);
  assert.equal(save.chipsFor(0), 2);
  save.completeLevel(0, ["chip_2", "chip_3"]); // replay: chips merge, never shrink
  assert.equal(save.chipsFor(0), 3);
  save.completeLevel(2, []); // finishing the last level keeps Continue on it
  assert.equal(save.continueLevel(), 2);
  assert.equal(save.isCompleted(2), true);
});

test("SaveData survives a reload through storage", () => {
  const storage = memoryStorage();
  const first = new SaveData(storage, 3);
  first.completeLevel(0, ["chip_1"]);
  first.enterLevel(1);
  const second = new SaveData(storage, 3);
  assert.equal(second.continueLevel(), 1);
  assert.equal(second.isUnlocked(1), true);
  assert.equal(second.chipsFor(0), 1);
});

test("SaveData ignores corrupt, foreign, and out-of-range saves instead of crashing", () => {
  const key = CONFIG.menu.saveKey;
  for (const bad of ["{not json", "null", "42", '{"version":99}', '{"version":1,"unlocked":"x","lastLevel":{}}']) {
    const save = new SaveData(memoryStorage({ [key]: bad }), 3);
    assert.equal(save.hasProgress(), false, `bad save: ${bad}`);
    assert.equal(save.isUnlocked(1), false);
  }
  const clamped = new SaveData(memoryStorage({ [key]: '{"version":1,"unlocked":99,"lastLevel":-4,"completed":{"7":{"chips":["a"]},"0":{"chips":["a",1,"a"]}}}' }), 3);
  assert.equal(clamped.data.unlocked, 2);
  assert.equal(clamped.continueLevel(), 0);
  assert.equal(clamped.chipsFor(0), 1);
  assert.equal(clamped.chipsFor(7), 0);
});

test("SaveData keeps working when storage throws (private mode, quota)", () => {
  const broken = {
    getItem() { throw new Error("denied"); },
    setItem() { throw new Error("quota"); },
  };
  const save = new SaveData(broken, 3);
  assert.doesNotThrow(() => save.enterLevel(1));
  assert.equal(save.continueLevel(), 1, "progress still works in memory");
});

test("SaveData.reset clears progress; unlockAllLevels dev flag is off by default", () => {
  const save = new SaveData(memoryStorage(), 3);
  save.completeLevel(0, ["c"]);
  save.reset();
  assert.equal(save.hasProgress(), false);
  assert.equal(save.isUnlocked(1), false);
  assert.equal(CONFIG.menu.unlockAllLevels, false);
});

// ---------------------------------------------------------------- menu scenes

function fakeCtx() {
  const target = () => {};
  const handler = {
    get: (_t, prop) => {
      if (prop === "createLinearGradient") return () => ({ addColorStop() {} });
      if (prop === "measureText") return () => ({ width: 10 });
      return target;
    },
    set: () => true,
  };
  return new Proxy({}, handler);
}

function menuGame({ save = null } = {}) {
  const sim = { scene: null };
  const game = {
    config: CONFIG,
    save,
    audio: null,
    time: { setTimeScale() {} },
    bus: { on: () => () => {}, emit() {} },
    rng: { next: () => 0.5 },
    camera: { x: 0, y: 0, width: 480, height: 270 },
    setScene(scene) { sim.scene = scene; },
  };
  // Reuse the real Input so key and mouse handling is the real code.
  return { game, sim };
}

async function withInput(game) {
  const { Input } = await import("../js/Input.js");
  const noop = () => {};
  const canvas = { width: 480, height: 270, addEventListener: noop, removeEventListener: noop, getBoundingClientRect: () => ({ left: 0, top: 0, width: 480, height: 270 }) };
  game.input = new Input({ addEventListener: noop, removeEventListener: noop }, canvas);
  game.input.setBindings(CONFIG.input.keys);
  return game.input;
}

const press = (input, code) => {
  input.onKeyDown({ code, preventDefault() {} });
};
const release = (input, code) => {
  input.onKeyUp({ code, preventDefault() {} });
};

test("main menu without a save offers NEW GAME, LEVEL SELECT and CREDITS", async () => {
  const { game } = menuGame({ save: new SaveData(memoryStorage(), 3) });
  await withInput(game);
  const menu = new MenuScene(game);
  assert.deepEqual(menu.items.map((i) => i.label), ["NEW GAME", "LEVEL SELECT", "CREDITS"]);
});

test("main menu with a save offers CONTINUE and starts the saved level", async () => {
  const save = new SaveData(memoryStorage(), 3);
  save.completeLevel(0, []);
  const { game, sim } = menuGame({ save });
  const input = await withInput(game);
  const menu = new MenuScene(game);
  menu.enter();
  assert.deepEqual(menu.items.map((i) => i.label), ["CONTINUE", "LEVEL SELECT", "CREDITS"]);
  press(input, "Enter");
  menu.update(1 / 60);
  input.endFrame();
  release(input, "Enter");
  await tick();
  assert.equal(sim.scene.constructor.name, "PlayScene");
  assert.equal(sim.scene.levelIndex, 1, "continues at level 2 after finishing level 1");
});

test("menu keyboard navigation wraps and LEVEL SELECT opens the level list", async () => {
  const { game, sim } = menuGame({ save: new SaveData(memoryStorage(), 3) });
  const input = await withInput(game);
  const menu = new MenuScene(game);
  menu.enter();
  press(input, "ArrowDown"); menu.update(1 / 60); input.endFrame(); release(input, "ArrowDown");
  assert.equal(menu.selected, 1);
  press(input, "ArrowDown"); menu.update(1 / 60); input.endFrame(); release(input, "ArrowDown");
  press(input, "ArrowDown"); menu.update(1 / 60); input.endFrame(); release(input, "ArrowDown");
  assert.equal(menu.selected, 0, "wraps around after the last item");
  press(input, "ArrowUp"); menu.update(1 / 60); input.endFrame(); release(input, "ArrowUp");
  assert.equal(menu.selected, 2, "wraps upwards to the last item");
  press(input, "ArrowUp"); menu.update(1 / 60); input.endFrame(); release(input, "ArrowUp");
  assert.equal(menu.selected, 1);
  press(input, "Space"); menu.update(1 / 60); input.endFrame(); release(input, "Space");
  await tick();
  assert.equal(sim.scene.constructor.name, "LevelSelectScene");
});

test("menu mouse: hover selects an item and clicking it activates", async () => {
  const { game, sim } = menuGame({ save: new SaveData(memoryStorage(), 3) });
  const input = await withInput(game);
  const menu = new MenuScene(game);
  menu.enter();
  const rect = menu.itemRect(1);
  input.onMouseMove({ clientX: rect.x + 10, clientY: rect.y + 5 });
  menu.update(1 / 60);
  assert.equal(menu.selected, 1);
  input.onMouseDown({ button: 0, clientX: rect.x + 10, clientY: rect.y + 5, preventDefault() {} });
  menu.update(1 / 60);
  await tick();
  assert.equal(sim.scene.constructor.name, "LevelSelectScene");
});

test("menus render without errors", async () => {
  const save = new SaveData(memoryStorage(), 3);
  save.completeLevel(0, ["chip_1"]);
  const { game } = menuGame({ save });
  await withInput(game);
  const ctx = fakeCtx();
  const menu = new MenuScene(game);
  menu.enter();
  await tick();
  assert.doesNotThrow(() => menu.render(ctx));
  const select = new LevelSelectScene(game);
  select.enter();
  await tick();
  assert.doesNotThrow(() => select.render(ctx));
});

test("level select shows names, locks levels, and refuses to start a locked one", async () => {
  const save = new SaveData(memoryStorage(), 3);
  save.enterLevel(0);
  const { game, sim } = menuGame({ save });
  const input = await withInput(game);
  const select = new LevelSelectScene(game);
  select.enter();
  await tick();
  assert.deepEqual(select.levelInfo.map((i) => i.name), ["Gudang Servis", "Sector B - Conveyor Gauntlet", "Ruang Kontrol"]);
  assert.deepEqual(select.levelInfo.map((i) => i.chips), [3, 2, 3]);
  assert.equal(select.isUnlocked(0), true);
  assert.equal(select.isUnlocked(2), false);

  press(input, "ArrowDown"); select.update(1 / 60); input.endFrame(); release(input, "ArrowDown");
  press(input, "ArrowDown"); select.update(1 / 60); input.endFrame(); release(input, "ArrowDown");
  assert.equal(select.selected, 2);
  press(input, "Enter"); select.update(1 / 60); input.endFrame(); release(input, "Enter");
  await tick();
  assert.equal(sim.scene, null, "locked level did not start");
  assert.ok(select.denyTimer > 0, "locked feedback is shown");
});

test("level select starts an unlocked level and Esc goes back to the main menu", async () => {
  const save = new SaveData(memoryStorage(), 3);
  save.completeLevel(1, []); // unlocks level 3
  const { game, sim } = menuGame({ save });
  const input = await withInput(game);
  const select = new LevelSelectScene(game);
  select.enter();
  assert.equal(select.selected, 2, "starts on the Continue level");
  press(input, "Enter"); select.update(1 / 60); input.endFrame(); release(input, "Enter");
  await tick();
  assert.equal(sim.scene.constructor.name, "PlayScene");
  assert.equal(sim.scene.levelIndex, 2);

  sim.scene = null;
  const again = new LevelSelectScene(game);
  again.enter();
  press(input, "Escape"); again.update(1 / 60); input.endFrame(); release(input, "Escape");
  await tick();
  assert.equal(sim.scene.constructor.name, "MenuScene");
});

test("level select scrolls when there are more levels than visible rows", async () => {
  const { game } = menuGame({ save: new SaveData(memoryStorage(), 3) });
  await withInput(game);
  const config = { ...CONFIG, levels: Array.from({ length: 9 }, (_, i) => `level_0${(i % 3) + 1}.js`), menu: { ...CONFIG.menu, visibleLevels: 4, unlockAllLevels: true } };
  game.config = config;
  const select = new LevelSelectScene(game);
  select.selected = 8;
  select.keepSelectionVisible();
  assert.equal(select.scroll, 5);
  select.selected = 0;
  select.keepSelectionVisible();
  assert.equal(select.scroll, 0);
});

test("starting a level records it as the Continue target and finishing it unlocks the next", async () => {
  const save = new SaveData(memoryStorage(), 3);
  const sim = await createSim(1, { save });
  assert.equal(save.continueLevel(), 1);
  assert.equal(save.isUnlocked(1), true);
  sim.bus.emit("goal:reached", { id: "goal_1" });
  assert.equal(save.isCompleted(1), true);
  assert.equal(save.isUnlocked(2), true);
  assert.equal(save.continueLevel(), 2);
});

// ---------------------------------------------------------------- pause menu

test("regression: pause > R restarts the CURRENT level (it used to restart level 1)", async () => {
  const sim = await createSim(1);
  const pause = new PauseScene(sim.game, sim.scene);
  press(sim.input, "KeyR");
  pause.update();
  sim.input.endFrame();
  release(sim.input, "KeyR");
  await tick();
  assert.equal(sim.nextScene.constructor.name, "PlayScene");
  assert.equal(sim.nextScene.levelIndex, 1);
});

test("pause > Backspace returns to the main menu", async () => {
  const sim = await createSim(1);
  sim.game.config = CONFIG;
  const pause = new PauseScene(sim.game, sim.scene);
  press(sim.input, "Backspace");
  pause.update();
  sim.input.endFrame();
  release(sim.input, "Backspace");
  await tick();
  assert.equal(sim.nextScene.constructor.name, "MenuScene");
});

test("settings: menu keys are bound and the level list matches the files on disk", () => {
  for (const action of ["menuUp", "menuDown", "confirm", "back", "quitToMenu"]) {
    assert.ok(CONFIG.input.keys[action]?.length > 0, `${action} bound`);
  }
  const onDisk = fs.readdirSync(new URL("../assets/data/levels/", import.meta.url)).filter((f) => /^level_\d+\.json$/.test(f)).sort();
  assert.deepEqual(CONFIG.levels, onDisk.map((f) => f.replace(".json", ".js")));
});
