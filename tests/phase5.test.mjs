import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Level } from "../js/Level.js";
import { EventBus } from "../js/EventBus.js";
import { Rng } from "../js/Rng.js";
import { Particles } from "../js/Particles.js";
import { Hud } from "../js/Hud.js";
import { Audio } from "../js/Audio.js";
import { Sprites } from "../js/Sprites.js";
import { Terminal } from "../js/Terminal.js";
import { CONFIG } from "../js/settings.js";
import { PlayScene } from "../js/PlayScene.js";

test("level_01.json is a valid 120x30 tutorial level with all required sections", () => {
  const raw = fs.readFileSync(new URL("../assets/data/levels/level_01.json", import.meta.url), "utf8");
  const data = JSON.parse(raw);
  const level = new Level(data);

  assert.equal(level.size.w, 120);
  assert.equal(level.size.h, 30);

  const starts = level.entities.filter((e) => e.type === "PlayerStart");
  const checkpoints = level.dynamicEntities.filter((e) => e.type === "Checkpoint");
  const collectibles = level.dynamicEntities.filter((e) => e.type === "Collectible");
  const terminals = level.dynamicEntities.filter((e) => e.type === "Terminal");
  const goals = level.dynamicEntities.filter((e) => e.type === "Goal");

  assert.equal(starts.length, 1);
  assert.equal(checkpoints.length, 3);
  assert.equal(collectibles.length, 3);
  assert.equal(terminals.length, 10);
  assert.equal(goals.length, 1);

  // Verify 1-tile vent corridor at tx=58, ty=23 (ceiling ty=22 solid, floor ty=24 solid)
  assert.equal(level.getTile(58, 22), "solid");
  assert.equal(level.getTile(58, 23), "empty");
  assert.equal(level.getTile(58, 24), "solid");
});

test("PlayScene imports the packaged level module without fetching JSON", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("PlayScene must not fetch a level JSON file");
  };

  try {
    const scene = new PlayScene({
      bus: { on: () => () => {} },
      rng: null,
    });
    await scene.loadPromise;

    assert.ok(scene.level);
    assert.equal(scene.level.size.w, 120);
    assert.equal(scene.loadingError, null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Terminal activates only when player is nearby", () => {
  const terminal = new Terminal({ id: "t1", x: 100, y: 200, props: { text: "Hint" } });
  terminal.update({ x: 100, y: 180, width: 12, height: 20 });
  assert.equal(terminal.active, true);
  assert.equal(terminal.text, "Hint");

  terminal.update({ x: 300, y: 180, width: 12, height: 20 });
  assert.equal(terminal.active, false);
});

test("Particles respects maxCount and expires particles over time", () => {
  const particles = new Particles(new Rng(1));
  particles.emitBurst(100, 100, CONFIG.particles.maxCount + 20, "#ff9d42", 80, 0.2);
  assert.equal(particles.items.length, CONFIG.particles.maxCount);

  particles.update(0.25);
  assert.equal(particles.items.length, 0);
});

test("Hud tracks collectibles via EventBus and resets", () => {
  const bus = new EventBus();
  const hud = new Hud(bus);
  assert.equal(hud.collectedIds.size, 0);

  bus.emit("collectible:collected", { id: "chip_1" });
  bus.emit("collectible:collected", { id: "chip_2" });
  assert.equal(hud.collectedIds.size, 2);

  hud.reset(3);
  assert.equal(hud.collectedIds.size, 0);
  hud.destroy();
});

test("Audio binds EventBus safely in headless mode and toggles mute", () => {
  const bus = new EventBus();
  const audio = new Audio(bus);
  assert.equal(audio.muted, false);
  audio.toggleMute();
  assert.equal(audio.muted, true);
  bus.emit("mode:changed", { mode: "orb" });
  audio.play("jump");
  audio.destroy();
});

test("Sprites.init and Sprites.get are safe when canvas APIs are absent", () => {
  Sprites.init();
  const sprite = Sprites.get("biped_idle");
  assert.ok(sprite === null || typeof sprite === "object");
});
