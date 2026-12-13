// TLDR Pure drawing for PlayScene: background, prompts, aim guides.
import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { computeLaunchVelocity, predictOrbTrajectory } from "./step.js";

const { width: W, height: H } = CONFIG.display;

export function renderLoading(ctx, message) {
  const theme = CONFIG.theme.warehouse;
  ctx.fillStyle = theme.backgroundBottom;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = theme.guide;
  ctx.textAlign = "center";
  ctx.font = CONFIG.playView.loadingFont;
  ctx.fillText(message, W / 2, H / 2);
}

export function renderBackground(ctx, cameraX, themeName) {
  const theme = CONFIG.theme[themeName] ?? CONFIG.theme[CONFIG.playView.defaultTheme];
  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, theme.backgroundTop);
  gradient.addColorStop(1, theme.backgroundBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);
  for (const layer of CONFIG.playView.parallaxLayers) {
    renderParallaxLayer(ctx, theme[layer.color], CONFIG.parallax[layer.factor], cameraX, layer);
  }
}

// TLDR Repeating skyline blocks; height = base + (idx*mul mod var).
function renderParallaxLayer(ctx, color, factor, cameraX, { baseY, period, heightVar }) {
  const v = CONFIG.playView;
  const offset = Math.floor((cameraX * factor) % period);
  ctx.fillStyle = color;
  for (let x = -offset - period; x < W + period; x += period) {
    const idx = Math.abs(Math.floor((x + cameraX * factor) / period));
    const h = v.parallaxBaseHeight + ((idx * v.parallaxHashMul) % heightVar);
    ctx.fillRect(x, baseY - h, period - v.parallaxGap, h + H - baseY);
    ctx.fillRect(x + v.parallaxCapOffset, baseY - h - v.parallaxCapHeight, v.parallaxCapWidth, v.parallaxCapHeight);
  }
}

export function renderLeverPrompts(ctx, player, level) {
  if (!player || player.mode !== "biped" || !level) return;
  const v = CONFIG.playView;
  const cx = player.x + player.width / 2;
  const cy = player.y + player.height / 2;
  for (const entity of level.dynamicEntities) {
    if (entity.type !== "Lever") continue;
    const ex = entity.x + entity.width / 2;
    const ey = entity.y + entity.height / 2;
    if (Math.hypot(cx - ex, cy - ey) > CONFIG.objects.interactionDistance) continue;
    ctx.fillStyle = PALETTE.promptBox;
    ctx.fillRect(Math.round(ex - v.leverPromptHalfW), Math.round(entity.y - v.leverPromptLift), v.leverPromptHalfW * 2, v.leverPromptBoxH);
    ctx.fillStyle = PALETTE.prompt;
    ctx.font = v.leverPromptFont;
    ctx.textAlign = "center";
    ctx.fillText(v.leverPromptText, Math.round(ex), Math.round(entity.y - v.leverPromptTextLift));
  }
}

// TLDR Dotted predicted path of the current aim.
export function renderAimTrajectory(ctx, player, level) {
  const v = CONFIG.playView;
  const launch = computeLaunchVelocity(player.getAimDrag(), CONFIG);
  if (launch.cancelled) return;
  const state = { x: player.x + player.radius, y: player.y + player.radius, radius: player.radius, vx: launch.vx, vy: launch.vy };
  ctx.fillStyle = PALETTE.white;
  for (const point of predictOrbTrajectory(state, level, v.aimSamples, v.aimStepsPerPoint)) {
    ctx.beginPath();
    ctx.arc(point.x, point.y, v.aimDotRadius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// TLDR Screen-space drag line, anchor dot and strength bar.
export function renderAimDragIndicator(ctx, player) {
  const v = CONFIG.playView;
  const anchor = player.aimAnchor;
  const mouse = player.aimMouse ?? anchor;
  const launch = computeLaunchVelocity(player.getAimDrag(), CONFIG);
  const accent = CONFIG.theme.warehouse.playerAccent;
  const tint = launch.cancelled ? PALETTE.guide : accent;

  ctx.save();
  ctx.strokeStyle = tint;
  ctx.lineWidth = 1;
  ctx.setLineDash(v.aimDash);
  ctx.beginPath();
  ctx.moveTo(anchor.x, anchor.y);
  ctx.lineTo(mouse.x, mouse.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(anchor.x, anchor.y, v.aimAnchorRadius, 0, Math.PI * 2);
  ctx.fill();

  const barX = Math.max(v.aimBarMargin, Math.min(W - v.aimBarWidth - v.aimBarMargin, anchor.x - v.aimBarWidth / 2));
  const barY = Math.max(v.aimBarMargin, anchor.y - v.aimBarLift);
  ctx.fillStyle = PALETTE.aimBar;
  ctx.fillRect(barX, barY, v.aimBarWidth, v.aimBarHeight);
  ctx.fillStyle = tint;
  ctx.fillRect(barX, barY, Math.round(v.aimBarWidth * launch.strength), v.aimBarHeight);
  ctx.restore();
}
