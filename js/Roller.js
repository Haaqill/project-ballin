// TLDR Patrolling rolling enemy.
import { CONFIG } from "./settings.js";
import { Enemy } from "./Enemy.js";
import { moveAabb } from "./collision.js";

export class Roller extends Enemy {
  constructor({ x, y, props = {} }) {
    super({
      x,
      y: y - CONFIG.enemy.rollerHeight,
      width: CONFIG.enemy.rollerWidth,
      height: CONFIG.enemy.rollerHeight,
      type: "Roller",
      spriteBase: "roller",
      props,
    });
    this.direction = props.direction === -1 ? -1 : 1;
    this.startX = this.x;
    this.range = props.range ? props.range * CONFIG.physics.tileSize : CONFIG.enemy.rollerRange;
  }

  update(dt, level, player, bus) {
    if (this.dead) return;
    this.vx = this.direction * CONFIG.enemy.rollerSpeed;
    const next = moveAabb(this, this.vx * dt, CONFIG.physics.gravity * dt * CONFIG.enemy.rollerGravityFactor, level);
    this.x = next.x;
    this.y = next.y;
    this.vy = next.vy;
    if (next.wallLeft || next.wallRight) this.direction *= -1;
    if (this.x <= this.startX - this.range / 2 || this.x >= this.startX + this.range / 2) {
      this.direction *= -1;
    }
    this.resolvePlayerContact(player, bus);
  }
}
