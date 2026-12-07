import { CONFIG } from "../../config.js";
import { Entity } from "../Entity.js";
import { Sprites } from "../../render/Sprites.js";

export class Projectile extends Entity {
  constructor({ x, y, vx = 0, vy = 0 }) {
    super({ x, y, width: CONFIG.enemy.projectileRadius * 2, height: CONFIG.enemy.projectileRadius * 2, tag: "projectile" });
    this.radius = CONFIG.enemy.projectileRadius;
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
    const tx = Math.floor(cx / CONFIG.physics.tileSize);
    const ty = Math.floor(cy / CONFIG.physics.tileSize);
    if (level.getTile(tx, ty) === "solid") {
      this.dead = true;
      return;
    }
    const hit = (
      cx > player.x &&
      cx < player.x + player.width &&
      cy > player.y &&
      cy < player.y + player.height
    );
    if (hit) {
      this.dead = true;
      bus.emit("player:died", { cause: "projectile", respawned: false });
    }
  }

  render(ctx) {
    if (this.dead) return;
    const sprite = Sprites.get("projectile");
    if (sprite) {
      ctx.drawImage(sprite, Math.round(this.x - 1), Math.round(this.y - 1));
      return;
    }
    ctx.fillStyle = "#ffd8a8";
    ctx.beginPath();
    ctx.arc(this.x + this.radius, this.y + this.radius, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}
