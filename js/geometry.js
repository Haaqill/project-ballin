// TLDR Pure overlap helpers shared by all entities.
export function aabbOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

// TLDR True when circle (cx,cy,r) touches rect.
// closest point on rect to circle center, then dist^2 <= r^2
export function circleHitsRect(cx, cy, r, rect) {
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.width));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.height));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= r * r;
}

// TLDR Orb center point of the player.
export function orbCenter(player) {
  return { x: player.x + player.radius, y: player.y + player.radius };
}

// TLDR Tile-aligned box overlap test (tile at px,py of size).
export function tileOverlapsBox(px, py, size, box) {
  return px < box.x + box.width && px + size > box.x && py < box.y + box.height && py + size > box.y;
}
