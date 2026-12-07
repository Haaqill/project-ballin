import { CONFIG } from "../../config.js";
import { Entity } from "../Entity.js";
import { Sprites } from "../../render/Sprites.js";

export class BreakablePanel extends Entity {
  constructor({ id, x, y, props = {} }) {
    super({
      x,
      y: y - CONFIG.objects.breakableHeight,
      width: CONFIG.objects.breakableWidth,
      height: CONFIG.objects.breakableHeight,
      tag: "breakable-panel",
    });
    this.id = id;
    this.type = "BreakablePanel";
    this.broken = false;
  }

  update(dt, player, bus) {
    if (this.broken || player.mode !== "orb") return;
    if (Math.hypot(player.vx, player.vy) < CONFIG.orb.attackSpeedThreshold) return;
    const cx = player.x + player.radius;
    const cy = player.y + player.radius;
    const closestX = Math.max(this.x, Math.min(cx, this.x + this.width));
    const closestY = Math.max(this.y, Math.min(cy, this.y + this.height));
    const dx = cx - closestX;
    const dy = cy - closestY;
    if (dx * dx + dy * dy <= player.radius * player.radius) {
      this.broken = true;
      bus.emit("panel:broken", { id: this.id });
    }
  }

  render(ctx) {
    if (this.broken) return;
    const sprite = Sprites.get("breakable_panel");
    if (sprite) {
      ctx.drawImage(sprite, Math.round(this.x), Math.round(this.y));
      return;
    }
    ctx.fillStyle = "#7f93a0";
    ctx.fillRect(this.x, this.y, this.width, this.height);
    ctx.strokeStyle = "#d8dfe5";
    ctx.beginPath();
    ctx.moveTo(this.x + 3, this.y + 3);
    ctx.lineTo(this.x + this.width - 3, this.y + this.height - 3);
    ctx.moveTo(this.x + this.width - 3, this.y + 3);
    ctx.lineTo(this.x + 3, this.y + this.height - 3);
    ctx.stroke();
  }
}
