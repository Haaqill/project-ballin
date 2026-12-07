import test from "node:test";
import assert from "node:assert/strict";
import { overlapsAabb, moveAabb, circleOverlapsAabb } from "../src/physics/collision.js";
import * as stepModule from "../src/physics/step.js";
import { Level } from "../src/level/Level.js";
import { Player } from "../src/entities/Player.js";
import { CONFIG } from "../src/config.js";

const { stepBiped, stepOrb, predictOrbTrajectory } = stepModule;

function levelFromRows(rows) {
  return {
    getTile(tx, ty) {
      if (ty < 0 || ty >= rows.length || tx < 0 || tx >= rows[0].length) return "solid";
      return rows[ty][tx] === "#" ? "solid" : "empty";
    },
  };
}

test("AABB overlap rejects separated rectangles", () => {
  assert.equal(overlapsAabb(
    { x: 0, y: 0, width: 10, height: 10 },
    { x: 10, y: 0, width: 10, height: 10 },
  ), false);
});

test("AABB overlap detects corner and side contact", () => {
  assert.equal(overlapsAabb(
    { x: 0, y: 0, width: 10, height: 10 },
    { x: 9, y: 9, width: 10, height: 10 },
  ), true);
  assert.equal(overlapsAabb(
    { x: 0, y: 0, width: 10, height: 10 },
    { x: 5, y: 0, width: 10, height: 10 },
  ), true);
});

test("horizontal movement resolves against a tile wall", () => {
  const level = levelFromRows(["....", ".#.."]);
  const entity = { x: 0, y: 16, width: 12, height: 16, vx: 110, vy: 0, ground: false };
  const moved = moveAabb(entity, 16, 0, level);
  assert.ok(moved.x + moved.width <= 16);
  assert.equal(moved.vx, 0);
  assert.equal(moved.wallRight, true);
});

test("Biped stays finite over repeated simulation steps", () => {
  const level = levelFromRows(["......", "######"]);
  let state = { x: 16, y: 0, width: 12, height: 20, vx: 0, vy: 0, ground: false, coyote: 0, jumpBuffer: 0 };
  for (let i = 0; i < 120; i += 1) {
    state = stepBiped(state, {
      left: false,
      right: true,
      jumpPressed: i === 0,
      jumpReleased: false,
    }, 1 / 120, level);
  }
  assert.equal(Number.isFinite(state.x), true);
  assert.equal(Number.isFinite(state.y), true);
  assert.equal(Number.isFinite(state.vx), true);
});

test("Level validator rejects unknown tile types", () => {
  const data = {
    meta: { id: "bad", name: "Bad", tileSize: 16 },
    size: { w: 1, h: 1 },
    tiles: { legend: { "#": "not-a-type" }, rows: ["#"] },
    entities: [],
  };
  assert.throws(() => new Level(data), /unknown tile type/);
});

test("circle overlap detects AABB corner contact", () => {
  assert.equal(circleOverlapsAabb(
    { x: 8, y: 8, radius: 5 },
    { x: 10, y: 10, width: 10, height: 10 },
  ), true);
  assert.equal(circleOverlapsAabb(
    { x: 0, y: 0, radius: 5 },
    { x: 8, y: 8, width: 10, height: 10 },
  ), false);
});

test("Orb bounce never increases normal speed", () => {
  const level = levelFromRows([
    ".....",
    ".###.",
  ]);
  let state = { x: 8, y: 24, radius: 5, vx: 450, vy: 0 };
  const initial = Math.abs(state.vx);
  for (let i = 0; i < 20; i += 1) {
    state = stepOrb(state, 1 / 120, level);
  }
  assert.ok(Math.abs(state.vx) <= initial);
});

test("Orb sub-stepping prevents tunneling through a wall", () => {
  const level = levelFromRows([
    ".....",
    ".#...",
  ]);
  let state = { x: 8, y: 24, radius: 5, vx: 450, vy: 0 };
  for (let i = 0; i < 20; i += 1) {
    state = stepOrb(state, 1 / 120, level);
  }
  assert.equal(Number.isFinite(state.x), true);
  assert.equal(Number.isFinite(state.vx), true);
  assert.ok(state.x >= -CONFIG.physics.tileSize);
});

