import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { Entity } from "./Entity.js";
import { orbCenter } from "./geometry.js";
import { blit } from "./draw.js";

export class Bumper extends Entity {
  constructor({ id, x, y, props = {} }) {
    const size = CONFIG.objects.bumperSize;
    super({ x: x - size / 2, y: y - size / 2, width: size, height: size, tag: "bumper" });
    this.id = id;
    this.strength = props.strength ?? 1;
  }

  // TLDR Reflect inbound orb velocity along the contact normal.
  // v -= bounce * dot(v,n) * n * strength
  update(dt, player, bus) {
    if (player.mode !== "orb") return;
    const c = orbCenter(player);
    const dx = c.x - (this.x + this.width / 2);
    const dy = c.y - (this.y + this.height / 2);
    const distance = Math.hypot(dx, dy) || 1;
    if (distance >= player.radius + this.width / 2) return;
    const nx = dx / distance;
    const ny = dy / distance;
    const dot = player.vx * nx + player.vy * ny;
    if (dot < 0) {
      const k = CONFIG.objects.bumperBounce * dot * this.strength;
      player.vx -= k * nx;
      player.vy -= k * ny;
      bus?.emit("bumper:bounced", { id: this.id });
    }
  }

  render(ctx) {
    if (blit(ctx, "bumper", this.x, this.y)) return;
    ctx.fillStyle = PALETTE.orange;
    ctx.beginPath();
    ctx.arc(this.x + this.width / 2, this.y + this.height / 2, this.width / 2, 0, Math.PI * 2);
    ctx.fill();
  }
}
