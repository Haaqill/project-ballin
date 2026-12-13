// TLDR Main menu visuals: title, floor, the two player forms, then a stage with an enemy and a hazard.
// Layout and cast live in CONFIG.ui.menu; colors come from the palette and theme.
import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { TEXT } from "./strings.js";
import { Sprites } from "./Sprites.js";
import { fillBackground, drawRowBox } from "./ui.js";

const floorY = () => CONFIG.display.height - CONFIG.ui.menu.floorHeight;

function drawActor(ctx, actor, time) {
  const m = CONFIG.ui.menu;
  const sprite = Sprites.get(actor.sprite);
  if (!sprite) return;
  const width = sprite.width * m.spriteScale;
  const height = sprite.height * m.spriteScale;
  const ground = actor.on === "stage" ? floorY() - m.stage.height : floorY();
  const lift = actor.bob ? ((Math.sin(time * actor.bob.speed) + 1) / 2) * actor.bob.amplitude : 0;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(actor.x), Math.round(ground - lift - height / 2));
  if (actor.spin) ctx.rotate(time * actor.spin);
  ctx.drawImage(sprite, -width / 2, -height / 2, width, height);
  ctx.restore();
}

export function renderMenuStage(ctx, time) {
  const m = CONFIG.ui.menu;
  const { width, height } = CONFIG.display;
  const top = floorY();
  fillBackground(ctx);
  ctx.fillStyle = PALETTE.menuFloor;
  ctx.fillRect(0, top, width, height - top);
  ctx.fillStyle = PALETTE.menuMachine;
  ctx.fillRect(m.stage.x, top - m.stage.height, m.stage.width, m.stage.height);
  ctx.fillStyle = PALETTE.steelMid;
  ctx.fillRect(0, top, width, m.floorRuleHeight);
  ctx.fillRect(m.stage.x, top - m.stage.height, m.stage.width, m.floorRuleHeight);
  for (const actor of m.cast) drawActor(ctx, actor, time);
}

export function renderMenuTitle(ctx) {
  const m = CONFIG.ui.menu;
  const theme = CONFIG.theme.warehouse;
  const x = CONFIG.display.width / 2;
  ctx.textAlign = "center";
  ctx.font = CONFIG.ui.fonts.title;
  ctx.fillStyle = theme.player;
  ctx.fillText(TEXT.menu.title, x, m.titleY);
  ctx.fillStyle = theme.playerAccent;
  ctx.fillRect(x - m.titleRuleHalfW, m.titleRuleY, m.titleRuleHalfW * 2, m.floorRuleHeight);
  ctx.font = CONFIG.ui.fonts.hint;
  ctx.fillStyle = theme.guide;
  ctx.fillText(TEXT.menu.subtitle, x, m.subtitleY);
}

// focus is 0..1, eased by the caller
export function renderMenuItem(ctx, rect, label, focus) {
  const m = CONFIG.ui.menu;
  const theme = CONFIG.theme.warehouse;
  const grow = focus * m.slide;
  const box = { x: rect.x - grow, y: rect.y, width: rect.width + grow * 2, height: rect.height };
  const active = focus > 0.5;
  drawRowBox(ctx, box, { active, idleStroke: PALETTE.steelBody });
  ctx.textAlign = "center";
  ctx.font = CONFIG.ui.fonts.item;
  ctx.fillStyle = active ? theme.playerAccent : theme.player;
  ctx.fillText(label, rect.x + rect.width / 2, rect.y + m.itemTextY);
}
