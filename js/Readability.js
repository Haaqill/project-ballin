// TLDR Contrast helpers: dim backdrop, lit terrain edges, light and outline on the player.
import { CONFIG } from "./settings.js";
import { FX } from "./fxConfig.js";

export function renderBackdrop(ctx) {
  const b = FX.backdrop;
  if (!b.enabled) return;
  ctx.save();
  ctx.globalAlpha = b.alpha;
  ctx.fillStyle = b.color;
  ctx.fillRect(0, 0, CONFIG.display.width, CONFIG.display.height);
  ctx.restore();
}

export function renderTileEdges(ctx, level, x, y) {
  const t = FX.terrain;
  if (!t.enabled) return;
  const size = level.tileSize;
  const open = (dx, dy) => level.getTile(x + dx, y + dy) !== "solid";
  const px = x * size;
  const py = y * size;
  ctx.fillStyle = t.side;
  if (open(-1, 0)) ctx.fillRect(px, py, t.sideWidth, size);
  if (open(1, 0)) ctx.fillRect(px + size - t.sideWidth, py, t.sideWidth, size);
  if (open(0, 1)) ctx.fillRect(px, py + size - t.sideWidth, size, t.sideWidth);
  ctx.fillStyle = t.top;
  if (open(0, -1)) ctx.fillRect(px, py, size, t.topWidth);
}

export function renderSpotlight(ctx, player) {
  const s = FX.spotlight;
  if (!s.enabled) return;
  const x = player.x + player.width / 2;
  const y = player.y + player.height / 2;
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, s.radius);
  gradient.addColorStop(0, `rgba(${s.color},${s.alpha})`);
  gradient.addColorStop(1, `rgba(${s.color},0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(x - s.radius, y - s.radius, s.radius * 2, s.radius * 2);
}

// caller owns save/restore
export function applyOutline(ctx) {
  if (!FX.outline.enabled) return;
  ctx.shadowColor = FX.outline.color;
  ctx.shadowBlur = FX.outline.blur;
}
