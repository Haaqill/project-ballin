// TLDR Level exit trigger.
import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { Entity } from "./Entity.js";
import { aabbOverlap } from "./geometry.js";
import { blit, fillBox } from "./draw.js";

export class Goal extends Entity {
  constructor({ id, x, y }) {
    super({
      x,
      y: y - CONFIG.objects.goalHeight,
      width: CONFIG.objects.goalWidth,
      height: CONFIG.objects.goalHeight,
      tag: "goal",
    });
    this.id = id;
    this.reached = false;
  }

  update(dt, player, bus) {
    if (this.reached || !aabbOverlap(player, this)) return;
    this.reached = true;
    bus.emit("goal:reached", { id: this.id });
  }

  render(ctx) {
    if (blit(ctx, "goal", this.x, this.y)) return;
    fillBox(ctx, this, this.reached ? PALETTE.greenAlt : PALETTE.orange);
  }
}
