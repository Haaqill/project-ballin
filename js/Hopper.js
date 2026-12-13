// TLDR Enemy that waits, then hops; leaps toward the player when close.
import { CONFIG } from "./settings.js";
import { Enemy } from "./Enemy.js";
import { stepGrounded, bounceAtLimits, centerOf } from "./EnemyMotion.js";

export class Hopper extends Enemy {
  // y = floor, x = left edge. props: range (tiles), direction, initialDelay (s)
  constructor({ x, y, props = {} }) {
    const c = CONFIG.enemy;
    super({ x, y: y - c.hopperHeight, width: c.hopperWidth, height: c.hopperHeight, type: "Hopper", spriteBase: "hopper", props });
    this.direction = props.direction === -1 ? -1 : 1;
    this.startX = this.x;
    this.range = (props.range ?? c.hopperRangeTiles) * CONFIG.physics.tileSize;
    this.timer = props.initialDelay ?? c.hopperInterval;
    this.ground = false;
  }

  // TLDR Chase when the player is within sight, otherwise keep the patrol direction.
  hop(player) {
    const c = CONFIG.enemy;
    const dx = centerOf(player).x - centerOf(this).x;
    if (Math.abs(dx) <= c.hopperSightTiles * CONFIG.physics.tileSize) this.direction = dx < 0 ? -1 : 1;
    this.vy = -c.hopperJumpSpeed;
    this.vx = this.direction * c.hopperJumpVx;
    this.timer = this.props.interval ?? c.hopperInterval;
  }

  update(dt, level, player, bus) {
    if (this.dead) return;
    const next = stepGrounded(this, dt, level);
    if (this.ground) {
      this.vx = 0;
      this.timer -= dt;
      if (this.timer <= 0) this.hop(player);
    }
    bounceAtLimits(this, next, this.range);
    this.resolvePlayerContact(player, bus);
  }
}
