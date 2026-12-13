// TLDR Shared walking-enemy motion: gravity + tile collision + patrol limits.
// (used by Hopper, Charger, Brute; set enemy.vx before calling stepGrounded)
import { CONFIG } from "./settings.js";
import { moveAabb } from "./collision.js";

export function stepGrounded(enemy, dt, level) {
  enemy.vy = Math.min(enemy.vy + CONFIG.physics.gravity * dt, CONFIG.enemy.maxFallSpeed);
  const next = moveAabb(enemy, enemy.vx * dt, enemy.vy * dt, level);
  enemy.x = next.x;
  enemy.y = next.y;
  enemy.vx = next.vx;
  enemy.vy = next.vy;
  enemy.ground = next.ground;
  return next;
}

// TLDR Turn around at walls or at +-range/2 from startX (range in px).
export function bounceAtLimits(enemy, next, range) {
  const half = range / 2;
  if (next.wallRight || enemy.x >= enemy.startX + half) enemy.direction = -1;
  else if (next.wallLeft || enemy.x <= enemy.startX - half) enemy.direction = 1;
}

export const centerOf = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
