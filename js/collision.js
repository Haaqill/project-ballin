import { CONFIG } from "./settings.js";

export function overlapsAabb(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export function aabbTileBounds(entity) {
  const tileSize = CONFIG.physics.tileSize;
  return {
    left: Math.floor(entity.x / tileSize),
    right: Math.floor((entity.x + entity.width - CONFIG.physics.epsilon) / tileSize),
    top: Math.floor(entity.y / tileSize),
    bottom: Math.floor((entity.y + entity.height - CONFIG.physics.epsilon) / tileSize),
  };
}

export function isSolidTile(level, tx, ty) {
  return level.getTile(tx, ty) === "solid";
}

export function circleOverlapsAabb(circle, box) {
  const closestX = Math.max(box.x, Math.min(circle.x, box.x + box.width));
  const closestY = Math.max(box.y, Math.min(circle.y, box.y + box.height));
  const dx = circle.x - closestX;
  const dy = circle.y - closestY;
  return (dx * dx + dy * dy) <= circle.radius * circle.radius;
}

function computeFallbackNormal(cx, cy, vx, vy, box) {
  const left = cx - box.x;
  const right = box.x + box.width - cx;
  const top = cy - box.y;
  const bottom = box.y + box.height - cy;
  const minPen = Math.min(left, right, top, bottom);

  // If center is strictly inside the AABB, push out along minimum penetration axis.
  if (minPen > CONFIG.physics.epsilon) {
    if (minPen === left) return { nx: -1, ny: 0, extraDepth: left };
    if (minPen === right) return { nx: 1, ny: 0, extraDepth: right };
    if (minPen === top) return { nx: 0, ny: -1, extraDepth: top };
    return { nx: 0, ny: 1, extraDepth: bottom };
  }

  // Center lies right on a corner/edge: fall back to reversed velocity or upward normal.
  const speed = Math.hypot(vx, vy);
  if (speed > CONFIG.physics.epsilon) {
    return { nx: -vx / speed, ny: -vy / speed, extraDepth: 0 };
  }
  return { nx: 0, ny: -1, extraDepth: 0 };
}

function findOverlappingTileContacts(cx, cy, radius, vx, vy, level, filterInternal) {
  const tileSize = CONFIG.physics.tileSize;
  const minTx = Math.floor((cx - radius) / tileSize);
  const maxTx = Math.floor((cx + radius) / tileSize);
  const minTy = Math.floor((cy - radius) / tileSize);
  const maxTy = Math.floor((cy + radius) / tileSize);
  const contacts = [];

  for (let ty = minTy; ty <= maxTy; ty += 1) {
    for (let tx = minTx; tx <= maxTx; tx += 1) {
      if (!isSolidTile(level, tx, ty)) continue;
      const box = {
        x: tx * tileSize,
        y: ty * tileSize,
        width: tileSize,
        height: tileSize,
      };
      const closestX = Math.max(box.x, Math.min(cx, box.x + box.width));
      const closestY = Math.max(box.y, Math.min(cy, box.y + box.height));
      let dx = cx - closestX;
      let dy = cy - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq >= radius * radius) continue;

      let nx;
      let ny;
      let penetration;

      if (distSq < CONFIG.physics.epsilon * CONFIG.physics.epsilon) {
        const fb = computeFallbackNormal(cx, cy, vx, vy, box);
        nx = fb.nx;
        ny = fb.ny;
        penetration = radius + fb.extraDepth;
      } else {
        if (filterInternal) {
          if (dx < 0 && isSolidTile(level, tx - 1, ty)) dx = 0;
          if (dx > 0 && isSolidTile(level, tx + 1, ty)) dx = 0;
          if (dy < 0 && isSolidTile(level, tx, ty - 1)) dy = 0;
          if (dy > 0 && isSolidTile(level, tx, ty + 1)) dy = 0;
        }
        const filteredDist = Math.hypot(dx, dy);
        if (filteredDist < CONFIG.physics.epsilon) {
          // Purely internal seam contact; skip.
          continue;
        }
        nx = dx / filteredDist;
        ny = dy / filteredDist;
        const rawDist = Math.sqrt(distSq);
        penetration = radius - rawDist;
      }

      if (penetration > 0) {
        contacts.push({ tx, ty, nx, ny, penetration });
      }
    }
  }

  contacts.sort((a, b) => b.penetration - a.penetration);
  return contacts;
}

export function isCircleGroundSupported(circle, level) {
  const probeY = circle.y + 1;
  const tileSize = CONFIG.physics.tileSize;
  const minTx = Math.floor((circle.x - circle.radius) / tileSize);
  const maxTx = Math.floor((circle.x + circle.radius) / tileSize);
  const ty = Math.floor((probeY + circle.radius) / tileSize);
  for (let tx = minTx; tx <= maxTx; tx += 1) {
    if (!isSolidTile(level, tx, ty)) continue;
    const box = { x: tx * tileSize, y: ty * tileSize, width: tileSize, height: tileSize };
    if (circleOverlapsAabb({ x: circle.x, y: probeY, radius: circle.radius }, box)) {
      return true;
    }
  }
  return false;
}