test("prediction follows the same Orb step function", () => {
  const level = levelFromRows([
    ".........",
    ".........",
    "#########",
  ]);
  let manual = { x: 40, y: 20, radius: 5, vx: 120, vy: -30 };
  for (let i = 0; i < 6; i += 1) {
    manual = stepOrb(manual, 1 / 120, level);
  }
  const predicted = predictOrbTrajectory(
    { x: 40, y: 20, radius: 5, vx: 120, vy: -30 },
    level,
    4,
  );
  assert.ok(Math.abs(predicted[0].x - manual.x) < 0.001);
  assert.ok(Math.abs(predicted[0].y - manual.y) < 0.001);
});

function isCirclePenetratingSolid(circle, level, tolerance = 0.01) {
  const tileSize = CONFIG.physics.tileSize;
  const minTx = Math.floor((circle.x - circle.radius) / tileSize);
  const maxTx = Math.floor((circle.x + circle.radius) / tileSize);
  const minTy = Math.floor((circle.y - circle.radius) / tileSize);
  const maxTy = Math.floor((circle.y + circle.radius) / tileSize);
  for (let ty = minTy; ty <= maxTy; ty += 1) {
    for (let tx = minTx; tx <= maxTx; tx += 1) {
      if (level.getTile(tx, ty) !== "solid") continue;
      const boxX = tx * tileSize;
      const boxY = ty * tileSize;
      const closestX = Math.max(boxX, Math.min(circle.x, boxX + tileSize));
      const closestY = Math.max(boxY, Math.min(circle.y, boxY + tileSize));
      const dist = Math.hypot(circle.x - closestX, circle.y - closestY);
      if (dist < circle.radius - tolerance) {
        return true;
      }
    }
  }
  return false;
}

test("Regression 1: Orb falling onto flat multi-tile floor never bounces horizontally", () => {
  const level = levelFromRows([
    ".".repeat(30),
    ".".repeat(30),
    ".".repeat(30),
    "#".repeat(30),
  ]);
  const heights = [16, 28, 38];
  const vxValues = [-200, -80, 0, 80, 200];
  for (const startY of heights) {
    for (const startVx of vxValues) {
      let state = { x: 240, y: startY, radius: 5, vx: startVx, vy: 50 };
      let bouncedVertically = false;
      for (let i = 0; i < 60; i += 1) {
        const prevVy = state.vy;
        state = stepOrb(state, 1 / 120, level);
        if (startVx > 0) {
          assert.ok(state.vx >= 0, `vx flipped negative (${state.vx}) for startVx=${startVx}`);
        } else if (startVx < 0) {
          assert.ok(state.vx <= 0, `vx flipped positive (${state.vx}) for startVx=${startVx}`);
        } else {
          assert.ok(Math.abs(state.vx) < 0.001, `vx became non-zero (${state.vx}) for startVx=0`);
        }
        if (prevVy > 30 && state.vy < 0) {
          bouncedVertically = true;
        }
      }
      assert.equal(bouncedVertically, true, `Expected vertical bounce for startY=${startY}, startVx=${startVx}`);
    }
  }
});

test("Regression 2: Orb rolling across 20 tile seams has no unexpected direction flip or y spike", () => {
  const level = levelFromRows([
    ".".repeat(25),
    ".".repeat(25),
    "#".repeat(25),
  ]);
  let state = { x: 16, y: 32 - 5, radius: 5, vx: 200, vy: 0 };
  for (let i = 0; i < 120; i += 1) {
    state = stepOrb(state, 1 / 120, level);
    assert.ok(state.vx >= 0, `vx reversed at step ${i}: ${state.vx}`);
    assert.ok(Math.abs(state.vy) < 0.01, `unexpected vy spike at step ${i}: ${state.vy}`);
  }
  assert.ok(state.x > 100, `Orb should have rolled forward, x=${state.x}`);
});

