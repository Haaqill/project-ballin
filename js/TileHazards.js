// TLDR Detects tile deaths: spike/electric contact and solid-tile crush.
import { CONFIG } from "./settings.js";
import { aabbTileBounds } from "./collision.js";

// TLDR Depth (px) the player sinks into a tile; orb uses its circle, biped its box.
// orb: r - dist(center, tile); biped: min(overlapX, overlapY)
export function penetrationInto(p, tileX, tileY) {
  const size = CONFIG.physics.tileSize;
  if (p.mode === "orb") {
    const cx = p.x + p.radius;
    const cy = p.y + p.radius;
    const closestX = Math.max(tileX, Math.min(cx, tileX + size));
    const closestY = Math.max(tileY, Math.min(cy, tileY + size));
    return p.radius - Math.hypot(cx - closestX, cy - closestY);
  }
  const overlapX = Math.min(p.x + p.width, tileX + size) - Math.max(p.x, tileX);
  const overlapY = Math.min(p.y + p.height, tileY + size) - Math.max(p.y, tileY);
  return Math.min(overlapX, overlapY);
}

// TLDR Returns a death payload or null.
export function findTileDeath(player, level) {
  const size = CONFIG.physics.tileSize;
  const { left, right, top, bottom } = aabbTileBounds(player);
  for (let ty = top; ty <= bottom; ty += 1) {
    for (let tx = left; tx <= right; tx += 1) {
      const tile = level.getTile(tx, ty);
      if (tile === "spike" || tile === "electric") return { cause: "hazard", respawned: false, hazard: tile };
      if (tile === "solid" && penetrationInto(player, tx * size, ty * size) > CONFIG.physics.crushTolerance) {
        return { cause: "crush", respawned: false };
      }
    }
  }
  return null;
}
