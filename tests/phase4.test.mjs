import test from "node:test";
import assert from "node:assert/strict";
import { Level } from "../src/level/Level.js";
import { Roller } from "../src/entities/enemies/Roller.js";
import { Spiker } from "../src/entities/enemies/Spiker.js";
import { Turret } from "../src/entities/enemies/Turret.js";
import { Lever } from "../src/entities/objects/Lever.js";
import { Door } from "../src/entities/objects/Door.js";
import { ImpactButton } from "../src/entities/objects/ImpactButton.js";
import { BreakablePanel } from "../src/entities/objects/BreakablePanel.js";
import { EventBus } from "../src/core/EventBus.js";
import { CONFIG } from "../src/config.js";

function makeLevel(rows = ["................", "################"]) {
  return new Level({
    meta: { id: "test", name: "Test", version: 1, tileSize: 16 },
    size: { w: rows[0].length, h: rows.length },
    tiles: {
      legend: { "#": "solid", ".": "empty", "^": "spike", "~": "electric" },
      rows,
    },
    entities: [],
  });
}

test("unknown entity type is rejected by level validation", () => {
  assert.throws(
    () => new Level({
      meta: { id: "test", name: "Test", tileSize: 16 },
      size: { w: 1, h: 1 },
      tiles: { legend: { ".": "empty" }, rows: ["."] },
      entities: [{ type: "UnknownThing", x: 0, y: 0 }],
    }),
    /unknown entity type/,
  );
});

test("lever target ID must exist", () => {
  assert.throws(
    () => new Level({
      meta: { id: "test", name: "Test", tileSize: 16 },
      size: { w: 1, h: 1 },
      tiles: { legend: { ".": "empty" }, rows: ["."] },
      entities: [{ type: "Lever", id: "lv1", x: 0, y: 16, props: { target: "missing" } }],
    }),
    /target id 'missing' was not found/,
  );
});

test("lever opens its registered door by target ID", () => {
  const level = makeLevel();
  level.dynamicEntities.push(new Lever({ id: "lv1", x: 16, y: 16, props: { target: "door1" } }));
  level.dynamicEntities.push(new Door({ id: "door1", x: 32, y: 16, props: { heightTiles: 2 } }));
  const lever = level.dynamicEntities[0];
  const door = level.dynamicEntities[1];
  const bus = new EventBus();
  assert.equal(lever.interact({ mode: "biped" }, bus, level), true);
  assert.equal(door.open, true);
});

test("roller is defeated only by fast Orb", () => {
  const roller = new Roller({ x: 16, y: 16, props: {} });
  const bus = new EventBus();
  const fastOrb = { mode: "orb", x: 16, y: 6, width: 10, height: 10, radius: 5, vx: 300, vy: 0, combo: 0 };
  roller.overlapsPlayer(fastOrb);
  roller.defeat(bus, fastOrb);
  assert.equal(roller.dead, true);
  assert.equal(fastOrb.combo, 1);

  const roller2 = new Roller({ x: 16, y: 16, props: {} });
  const slowOrb = { mode: "orb", x: 16, y: 6, radius: 5, vx: 100, vy: 0 };
  roller2.update(1 / 120, makeLevel(), slowOrb, bus);
  assert.equal(roller2.dead, false);
});

test("impact button activates its door above attack threshold", () => {
  const level = makeLevel();
  const door = new Door({ id: "door2", x: 32, y: 16, props: { heightTiles: 1 } });
  level.dynamicEntities.push(door);
  const button = new ImpactButton({ id: "button1", x: 16, y: 16, props: { target: "door2" } });
  const player = { mode: "orb", x: 18, y: 8, radius: 5, vx: CONFIG.orb.attackSpeedThreshold, vy: 0 };
  button.update(1 / 120, player, level, new EventBus());
  assert.equal(button.active, true);
  assert.equal(door.open, true);
});

test("breakable panel breaks only above attack threshold", () => {
  const panel = new BreakablePanel({ id: "panel1", x: 16, y: 16 });
  const slow = { mode: "orb", x: 18, y: 8, radius: 5, vx: 100, vy: 0 };
  panel.update(1 / 120, slow, new EventBus());
  assert.equal(panel.broken, false);

  const fast = { mode: "orb", x: 18, y: 8, radius: 5, vx: 300, vy: 0 };
  panel.update(1 / 120, fast, new EventBus());
  assert.equal(panel.broken, true);
});

test("spiker and turret classes are registered and constructible", () => {
  assert.equal(new Spiker({ x: 16, y: 16 }).type, "Spiker");
  assert.equal(new Turret({ x: 16, y: 16 }).type, "Turret");
});
