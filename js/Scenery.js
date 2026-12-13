// TLDR Pure drawing of parallax background props. Deterministic per slot.
import { CONFIG } from "./settings.js";
import { SCENERY } from "./sceneryConfig.js";

const hash = (n) => (Math.imul(n + 101, 2654435761) >>> 16) & 255;

const PROPS = {
  windows(ctx, x, y, h) {
    for (let i = 0; i < 9; i += 1) {
      if ((h >> (i % 8)) & 1) ctx.fillRect(x + (i % 3) * 10, y + Math.floor(i / 3) * 14 + (h % 40), 5, 7);
    }
  },
  girder(ctx, x, y, h) {
    const height = CONFIG.display.height;
    ctx.fillRect(x, y, 6, height);
    ctx.fillRect(x + 26, y, 6, height);
    ctx.beginPath();
    for (let dy = h % 20; dy < height; dy += 26) {
      ctx.moveTo(x + 6, dy);
      ctx.lineTo(x + 26, dy + 26);
      ctx.moveTo(x + 26, dy);
      ctx.lineTo(x + 6, dy + 26);
    }
    ctx.stroke();
  },
  pipe(ctx, x, y, h, spacing) {
    const top = y + (h % 80);
    ctx.fillRect(x, top, spacing - 40, 7);
    ctx.fillRect(x, top - 3, 5, 13);
    ctx.fillRect(x + spacing - 45, top - 3, 5, 13);
    ctx.fillRect(x + 30, top, 7, CONFIG.display.height - top);
  },
  lamp(ctx, x, y, h) {
    const bottom = y + (h % 40);
    ctx.fillRect(x + 7, 0, 2, bottom);
    ctx.fillRect(x, bottom, 16, 5);
    ctx.beginPath();
    ctx.moveTo(x + 2, bottom + 5);
    ctx.lineTo(x + 14, bottom + 5);
    ctx.lineTo(x + 34, bottom + 60);
    ctx.lineTo(x - 18, bottom + 60);
    ctx.globalAlpha *= 0.4;
    ctx.fill();
  },
  crates(ctx, x, y, h) {
    for (let i = 0; i <= h % 3; i += 1) {
      ctx.strokeRect(x + i * 6, y - 24 * (i + 1), 22, 22);
      ctx.fillRect(x + i * 6 + 9, y - 24 * (i + 1), 4, 22);
    }
  },
};

export function renderScenery(ctx, cameraX) {
  for (const layer of SCENERY) {
    const scroll = cameraX * layer.factor;
    const first = Math.floor(scroll / layer.spacing) - 1;
    const count = Math.ceil(CONFIG.display.width / layer.spacing) + 2;
    for (let slot = first; slot <= first + count; slot += 1) {
      ctx.save();
      ctx.globalAlpha = layer.alpha;
      ctx.fillStyle = layer.color;
      ctx.strokeStyle = layer.color;
      PROPS[layer.kind](ctx, Math.round(slot * layer.spacing - scroll), layer.y, hash(slot), layer.spacing);
      ctx.restore();
    }
  }
}