test("Regression 3: Resting Orb position has zero drift over 600 steps", () => {
  const level = levelFromRows([
    "..........",
    "..........",
    "##########",
  ]);
  let state = { x: 48, y: 20, radius: 5, vx: 5, vy: 0 };
  for (let i = 0; i < 300; i += 1) {
    state = stepOrb(state, 1 / 120, level);
    if (state.resting) break;
  }
  assert.equal(state.resting, true, "Orb should enter resting/sleep state");
  const restX = state.x;
  const restY = state.y;
  for (let i = 0; i < 600; i += 1) {
    state = stepOrb(state, 1 / 120, level);
    assert.equal(state.x, restX, `x drifted at step ${i}`);
    assert.equal(state.y, restY, `y drifted at step ${i}`);
    assert.equal(state.vx, 0);
    assert.equal(state.vy, 0);
  }
});

test("Regression 4: Orb aimed at outer and inner tile corners from 16 angles never ends inside solid", () => {
  // Outer corner at (32, 32) -> tile (2, 2)
  const outerLevel = levelFromRows([
    ".....",
    ".....",
    "..#..",
    ".....",
    ".....",
  ]);
  // Inner corner at (32, 32) -> tiles (2,1) and (1,2) and (2,2) solid
  const innerLevel = levelFromRows([
    ".....",
    "..#..",
    ".##..",
    ".....",
    ".....",
  ]);
  const speeds = [80, 225, 450];
  for (const speed of speeds) {
    for (let k = 0; k < 16; k += 1) {
      const angle = -0.2 * Math.PI + (k / 15) * (0.9 * Math.PI);
      const cornerX = 32;
      const cornerY = 32;
      let outerState = {
        x: cornerX - Math.cos(angle) * 8,
        y: cornerY - Math.sin(angle) * 8,
        radius: 5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
      };
      for (let step = 0; step < 25; step += 1) {
        outerState = stepOrb(outerState, 1 / 120, outerLevel);
        assert.equal(
          isCirclePenetratingSolid(outerState, outerLevel),
          false,
          `Outer corner penetration at speed=${speed}, angle=${k}, step=${step}`,
        );
      }

      // Inner corner: approach from top-left empty quadrant towards (32, 32)
      const innerAngle = (Math.PI / 4) * (0.2 + 0.6 * (k / 15));
      let innerState = {
        x: 20,
        y: 20,
        radius: 5,
        vx: Math.cos(innerAngle) * speed,
        vy: Math.sin(innerAngle) * speed,
      };
      for (let step = 0; step < 20; step += 1) {
        innerState = stepOrb(innerState, 1 / 120, innerLevel);
        assert.equal(
          isCirclePenetratingSolid(innerState, innerLevel),
          false,
          `Inner corner penetration at speed=${speed}, k=${k}, step=${step}`,
        );
      }
    }
  }
});

test("Regression 5: Maximum speed Orb does not tunnel through 1-tile thick wall", () => {
  const level = levelFromRows([
    "..#..",
    "..#..",
    "..#..",
    "#####",
  ]);
  let state = { x: 16, y: 24, radius: 5, vx: 450, vy: 0 };
  for (let i = 0; i < 30; i += 1) {
    state = stepOrb(state, 1 / 120, level);
    assert.ok(state.x <= 32 - 5 + 0.01, `Orb tunneled past wall! x=${state.x}`);
    assert.equal(isCirclePenetratingSolid(state, level), false);
  }
});

