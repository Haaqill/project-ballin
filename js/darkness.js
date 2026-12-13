// TLDR Dark zones: a full-screen black layer with holes for the flashlight and lamps.
import { CONFIG } from "./settings.js";
import { DARK } from "./fxConfig.js";
import { aabbOverlap } from "./geometry.js";

export class Darkness {
  constructor() {
    this.layer = null;
    this.amount = 0;
    this.angle = 0;
    this.clock = 0;
  }

  update(dt, player, level) {
    this.clock += dt;
    const inside = level.dynamicEntities.some((e) => e.type === "DarkZone" && aabbOverlap(player, e));
    this.amount += ((inside ? 1 : 0) - this.amount) * Math.min(1, DARK.fadeSpeed * dt);
    // the beam follows movement and turns smoothly
    const moving = Math.hypot(player.vx, player.vy) > 1;
    const target = moving ? Math.atan2(player.vy * 0.4, player.vx || Math.cos(this.angle)) : this.angle;
    const turn = Math.atan2(Math.sin(target - this.angle), Math.cos(target - this.angle));
    this.angle += turn * Math.min(1, DARK.turnSpeed * dt);
  }

  render(ctx, camera, player, level) {
    if (this.amount < 0.01 || !globalThis.document) return;
    const { width, height } = CONFIG.display;
    if (!this.layer) {
      this.layer = document.createElement("canvas");
      this.layer.width = width;
      this.layer.height = height;
    }
    const dark = this.layer.getContext("2d");
    dark.globalCompositeOperation = "source-over";
    dark.clearRect(0, 0, width, height);
    dark.globalAlpha = DARK.alpha;
    dark.fillStyle = DARK.color;
    dark.fillRect(0, 0, width, height);
    dark.globalAlpha = 1;
    dark.globalCompositeOperation = "destination-out";

    const x = player.x + player.width / 2 - camera.x;
    const y = player.y + player.height / 2 - camera.y;
    const flicker = 1 + Math.sin(this.clock * DARK.flickerRate) * DARK.flickerAmount;
    const light = (cx, cy, radius) => {
      const g = dark.createRadialGradient(cx, cy, 0, cx, cy, radius);
      g.addColorStop(0, "rgba(0,0,0,1)");
      g.addColorStop(0.6, "rgba(0,0,0,0.8)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      dark.fillStyle = g;
    };
    light(x, y, DARK.halo);
    dark.fillRect(x - DARK.halo, y - DARK.halo, DARK.halo * 2, DARK.halo * 2);
    light(x, y, DARK.beamLength * flicker);
    dark.beginPath();
    dark.moveTo(x, y);
    dark.arc(x, y, DARK.beamLength * flicker, this.angle - DARK.beamSpread, this.angle + DARK.beamSpread);
    dark.closePath();
    dark.fill();
    for (const lamp of level.dynamicEntities) {
      if (lamp.type !== "Lamp" || !lamp.lit) continue;
      const lx = lamp.x + lamp.width / 2 - camera.x;
      const ly = lamp.y - camera.y;
      light(lx, ly, DARK.lampRadius);
      dark.fillRect(lx - DARK.lampRadius, ly - DARK.lampRadius, DARK.lampRadius * 2, DARK.lampRadius * 2);
    }
    ctx.save();
    ctx.globalAlpha = this.amount;
    ctx.drawImage(this.layer, 0, 0);
    ctx.restore();
  }
}
