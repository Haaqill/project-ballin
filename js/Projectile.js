// TLDR Turret bullet.
import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { Entity } from "./Entity.js";
import { blit } from "./draw.js";

export class Projectile extends Entity {
  constructor({ x, y, vx = 0, vy = 0 }) {
    const r = CONFIG.enemy.projectileRadius;
    super({ x, y, width: r * 2, height: r * 2, tag: "projectile" });
    this.radius = r;
    this.vx = vx;
    this.vy = vy;
    this.dead = false;
  }

  update(dt, level, player, bus) {
    if (this.dead) return;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const cx = this.x + this.radius;
    const cy = this.y + this.radius;
    const size = CONFIG.physics.tileSize;
    if (level.getTile(Math.floor(cx / size), Math.floor(cy / size)) === "solid") {
      this.dead = true;
      return;
    }
    const hit = cx > player.x && cx < player.x + player.width && cy > player.y && cy < player.y + player.height;
    if (hit) {
      this.dead = true;
      bus.emit("player:died", { cause: "projectile", respawned: false });
    }
  }

  render(ctx) {
    if (this.dead) return;
    if (blit(ctx, "projectile", this.x, this.y, { offset: CONFIG.enemy.projectileSpritePad })) return;
    ctx.fillStyle = PALETTE.peach;
    ctx.beginPath();
    ctx.arc(this.x + this.radius, this.y + this.radius, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}
