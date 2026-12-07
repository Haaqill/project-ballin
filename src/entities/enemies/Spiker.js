import { CONFIG } from "../../config.js";
import { Enemy } from "./Enemy.js";
import { moveAabb } from "../../physics/collision.js";
import { Sprites } from "../../render/Sprites.js";

export class Spiker extends Enemy {
  constructor({ x, y, props = {} }) {
    super({
      x,
      y: y - CONFIG.enemy.spikerHeight,
      width: CONFIG.enemy.spikerWidth,
      height: CONFIG.enemy.spikerHeight,
      type: "Spiker",
      props,
    });
    this.direction = props.direction === -1 ? -1 : 1;
    this.startX = this.x;
  }

  update(dt, level, player, bus) {
    if (this.dead) return;
    this.vx = this.direction * CONFIG.enemy.spikerSpeed;
    const next = moveAabb(this, this.vx * dt, 4 * dt, level);
    this.x = next.x;
    this.y = next.y;
    if (next.wallLeft || next.wallRight) this.direction *= -1;
    if (Math.abs(this.x - this.startX) > CONFIG.enemy.spikerRange) this.direction *= -1;

    if (this.overlapsPlayer(player)) {
      if (player.mode === "orb" && Math.hypot(player.vx, player.vy) >= CONFIG.orb.attackSpeedThreshold) {
        this.defeat(bus, player);
      } else if (player.mode === "biped") {
        bus.emit("player:died", { cause: "enemy", respawned: false, enemy: this });
      }
    }
  }

  render(ctx) {
    const sprite = Sprites.get(this.dead ? "spiker_dead" : "spiker_active");
    if (sprite) {
      ctx.drawImage(sprite, Math.round(this.x), Math.round(this.y));
      return;
    }
    super.render(ctx);
    ctx.fillStyle = this.dead ? "#9bab96" : "#ff9d42";
    for (let i = 0; i < 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(this.x + i * 8, this.y);
      ctx.lineTo(this.x + i * 8 + 4, this.y - 6);
      ctx.lineTo(this.x + i * 8 + 8, this.y);
      ctx.fill();
    }
  }
}
