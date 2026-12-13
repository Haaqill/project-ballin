// TLDR Respawn point activated on touch.
import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { Entity } from "./Entity.js";
import { aabbOverlap } from "./geometry.js";
import { blit, fillBox } from "./draw.js";

export class Checkpoint extends Entity {
  constructor({ id, x, y }) {
    super({
      x,
      y: y - CONFIG.objects.checkpointHeight,
      width: CONFIG.objects.checkpointWidth,
      height: CONFIG.objects.checkpointHeight,
      tag: "checkpoint",
    });
    this.id = id;
    this.active = false;
  }

  update(dt, player, bus) {
    if (this.active || !aabbOverlap(player, this)) return;
    this.active = true;
    player.checkpoint = {
      x: this.x,
      y: this.y + this.height,
      mode: player.mode,
      orbX: player.x,
      orbY: player.y,
    };
    bus.emit("checkpoint:activated", { id: this.id, mode: player.mode });
  }

  render(ctx) {
    if (blit(ctx, this.active ? "checkpoint_on" : "checkpoint_off", this.x, this.y)) return;
    fillBox(ctx, this, this.active ? PALETTE.greenAlt : PALETTE.orange);
  }
}
