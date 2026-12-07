import { CONFIG } from "../../config.js";
import { Entity } from "../Entity.js";
import { Sprites } from "../../render/Sprites.js";

export class Bumper extends Entity {
  constructor({ id, x, y, props = {} }) {
    super({
      x: x - CONFIG.objects.bumperSize / 2,
      y: y - CONFIG.objects.bumperSize / 2,
      width: CONFIG.objects.bumperSize,
      height: CONFIG.objects.bumperSize,
      tag: "bumper",
    });
    this.id = id;
    this.strength = props.strength ?? 1;
  }

  update(dt, player) {
    if (player.mode !== "orb") return;
    const cx = player.x + player.radius;
    const cy = player.y + player.radius;
    const bx = this.x + this.width / 2;
    const by = this.y + this.height / 2;
    const dx = cx - bx;
    const dy = cy - by;
    const distance = Math.hypot(dx, dy) || 1;
    const radius = player.radius + this.width / 2;
    if (distance < radius) {
      const nx = dx / distance;
      const ny = dy / distance;
      const dot = player.vx * nx + player.vy * ny;
      if (dot < 0) {
        player.vx -= (1.8 * dot) * nx * this.strength;
        player.vy -= (1.8 * dot) * ny * this.strength;
      }
    }
  }

  render(ctx) {
    const sprite = Sprites.get("bumper");
    if (sprite) {
      ctx.drawImage(sprite, Math.round(this.x), Math.round(this.y));
      return;
    }
    ctx.fillStyle = "#ff9d42";
    ctx.beginPath();
    ctx.arc(this.x + this.width / 2, this.y + this.height / 2, this.width / 2, 0, Math.PI * 2);
    ctx.fill();
  }
}
