// TLDR Draw a cached sprite at a pixel-snapped position; returns false if none.
import { Sprites } from "./Sprites.js";

export function blit(ctx, name, x, y, { frame = 0, offset = 0, size = null } = {}) {
  const sprite = Sprites.get(name, frame);
  if (!sprite) return false;
  const px = Math.round(x - offset);
  const py = Math.round(y - offset);
  if (size) ctx.drawImage(sprite, px, py, size.w, size.h);
  else ctx.drawImage(sprite, px, py);
  return true;
}

// TLDR Flat colored box used when sprites are unavailable.
export function fillBox(ctx, box, color) {
  ctx.fillStyle = color;
  ctx.fillRect(box.x, box.y, box.width, box.height);
}
