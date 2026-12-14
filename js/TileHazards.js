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
  const feet = player.y + player.height;
  // TLDR Look 1px below too: a spike read as "solid" can be stood on.
  for (let ty = top; ty <= Math.floor((feet + 1) / size); ty += 1) {
    for (let tx = left; tx <= right; tx += 1) {
      const tile = level.getTile(tx, ty);
      const raw = level.legend[level.rows[ty]?.[tx]];
      // A block partly over a spike makes getTile say "solid". Only the real block is safe.
      if (raw === "spike" && tile === "solid") {
        const onBlock = level.blockers.some((b) => b.isSolid?.() !== false
          && player.x < b.x + b.width && player.x + player.width > b.x && Math.abs(feet - b.y) < 2);
        if (!onBlock) return { cause: "hazard", respawned: false, hazard: raw };
      }
      if (ty > bottom) continue;
      if (tile === "spike" || tile === "electric") return { cause: "hazard", respawned: false, hazard: tile };
      if (tile === "solid" && penetrationInto(player, tx * size, ty * size) > CONFIG.physics.crushTolerance) {
        return { cause: "crush", respawned: false };
      }
    }
  }
  return null;
}
