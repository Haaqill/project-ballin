// TLDR One-time pickup: absorbs the next enemy or hazard hit.
import { CONFIG } from "./settings.js";
import { Entity } from "./Entity.js";
import { aabbOverlap } from "./geometry.js";

export class ShieldPickup extends Entity {
  // x, y = center
  constructor({ id, x, y }) {
    const size = CONFIG.shield.size;
    super({ x: x - size / 2, y: y - size / 2, width: size, height: size, tag: "pickup" });
    this.id = id;
    this.taken = false;
  }

  update(dt, player) {
    if (this.taken || player.shield || !aabbOverlap(player, this)) return;
    this.taken = true;
    player.shield = true;
  }

  render(ctx) {
    if (this.taken) return;
    ctx.save();
    ctx.strokeStyle = CONFIG.shield.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(this.x + this.width / 2, this.y + this.height / 2, this.width / 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