test("Regression 6: Prediction matches actual simulation for computeLaunchVelocity", () => {
  assert.equal(typeof stepModule.computeLaunchVelocity, "function", "computeLaunchVelocity must be exported");
  const level = levelFromRows([
    "............",
    "............",
    "............",
    "############",
  ]);
  const launch = stepModule.computeLaunchVelocity({ x: -35, y: 35 }, CONFIG);
  let manual = { x: 40, y: 30, radius: 5, vx: launch.vx, vy: launch.vy };
  const predicted = predictOrbTrajectory(
    { x: 40, y: 30, radius: 5, vx: launch.vx, vy: launch.vy },
    level,
    4,
  );
  for (let p = 0; p < 4; p += 1) {
    for (let s = 0; s < 6; s += 1) {
      manual = stepOrb(manual, CONFIG.loop.fixedStep, level);
    }
    assert.ok(Math.abs(predicted[p].x - manual.x) < 1e-6);
    assert.ok(Math.abs(predicted[p].y - manual.y) < 1e-6);
  }
});

test("Regression 7: computeLaunchVelocity depends only on drag, not anchor or ball position", () => {
  assert.equal(typeof stepModule.computeLaunchVelocity, "function", "computeLaunchVelocity must be exported");
  const down = stepModule.computeLaunchVelocity({ x: 0, y: 35 }, CONFIG);
  assert.ok(down.vy < 0, "Dragging down should launch upward (negative vy)");
  assert.equal(down.vx, 0);

  const left = stepModule.computeLaunchVelocity({ x: -35, y: 0 }, CONFIG);
  assert.ok(left.vx > 0, "Dragging left should launch right (positive vx)");
  assert.equal(left.vy, 0);

  const dead = stepModule.computeLaunchVelocity({ x: 1, y: 1 }, CONFIG);
  assert.equal(dead.vx, 0);
  assert.equal(dead.vy, 0);
  assert.equal(dead.cancelled, true);

  const drag = { x: -20, y: 30 };
  const v1 = stepModule.computeLaunchVelocity(drag, CONFIG);
  const v2 = stepModule.computeLaunchVelocity({ ...drag }, CONFIG);
  assert.deepEqual(v1, v2);
});

test("Regression 8: Resting Orb transforms to Biped standing cleanly on floor", () => {
  const level = levelFromRows([
    "..........",
    "..........",
    "..........",
    "##########",
  ]);
  // Floor top is y = 48.
  const player = new Player({ x: 40, y: 48 });
  player.tryTransform(level); // biped -> orb
  assert.equal(player.mode, "orb");
  // Let orb settle
  for (let i = 0; i < 120; i += 1) {
    player.updateOrb(1 / 120, null, level);
  }
  player.transformDelay = 0;
  const orbCenterX = player.x + player.radius;
  player.tryTransform(level); // orb -> biped
  assert.equal(player.mode, "biped");
  assert.ok(Math.abs((player.y + player.height) - 48) < 0.05, `Biped bottom=${player.y + player.height}, expected 48`);
  assert.ok(Math.abs((player.x + player.width / 2) - orbCenterX) < 0.01, "Biped shifted horizontally unexpectedly");
});

test("Player aiming uses screen-relative drag, supports dead zone, cancel, and air-shot", () => {
  const level = levelFromRows([
    "..........",
    "..........",
    "..........",
    "##########",
  ]);
  const player = new Player({ x: 40, y: 48 });
  player.ground = false;
  player.tryTransform(level); // air-shot
  assert.equal(player.mode, "orb");
  assert.equal(player.isAiming, true);

  // Begin aim at anchor (200, 150), drag down-left -> launches up-right
  player.beginAim({ x: 200, y: 150 });
  player.updateAim({ x: 165, y: 185 });
  assert.equal(player.launch({ x: 165, y: 185 }), true);
  assert.ok(player.vx > 0 && player.vy < 0);

  // Dead zone cancels launch
  player.beginAim({ x: 100, y: 100 });
  const prevVx = player.vx;
  const prevVy = player.vy;
  assert.equal(player.launch({ x: 102, y: 101 }), false);
  assert.equal(player.isAiming, false);
  assert.equal(player.vx, prevVx);
  assert.equal(player.vy, prevVy);

  // Cancel aim clears state
  player.beginAim({ x: 100, y: 100 });
  player.cancelAim();
  assert.equal(player.isAiming, false);
  assert.equal(player.aimAnchor, null);
});
