// TLDR Level exit trigger.
import { CONFIG } from "./settings.js";
import { TEXT } from "./strings.js";
import { PALETTE } from "./palette.js";
import { Entity } from "./Entity.js";
import { aabbOverlap } from "./geometry.js";
import { blit, fillBox } from "./draw.js";

export class Goal extends Entity {
  constructor({ id, x, y, props = {} }) {
    super({
      x,
      y: y - CONFIG.objects.goalHeight,
      width: CONFIG.objects.goalWidth,
      height: CONFIG.objects.goalHeight,
      tag: "goal",
    });
    this.id = id;
    this.reached = false;
    this.requires = props.requires ?? [];
    this.pulled = 0;
  }

  update(dt, player, bus, level) {
    this.pulled = this.requires.filter((id) => level?.findById(id)?.active).length;
    if (this.pulled < this.requires.length) return;
    if (this.reached || !aabbOverlap(player, this)) return;
    this.reached = true;
    bus.emit("goal:reached", { id: this.id });
  }

  render(ctx) {
    if (this.pulled < this.requires.length) {
      ctx.fillStyle = PALETTE.orange;
      ctx.fillText(TEXT.play.exitLock(this.pulled, this.requires.length), this.x - 8, this.y - 4);
    }
    if (blit(ctx, "goal", this.x, this.y)) return;
    fillBox(ctx, this, this.reached ? PALETTE.greenAlt : PALETTE.orange);
  }
}