export function isCircleInsideSolid(circle, level, tolerance = CONFIG.physics.epsilon) {
  const tileSize = CONFIG.physics.tileSize;
  const minTx = Math.floor((circle.x - circle.radius) / tileSize);
  const maxTx = Math.floor((circle.x + circle.radius) / tileSize);
  const minTy = Math.floor((circle.y - circle.radius) / tileSize);
  const maxTy = Math.floor((circle.y + circle.radius) / tileSize);
  for (let ty = minTy; ty <= maxTy; ty += 1) {
    for (let tx = minTx; tx <= maxTx; tx += 1) {
      if (!isSolidTile(level, tx, ty)) continue;
      const boxX = tx * tileSize;
      const boxY = ty * tileSize;
      const closestX = Math.max(boxX, Math.min(circle.x, boxX + tileSize));
      const closestY = Math.max(boxY, Math.min(circle.y, boxY + tileSize));
      const dist = Math.hypot(circle.x - closestX, circle.y - closestY);
      if (dist < circle.radius - tolerance) {
        return { tx, ty, penetration: circle.radius - dist };
      }
    }
  }
  return null;
}

export function resolveCircleVsSolidTiles(circle, level) {
  const radius = circle.radius;
  const result = {
    x: circle.x,
    y: circle.y,
    vx: circle.vx,
    vy: circle.vy,
    ground: false,
    ceiling: false,
    wallLeft: false,
    wallRight: false,
    lastNormal: null,
    contactTiles: [],
    emergencyCorrection: false,
  };

  const contactMap = new Map();
  const iterations = CONFIG.orb.collisionIterations;

  for (let iter = 0; iter < iterations; iter += 1) {
    const contacts = findOverlappingTileContacts(
      result.x,
      result.y,
      radius,
      result.vx,
      result.vy,
      level,
      true,
    );
    if (contacts.length === 0) break;

    const deepest = contacts[0];
    result.x += deepest.nx * deepest.penetration;
    result.y += deepest.ny * deepest.penetration;

    const vn = result.vx * deepest.nx + result.vy * deepest.ny;
    if (vn < 0) {
      if (Math.abs(vn) < CONFIG.orb.bounceRestThreshold) {
        result.vx -= vn * deepest.nx;
        result.vy -= vn * deepest.ny;
      } else {
        result.vx -= (1 + CONFIG.orb.restitution) * vn * deepest.nx;
        result.vy -= (1 + CONFIG.orb.restitution) * vn * deepest.ny;
      }
    }

    result.lastNormal = { x: deepest.nx, y: deepest.ny };
    contactMap.set(`${deepest.tx},${deepest.ty}`, { tx: deepest.tx, ty: deepest.ty });

    if (deepest.ny < -0.5) result.ground = true;
    if (deepest.ny > 0.5) result.ceiling = true;
    if (deepest.nx < -0.5) result.wallRight = true;
    if (deepest.nx > 0.5) result.wallLeft = true;
  }

  // Emergency correction if any solid overlap remains after all iterations.
  const remaining = findOverlappingTileContacts(
    result.x,
    result.y,
    radius - CONFIG.physics.epsilon,
    result.vx,
    result.vy,
    level,
    false,
  );
  if (remaining.length > 0) {
    const best = remaining[0];
    result.x += best.nx * best.penetration;
    result.y += best.ny * best.penetration;
    const vn = result.vx * best.nx + result.vy * best.ny;
    if (vn < 0) {
      result.vx -= vn * best.nx;
      result.vy -= vn * best.ny;
    }
    result.lastNormal = { x: best.nx, y: best.ny };
    contactMap.set(`${best.tx},${best.ty}`, { tx: best.tx, ty: best.ty });
    result.emergencyCorrection = true;
    if (best.ny < -0.5) result.ground = true;
    if (best.ny > 0.5) result.ceiling = true;
    if (best.nx < -0.5) result.wallRight = true;
    if (best.nx > 0.5) result.wallLeft = true;
  }

  result.contactTiles = Array.from(contactMap.values());
  return result;
}

export function moveAabb(entity, dx, dy, level) {
  const result = { ...entity, ground: false, ceiling: false, wallLeft: false, wallRight: false };

  result.x += dx;
  let bounds = aabbTileBounds(result);
  if (dx !== 0) {
    if (dx > 0) {
      for (let ty = bounds.top; ty <= bounds.bottom; ty += 1) {
        if (isSolidTile(level, bounds.right, ty)) {
          result.x = bounds.right * CONFIG.physics.tileSize - result.width - CONFIG.physics.epsilon;
          result.vx = 0;
          result.wallRight = true;
          break;
        }
      }
    } else {
      for (let ty = bounds.top; ty <= bounds.bottom; ty += 1) {
        if (isSolidTile(level, bounds.left, ty)) {
          result.x = (bounds.left + 1) * CONFIG.physics.tileSize + CONFIG.physics.epsilon;
          result.vx = 0;
          result.wallLeft = true;
          break;
        }
      }
    }
  }

  result.y += dy;
  bounds = aabbTileBounds(result);
  if (dy >= 0) {
    for (let tx = bounds.left; tx <= bounds.right; tx += 1) {
      if (isSolidTile(level, tx, bounds.bottom)) {
        result.y = bounds.bottom * CONFIG.physics.tileSize - result.height - CONFIG.physics.epsilon;
        result.vy = 0;
        result.ground = true;
        break;
      }
    }
  } else {
    for (let tx = bounds.left; tx <= bounds.right; tx += 1) {
      if (isSolidTile(level, tx, bounds.top)) {
        result.y = (bounds.top + 1) * CONFIG.physics.tileSize + CONFIG.physics.epsilon;
        result.vy = 0;
        result.ceiling = true;
        break;
      }
    }
  }
  return result;
}
