// TLDR Death cinematic: time stops, FOV punches in, camera rolls, "HIT BY ...!" slams onto the screen.
// Pure presentation. PlayScene owns the dead flag and the respawn timer; this only drives camera + overlay.
import { PALETTE } from "./palette.js";

const ease = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

export const DEATH_CAM = Object.freeze({
  hold: 1e6,
  skipAfter: 0.6,
  freeze: 0.12,
  zoomTo: 1.9,
  rollTo: 0.11,
  punch: 0.14,
});

const COLORS = Object.freeze({ enemy: PALETTE.red, hazard: PALETTE.orange, fall: PALETTE.cyan, projectile: PALETTE.orangeSoft, crush: PALETTE.warn });

const HAZARDS = Object.freeze({ saw: "A SAW BLADE", laser: "A LASER GRID", lava: "LAVA", troll: "A TROLL TRAP", spike: "SPIKES", spikes: "SPIKES" });

// TLDR Dynamic headline from the death payload.
export function deathHeadline(cause, payload = {}) {
  if (cause === "fall") return "FELL INTO THE VOID!";
  if (cause === "crush") return "CRUSHED!";
  if (cause === "enemy") return `HIT BY ${payload.enemy?.type ? `A ${String(payload.enemy.type).toUpperCase()}` : "AN ENEMY"}!`;
  if (cause === "projectile") return "HIT BY A PROJECTILE!";
  if (cause === "hazard") return `HIT BY ${HAZARDS[payload.hazard] ?? (payload.hazard ? String(payload.hazard).toUpperCase() : "A HAZARD")}!`;
  return `HIT BY ${String(cause).toUpperCase()}!`;
}

export class DeathCam {
  constructor() {
    this.active = false;
    this.t = 0;
    this.headline = "";
    this.color = COLORS.enemy;
    this.side = 1;
    this.deathNo = 0;
  }

  start(cause, payload, deathNo, cam, rngValue = 0.5, final = false) {
    this.final = final;
    this.active = true;
    this.t = 0;
    this.headline = deathHeadline(cause, payload);
    this.color = COLORS[cause] ?? COLORS.hazard;
    this.side = rngValue < 0.5 ? -1 : 1;
    this.deathNo = deathNo;
    cam.punch?.(DEATH_CAM.punch);
  }

  stop(cam) {
    this.active = false;
    cam.deathRoll = 0;
    cam.punchZ = 0;
  }

  get canSkip() {
    return this.active && this.t >= DEATH_CAM.skipAfter;
  }

  // TLDR Called instead of the normal follow while dead. The world itself is frozen by PlayScene.
  update(dt, cam, player, level) {
    if (!this.active) return;
    this.t += dt;
    const k = ease(this.t / 1.1);
    const pulse = DEATH_CAM.punch * Math.exp(-this.t * 10);
    cam.zoom = 1 + (DEATH_CAM.zoomTo - 1) * k + pulse;
    cam.deathRoll = this.side * DEATH_CAM.rollTo * k + Math.sin(this.t * 38) * 0.012 * Math.exp(-this.t * 6);
    const z = cam.zoom;
    const cx = player.x + (player.width ?? 0) / 2;
    const cy = player.y + (player.height ?? 0) / 2;
    const follow = 1 - Math.exp(-9 * dt);
    cam.x += (cx - cam.width / 2 - cam.x) * follow;
    cam.y += (cy - cam.height / 2 - cam.y) * follow;
    cam.x = Math.max(0, Math.min(level.pixelWidth - cam.width, cam.x));
    cam.y = Math.max(0, Math.min(level.pixelHeight - cam.height, cam.y));
    void z;
  }

  // TLDR Screen-space overlay, drawn after the HUD. Minecraft-style: red tint, big title, cause, prompt. No button.
  render(ctx, cam, player) {
    if (!this.active) return;
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    const t = this.t;
    const k = ease(t / 0.9);
    const text = (str, x, y, size, color, alpha = 1) => {
      ctx.font = `bold ${size}px monospace`;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = PALETTE.bgBottom;
      ctx.fillText(str, x + Math.max(1, size * 0.08), y + Math.max(1, size * 0.08));
      ctx.fillStyle = color;
      ctx.fillText(str, x, y);
      ctx.globalAlpha = 1;
    };
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Red tint fades in, darker toward the edges.
    ctx.globalAlpha = 0.5 * k;
    ctx.fillStyle = PALETTE.enemyFallback;
    ctx.fillRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, h * 0.9);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(17,21,26,0.8)");
    ctx.globalAlpha = k;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;

    // Impact lines from the player, quick.
    if (t < 0.45 && player) {
      const s = cam.toScreen(player.x + (player.width ?? 0) / 2, player.y + (player.height ?? 0) / 2);
      ctx.strokeStyle = this.color;
      ctx.globalAlpha = 0.8 * (1 - t / 0.45);
      ctx.lineWidth = Math.max(1, h * 0.006);
      for (let i = 0; i < 14; i += 1) {
        const a = (i / 14) * Math.PI * 2 + (i % 2) * 0.1;
        const r0 = h * (0.06 + 0.3 * ease(t / 0.35));
        const r1 = r0 + h * (0.04 + 0.05 * (((i * 7) % 5) / 4));
        ctx.beginPath();
        ctx.moveTo(s.x + Math.cos(a) * r0, s.y + Math.sin(a) * r0);
        ctx.lineTo(s.x + Math.cos(a) * r1, s.y + Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    const tt = t - DEATH_CAM.freeze;
    if (tt > 0) {
      const fit = (str, size) => {
        ctx.font = `bold ${size}px monospace`;
        const m = ctx.measureText(str).width;
        return m > w * 0.9 ? Math.floor((size * w * 0.9) / m) : size;
      };
      const pop = 1 + 0.35 * Math.exp(-tt * 14);
      const a = Math.min(1, tt / 0.15);
      const title = "YOU DIED";
      const ts = Math.round(fit(title, h * 0.17) * pop);
      text(title, w / 2, h * 0.34, ts, PALETTE.white, a);
      text(this.headline, w / 2, h * 0.34 + ts * 0.9, fit(this.headline, h * 0.06), this.color, a);
      if (tt > 0.25) text(`Deaths: ${this.deathNo}`, w / 2, h * 0.58, fit("Deaths: 00", h * 0.05), PALETTE.peach, Math.min(1, (tt - 0.25) / 0.2));
      if (this.final) {
        if (tt > 0.45) text("OUT OF LIVES", w / 2, h * 0.78, fit("OUT OF LIVES", h * 0.06), PALETTE.warn, Math.min(1, (tt - 0.45) / 0.25));
      } else if (this.canSkip) {
        const blink = 0.55 + 0.45 * Math.sin(t * 5);
        text("Press SPACE or click to respawn", w / 2, h * 0.78, fit("Press SPACE or click to respawn", h * 0.05), PALETTE.cream, blink);
      }
    }

    // Impact flash.
    if (t < DEATH_CAM.freeze) {
      ctx.globalAlpha = 0.7 * (1 - t / DEATH_CAM.freeze);
      ctx.fillStyle = PALETTE.cream;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }
}
