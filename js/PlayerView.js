// TLDR Draws the player (orb or biped) with interpolation; no game logic.
import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { Sprites } from "./Sprites.js";

const BIPED_SPRITE = Object.freeze({ run: "biped_run", jump: "biped_jump", fall: "biped_fall", idle: "biped_idle" });

function renderOrb(ctx, p, drawX, drawY) {
  const view = CONFIG.playerView;
  const theme = CONFIG.theme.warehouse;
  const charged = Math.hypot(p.vx, p.vy) >= CONFIG.orb.attackSpeedThreshold;
  const sprite = Sprites.get(charged ? "orb_charged" : "orb_normal");
  ctx.save();
  if (sprite) {
    if (charged) {
      ctx.shadowBlur = view.orbGlowBlur;
      ctx.shadowColor = theme.playerAccent;
    }
    ctx.drawImage(sprite, Math.round(drawX), Math.round(drawY));
  } else {
    ctx.shadowBlur = charged ? view.fallbackGlowBlur : 0;
    ctx.shadowColor = theme.playerAccent;
    ctx.fillStyle = charged ? theme.playerAccent : theme.player;
    ctx.beginPath();
    ctx.arc(Math.round(drawX + p.radius), Math.round(drawY + p.radius), p.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (p.transformFeedbackTimer > 0) {
    const half = view.feedbackBoxHalf;
    ctx.strokeStyle = PALETTE.warn;
    ctx.strokeRect(Math.round(drawX + p.radius - half), Math.round(drawY + p.radius - half), half * 2, half * 2);
  }
}

function renderBiped(ctx, p, drawX, drawY) {
  const view = CONFIG.playerView;
  const frame = Math.floor(p.animTimer * view.animFps) % view.runFrames;
  const sprite = Sprites.get(BIPED_SPRITE[p.state] ?? BIPED_SPRITE.idle, frame);
  if (sprite) {
    ctx.drawImage(sprite, Math.round(drawX), Math.round(drawY));
    return;
  }
  ctx.fillStyle = CONFIG.theme.warehouse.player;
  ctx.fillRect(Math.round(drawX), Math.round(drawY), p.width, p.height);
  ctx.fillStyle = CONFIG.theme.warehouse.playerAccent;
  ctx.fillRect(Math.round(drawX), Math.round(drawY), p.width, view.fallbackAccentHeight);
}

// TLDR Entry point. draw = prev + (cur - prev) * alpha
export function renderPlayer(ctx, player, alpha = 1) {
  const drawX = player.prevX + (player.x - player.prevX) * alpha;
  const drawY = player.prevY + (player.y - player.prevY) * alpha;
  if (player.mode === "orb") renderOrb(ctx, player, drawX, drawY);
  else renderBiped(ctx, player, drawX, drawY);
}
