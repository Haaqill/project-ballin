import { CONFIG } from "../../config.js";
import { Entity } from "../Entity.js";
import { moveAabb } from "../../physics/collision.js";
import { Sprites } from "../../render/Sprites.js";

export class Crate extends Entity {
  constructor({ id, x, y, props = {} }) {
    super({
      x,
      y: y - CONFIG.objects.crateSize,
      width: CONFIG.objects.crateSize,
      height: CONFIG.objects.crateSize,
      tag: "crate",
    });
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
    const next = moveAabb(this, direction * 24, 0, level);
    this.x = next.x;
  }

  render(ctx) {
    const sprite = Sprites.get("crate");
    if (sprite) {
      ctx.drawImage(sprite, Math.round(this.x), Math.round(this.y));
      return;
    }
    ctx.fillStyle = "#a6784b";
    ctx.fillRect(this.x, this.y, this.width, this.height);
    ctx.strokeStyle = "#d8b58b";
    ctx.strokeRect(this.x + 2, this.y + 2, this.width - 4, this.height - 4);
  }
}
