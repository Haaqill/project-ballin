// TLDR Button triggered by a fast Orb.
import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { Entity } from "./Entity.js";
import { circleHitsRect, orbCenter } from "./geometry.js";
import { blit, fillBox } from "./draw.js";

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
    const c = orbCenter(player);
    if (!circleHitsRect(c.x, c.y, player.radius, this)) return;
    this.active = true;
    bus.emit("impact-button:activated", { id: this.id, target: this.target });
    const door = level.findDoor(this.target);
    if (door) door.open = true;
  }

  render(ctx) {
    if (blit(ctx, this.active ? "impact_button_on" : "impact_button_off", this.x, this.y)) return;
    fillBox(ctx, this, this.active ? PALETTE.greenAlt : PALETTE.orange);
  }
}
