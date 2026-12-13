import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { Entity } from "./Entity.js";
import { moveAabb } from "./collision.js";
import { blit, fillBox } from "./draw.js";

export class Crate extends Entity {
  constructor({ id, x, y }) {
    const size = CONFIG.objects.crateSize;
    super({ x, y: y - size, width: size, height: size, tag: "crate" });
    this.id = id;
    this.type = "Crate";
  }

  update(dt, level) {
    this.vy = CONFIG.physics.gravity;
    const next = moveAabb(this, 0, this.vy * dt, level);
    this.x = next.x;
    this.y = next.y;
    this.vy = next.vy;
  }

  push(direction, level) {
    this.x = moveAabb(this, direction * CONFIG.objects.cratePushDistance, 0, level).x;
  }

  render(ctx) {
    if (blit(ctx, "crate", this.x, this.y)) return;
    fillBox(ctx, this, PALETTE.woodFallback);
  }
}
