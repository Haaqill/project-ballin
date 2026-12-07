import { CONFIG } from "../../config.js";
import { Entity } from "../Entity.js";
import { Sprites } from "../../render/Sprites.js";

export class ImpactButton extends Entity {
  constructor({ id, x, y, props = {} }) {
    super({
      x,
      y: y - CONFIG.objects.impactButtonHeight,
      width: CONFIG.objects.impactButtonWidth,
      height: CONFIG.objects.impactButtonHeight,
      tag: "impact-button",
    });
    this.id = id;
    this.target = props.target;
    this.active = false;
  }

  update(dt, player, level, bus) {
    if (this.active || player.mode !== "orb") return;
    if (Math.hypot(player.vx, player.vy) < CONFIG.orb.attackSpeedThreshold) return;
    const cx = player.x + player.radius;
    const cy = player.y + player.radius;
    const closestX = Math.max(this.x, Math.min(cx, this.x + this.width));
    const closestY = Math.max(this.y, Math.min(cy, this.y + this.height));
    const dx = cx - closestX;
    const dy = cy - closestY;
    if (dx * dx + dy * dy <= player.radius * player.radius) {
      this.active = true;
      bus.emit("impact-button:activated", { id: this.id, target: this.target });
      const door = level.dynamicEntities.find((entity) => entity.id === this.target && entity.type === "Door");
      if (door) door.open = true;
    }
  }

  render(ctx) {
    const sprite = Sprites.get(this.active ? "impact_button_on" : "impact_button_off");
    if (sprite) {
      ctx.drawImage(sprite, Math.round(this.x), Math.round(this.y));
      return;
    }
    ctx.fillStyle = this.active ? "#70d68c" : "#ff9d42";
    ctx.fillRect(this.x, this.y, this.width, this.height);
  }
}
