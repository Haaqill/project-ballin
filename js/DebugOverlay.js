import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";

const onOff = (flag) => (flag ? "ON" : "OFF");
const fmtPair = (a, b, d) => `(${a.toFixed(d)}, ${b.toFixed(d)})`;

// TLDR Dev overlay (F1 info, F2 hitboxes, F3 god mode); read-only view of game state.
export class DebugOverlay {
  constructor() {
    this.enabled = false;
    this.showHitboxes = false;
    this.godMode = false;
    this.fps = 0;
    this.warnings = [];
    this.maxWarnings = CONFIG.debug.maxWarnings;
  }

  toggle() {
    this.enabled = !this.enabled;
  }

  toggleHitboxes() {
    this.showHitboxes = !this.showHitboxes;
  }

  toggleGodMode() {
    this.godMode = !this.godMode;
  }

  // TLDR Exponential moving average of instantaneous fps.
  // fps = fps*s + (1/dt)*(1-s)
  updateFps(dt) {
    if (dt <= 0) return;
    const instant = 1 / dt;
    const s = CONFIG.debug.fpsSmoothing;
    this.fps = this.fps === 0 ? instant : this.fps * s + instant * (1 - s);
  }

  recordWarning(message) {
    if (!message) return;
    this.warnings.push(message);
    if (this.warnings.length > this.maxWarnings) this.warnings.shift();
    if (typeof console !== "undefined" && console.warn) console.warn(`[DebugOverlay] ${message}`);
  }

  renderHitboxes(ctx, level, projectiles, camX, camY) {
    const d = CONFIG.debug;
    ctx.lineWidth = 1;
    ctx.font = d.hitboxFont;
    ctx.textAlign = "left";
    for (const e of level.dynamicEntities ?? []) {
      if (e.active === false) continue;
      const ex = Math.round(e.x - camX);
      const ey = Math.round(e.y - camY);
      const ew = e.width ?? (e.radius ? e.radius * 2 : d.hitboxDefaultSize);
      const eh = e.height ?? (e.radius ? e.radius * 2 : d.hitboxDefaultSize);
      ctx.strokeStyle = e.tags?.includes("enemy") ? PALETTE.warn : PALETTE.debugOk;
      ctx.strokeRect(ex, ey, ew, eh);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fillText(e.type ?? "?", ex, ey - 2);
    }
    if (!Array.isArray(projectiles)) return;
    ctx.strokeStyle = PALETTE.debugProjectile;
    for (const p of projectiles) {
      ctx.strokeRect(Math.round(p.x - camX), Math.round(p.y - camY), p.width ?? d.projectileDefaultSize, p.height ?? d.projectileDefaultSize);
    }
  }

  // TLDR Velocity (blue) and last-normal (red) arrows from the player center.
  renderVectors(ctx, player, cx, cy) {
    const d = CONFIG.debug;
    ctx.lineWidth = d.lineWidth;
    ctx.strokeStyle = PALETTE.debugVelocity;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + player.vx * d.velocityScale, cy + player.vy * d.velocityScale);
    ctx.stroke();
    if (!player.lastNormal) return;
    ctx.strokeStyle = PALETTE.warn;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + player.lastNormal.x * d.normalScale, cy + player.lastNormal.y * d.normalScale);
    ctx.stroke();
  }

  renderContactTiles(ctx, player, camX, camY) {
    if (!Array.isArray(player.contactTiles)) return;
    const size = CONFIG.physics.tileSize;
    ctx.strokeStyle = PALETTE.prompt;
    ctx.lineWidth = 1;
    for (const tile of player.contactTiles) {
      ctx.strokeRect(Math.round(tile.tx * size - camX), Math.round(tile.ty * size - camY), size, size);
    }
  }

  infoLines(player, timeScale, level) {
    const n = level?.dynamicEntities?.filter((e) => e.active !== false).length ?? 0;
    const normal = player.lastNormal ? fmtPair(player.lastNormal.x, player.lastNormal.y, 2) : "none";
    const tiles = player.contactTiles?.length ? player.contactTiles.map((t) => `(${t.tx},${t.ty})`).join(" ") : "none";
    return [
      `FPS: ${this.fps.toFixed(0)} | ENT: ${n} | HITBOX(F2): ${onOff(this.showHitboxes)} | GOD(F3): ${onOff(this.godMode)}`,
      `MODE: ${player.mode} (${player.state}) | tScale: ${timeScale.toFixed(2)}`,
      `POS: ${fmtPair(player.x, player.y, 2)}`,
      `VEL: ${fmtPair(player.vx, player.vy, 1)} | spd: ${Math.hypot(player.vx, player.vy).toFixed(1)}`,
      `RESTING: ${Boolean(player.resting)} (cnt=${player.restCounter ?? 0}) | GND: ${Boolean(player.ground)}`,
      `NORMAL: ${normal}`,
      `TILES: ${tiles}`,
      ...this.warnings.map((w) => `${CONFIG.debug.warnPrefix} ${w}`),
    ];
  }

  renderInfoPanel(ctx, lines) {
    const d = CONFIG.debug;
    ctx.fillStyle = PALETTE.debugPanel;
    ctx.fillRect(d.panelX, d.panelY, d.panelWidth, d.panelPad + lines.length * d.lineHeight);
    ctx.font = d.panelFont;
    ctx.textAlign = "left";
    lines.forEach((line, i) => {
      ctx.fillStyle = line.startsWith(d.warnPrefix) ? PALETTE.warn : PALETTE.white;
      ctx.fillText(line, d.textX, d.textY + i * d.lineHeight);
    });
  }

  render(ctx, { player, camera, timeScale, level, projectiles }) {
    if (!this.enabled || !player) return;
    const camX = camera?.x ?? 0;
    const camY = camera?.y ?? 0;
    ctx.save();
    if (this.showHitboxes && level) this.renderHitboxes(ctx, level, projectiles, camX, camY);
    const orb = player.mode === "orb";
    const cx = (orb ? player.x + player.radius : player.x + player.width / 2) - camX;
    const cy = (orb ? player.y + player.radius : player.y + player.height / 2) - camY;
    this.renderVectors(ctx, player, cx, cy);
    this.renderContactTiles(ctx, player, camX, camY);
    this.renderInfoPanel(ctx, this.infoLines(player, timeScale, level));
    ctx.restore();
  }
}
