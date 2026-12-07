import { CONFIG } from "../../config.js";
import { Entity } from "../Entity.js";
import { Sprites } from "../../render/Sprites.js";

export class Collectible extends Entity {
  constructor({ id, x, y, props = {} }) {
    super({
      x: x - CONFIG.objects.collectibleRadius,
      y: y - CONFIG.objects.collectibleRadius,
      width: CONFIG.objects.collectibleRadius * 2,
      height: CONFIG.objects.collectibleRadius * 2,
      tag: "collectible",
    });
    this.id = id;
    this.collected = false;
  }

  update(dt, player, bus) {
    if (this.collected) return;
    const cx = player.mode === "orb" ? player.x + player.radius : player.x + player.width / 2;
    const cy = player.mode === "orb" ? player.y + player.radius : player.y + player.height / 2;
    const bx = this.x + CONFIG.objects.collectibleRadius;
    const by = this.y + CONFIG.objects.collectibleRadius;
    if (Math.hypot(cx - bx, cy - by) < CONFIG.objects.collectibleRadius + 8) {
      this.collected = true;
      bus.emit("collectible:collected", { id: this.id });
    }
  }

  render(ctx) {
    if (this.collected) return;
    const sprite = Sprites.get("collectible");
    if (sprite) {
      ctx.drawImage(sprite, Math.round(this.x - 1), Math.round(this.y - 1));
      return;
    }
    ctx.fillStyle = "#70b7d2";
    ctx.beginPath();
    ctx.moveTo(this.x + 5, this.y);
    ctx.lineTo(this.x + 10, this.y + 5);
    ctx.lineTo(this.x + 5, this.y + 10);
    ctx.lineTo(this.x, this.y + 5);
    ctx.closePath();
    ctx.fill();
  }
}
