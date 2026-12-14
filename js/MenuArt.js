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

function drawFactory(ctx, time, width, floor) {
  const box = (color, x, y, w, h, alpha = 1) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
  ctx.save();
  // Skyline with blinking windows.
  for (let i = 0; i < 14; i += 1) {
    const x = i * 36 - 6;
    const h = 55 + ((i * 47) % 80);
    box("#141c30", x, floor - h, 32, h);
    for (let row = 0; row < (h - 12) / 14; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        if ((i * 7 + row * 3 + col + Math.floor(time / 2)) % 5 === 0) box("#ffd23f", x + 5 + col * 9, floor - h + 7 + row * 14, 3, 4, 0.35);
      }
    }
  }
  // Girders and swinging lamps.
  for (const x of [58, 414]) {
    box("#2c3b4a", x - 4, 0, 8, floor, 0.55);
    for (let y = 6; y < floor; y += 22) box("#3d5566", x - 7, y, 14, 3, 0.55);
  }
  for (const x of [112, 368]) {
    const sway = Math.sin(time * 1.2 + x) * 5;
    box("#56697a", x + sway / 2, 0, 1, 44);
    box("#ff8a30", x - 7 + sway, 44, 15, 5);
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = "#ffd23f";
    ctx.beginPath();
    ctx.moveTo(x + sway, 49);
    ctx.lineTo(x - 36 + sway * 2, floor);
    ctx.lineTo(x + 36 + sway * 2, floor);
    ctx.fill();
  }
  // Ledges, hovering chips and rising sparks.
  for (const [x, y] of [[20, 138], [414, 118]]) {
    box("#56697a", x, y, 48, 8);
    box("#35d0ff", x, y, 48, 2);
    box("#ffd23f", x + 21, y - 15 + Math.sin(time * 3 + x) * 3, 6, 6);
  }
  for (let i = 0; i < 28; i += 1) {
    const y = floor - ((time * (8 + (i % 5) * 4) + i * 41) % floor);
    box(i % 3 ? "#35d0ff" : "#ff8a30", (i * 73) % width, y, 2, 2, 0.45);
  }
  ctx.restore();
}

export function renderMenuStage(ctx, time) {
  const m = CONFIG.ui.menu;
  const { width, height } = CONFIG.display;
  const top = floorY();
  fillBackground(ctx);
  drawFactory(ctx, time, width, top);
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
