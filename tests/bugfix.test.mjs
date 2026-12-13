import test from "node:test";
import assert from "node:assert/strict";
import { Level } from "../js/Level.js";
import { Crate } from "../js/Crate.js";
import { BreakablePanel } from "../js/BreakablePanel.js";
import { Game } from "../js/Game.js";
import { CONFIG } from "../js/settings.js";

const flat = () => new Level({
  meta: { id: "t", name: "t" }, size: { w: 10, h: 5 },
  tiles: { legend: { ".": "empty", "#": "solid" }, rows: ["..........", "..........", "..........", "..........", "##########"] },
  entities: [],
});

test("crate lands on the grid and pushes one tile", () => {
  const level = flat();
  const crate = new Crate({ x: 48, y: 32 });
  level.dynamicEntities.push(crate);
  for (let i = 0; i < 120; i += 1) crate.update(1 / 120, level);
  assert.equal(crate.y, 48);
  const player = { mode: "biped", ground: true, x: 48 - 12 - 0.001, y: 44, width: 12, height: 20 };
  assert.ok(crate.isPushableBy(player, 1));
  assert.ok(crate.push(1, level));
  assert.equal(crate.x, 64);
  assert.equal(crate.push(1, level), false);
});

test("panel honours heightTiles", () => {
  const panel = new BreakablePanel({ x: 0, y: 64, props: { heightTiles: 3 } });
  assert.deepEqual([panel.y, panel.height], [16, 48]);
});

test("a key press reaches exactly one update per frame", () => {
  globalThis.requestAnimationFrame = () => {};
  let pressed = true;
  const seen = [];
  const game = new Game({
    config: CONFIG, input: { endFrame: () => { pressed = false; } }, time: { step: (dt) => dt },
    camera: { update() {} }, renderer: { render() {} },
  });
  game.currentScene = { update: () => seen.push(pressed) };
  game.running = true;
  game.frame(1000 / 60);
  assert.deepEqual(seen.slice(0, 2), [true, false]);
});

import { Audio } from "../js/Audio.js";
import { LevelSelectScene } from "../js/LevelSelectScene.js";
import { SaveData } from "../js/SaveData.js";

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test("volume steps and survives reload", () => {
  const storage = memory();
  new Audio(null, storage).stepVolume(1);
  assert.ok(Math.abs(new Audio(null, storage).volume - 0.45) < 1e-9);
});

test("reset save needs two presses", () => {
  const save = new SaveData(memory());
  save.completeLevel(0);
  const scene = new LevelSelectScene({ save, config: CONFIG });
  scene.requestReset();
  assert.ok(save.hasProgress());
  scene.requestReset();
  assert.equal(save.hasProgress(), false);
});
