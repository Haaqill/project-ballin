// TLDR Toggle switch for a target entity.
import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { Entity } from "./Entity.js";
import { blit, fillBox } from "./draw.js";

export class Lever extends Entity {
  constructor({ id, x, y, props = {} }) {
    super({
      x,
      y: y - CONFIG.objects.leverHeight,
      width: CONFIG.objects.leverWidth,
      height: CONFIG.objects.leverHeight,
      tag: "lever",
    });
    this.id = id;
    this.target = props.target;
    this.active = false;
  }

  interact(player, bus, level) {
    if (player.mode !== "biped") return false;
    this.active = !this.active;
    bus.emit("lever:changed", { id: this.id, target: this.target, active: this.active });
    const door = level.findDoor(this.target);
    if (door) door.open = this.active;
    return true;
  }

  render(ctx) {
    if (blit(ctx, this.active ? "lever_on" : "lever_off", this.x, this.y)) return;
    fillBox(ctx, this, this.active ? PALETTE.greenAlt : PALETTE.orange);
  }
}
