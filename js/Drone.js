// TLDR Flying enemy: patrols horizontally while bobbing; ignores tiles.
import { CONFIG } from "./settings.js";
import { Enemy } from "./Enemy.js";

export class Drone extends Enemy {
  // x, y = hover center. props: range (tiles), direction, speed, phase (0..1 of bob cycle)
  constructor({ x, y, props = {} }) {
    const c = CONFIG.enemy;
    super({ x: x - c.droneWidth / 2, y: y - c.droneHeight / 2, width: c.droneWidth, height: c.droneHeight, type: "Drone", spriteBase: "drone", props });
    this.direction = props.direction === -1 ? -1 : 1;
    this.startX = this.x;
    this.baseY = this.y;
    this.range = (props.range ?? c.droneRangeTiles) * CONFIG.physics.tileSize;
    this.speed = props.speed ?? c.droneSpeed;
    this.time = ((props.phase ?? 0) * Math.PI * 2) / c.droneBobFrequency;
  }

  update(dt, level, player, bus) {
    if (this.dead) return;
    const c = CONFIG.enemy;
    this.time += dt;
    this.x += this.direction * this.speed * dt;
    const half = this.range / 2;
    if (this.x >= this.startX + half) this.direction = -1;
    else if (this.x <= this.startX - half) this.direction = 1;
    this.y = this.baseY + Math.sin(this.time * c.droneBobFrequency) * c.droneBobAmplitude;
    this.resolvePlayerContact(player, bus);
  }
}
