// TLDR Ceiling enemy that drops.
import { CONFIG } from "./settings.js";
import { Enemy } from "./Enemy.js";
import { moveAabb } from "./collision.js";

export class Spiker extends Enemy {
  constructor({ x, y, props = {} }) {
    super({
      x,
      y: y - CONFIG.enemy.spikerHeight,
      width: CONFIG.enemy.spikerWidth,
      height: CONFIG.enemy.spikerHeight,
      type: "Spiker",
      spriteBase: "spiker",
      props,
    });
    this.direction = props.direction === -1 ? -1 : 1;
    this.startX = this.x;
  }

  update(dt, level, player, bus) {
    if (this.dead) return;
    this.vx = this.direction * CONFIG.enemy.spikerSpeed;
    const next = moveAabb(this, this.vx * dt, CONFIG.enemy.spikerFallSpeed * dt, level);
    this.x = next.x;
    this.y = next.y;
    if (next.wallLeft || next.wallRight) this.direction *= -1;
    if (Math.abs(this.x - this.startX) > CONFIG.enemy.spikerRange) this.direction *= -1;
    this.resolvePlayerContact(player, bus);
  }
}
