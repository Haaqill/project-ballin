// TLDR Shared menu-scene helpers: hit tests, hover tracking, common drawing.
import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";

const { width: W, height: H } = CONFIG.display;

// TLDR Announce a UI sound by name on the bus ("move", "confirm", ...). Audio maps it; scenes know no sounds.
export const cue = (game, name) => game.bus?.emit(`ui:${name}`);

export const hit = (rect, x, y) => x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;

// TLDR Reports true only when the mouse actually moved since last poll.
export class PointerTracker {
  constructor() {
    this.last = { x: -1, y: -1 };
  }

  moved(mouse) {
    if (mouse.x === this.last.x && mouse.y === this.last.y) return false;
    this.last = { x: mouse.x, y: mouse.y };
    return true;
  }
}

export function fillBackground(ctx, flat = false) {
  const theme = CONFIG.theme.warehouse;
  if (flat) {
    ctx.fillStyle = theme.backgroundBottom;
  } else {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, theme.backgroundTop);
    gradient.addColorStop(1, theme.backgroundBottom);
    ctx.fillStyle = gradient;
  }
  ctx.fillRect(0, 0, W, H);
}

// TLDR Centered heading with an accent rule beneath it.
export function drawHeading(ctx, text, y, ruleY, ruleHalfW) {
  const theme = CONFIG.theme.warehouse;
  ctx.textAlign = "center";
  ctx.fillStyle = theme.player;
  ctx.font = CONFIG.ui.fonts.heading;
  ctx.fillText(text, W / 2, y);
  ctx.fillStyle = theme.playerAccent;
  ctx.fillRect(W / 2 - ruleHalfW, ruleY, ruleHalfW * 2, 2);
}

export function drawHint(ctx, text, bottom, font = CONFIG.ui.fonts.small) {
  ctx.textAlign = "center";
  ctx.fillStyle = CONFIG.theme.warehouse.guide;
  ctx.font = font;
  ctx.fillText(text, W / 2, H - bottom);
}

// TLDR Selectable row/button box: idle fill, active fill + accent outline.
export function drawRowBox(ctx, rect, { active = false, denied = false, idleFill = PALETTE.rowIdle, idleStroke = null } = {}) {
  const accent = CONFIG.theme.warehouse.playerAccent;
  ctx.fillStyle = denied ? PALETTE.rowDenied : active ? PALETTE.rowActive : idleFill;
  ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
  const stroke = active ? (denied ? PALETTE.warn : accent) : idleStroke;
  if (stroke) {
    ctx.strokeStyle = stroke;
    const i = CONFIG.ui.strokeInset;
    ctx.strokeRect(rect.x + i, rect.y + i, rect.width - i * 2, rect.height - i * 2);
  }
}
