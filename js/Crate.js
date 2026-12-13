// TLDR Pushable solid block.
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
    this.cooldown = 0;
  }

  update(dt, level) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.vy = CONFIG.objects.crateFallSpeed;
    const view = { getTile: (tx, ty) => level.getTile(tx, ty, this) };
    const next = moveAabb(this, 0, this.vy * dt, view);
    this.y = next.ground ? Math.round(next.y) : next.y;
    this.vy = next.vy;
  }

  // TLDR True when a grounded biped touches the side opposite to direction.
  isPushableBy(player, direction) {
    const gap = direction > 0 ? this.x - (player.x + player.width) : player.x - (this.x + this.width);
    const sameRow = player.y < this.y + this.height && player.y + player.height > this.y;
    return player.mode === "biped" && player.ground && sameRow && Math.abs(gap) <= CONFIG.objects.cratePushReach;
  }

  // TLDR Move one whole tile if free, so the crate stays on the collision grid.
  push(direction, level) {
    if (this.cooldown > 0) return false;
    const size = CONFIG.physics.tileSize;
    const x = this.x + direction * size;
    const tx = Math.floor((direction > 0 ? x + this.width - 1 : x) / size);
    const top = Math.floor(this.y / size);
    const bottom = Math.floor((this.y + this.height - 1) / size);
    for (let ty = top; ty <= bottom; ty += 1) {
      if (level.getTile(tx, ty, this) === "solid") return false;
    }
    this.x = x;
    this.cooldown = CONFIG.objects.cratePushInterval;
    return true;
  }

  render(ctx) {
    if (blit(ctx, "crate", this.x, this.y)) return;
    fillBox(ctx, this, PALETTE.woodFallback);
  }
}
