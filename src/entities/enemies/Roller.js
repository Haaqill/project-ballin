import { CONFIG } from "../../config.js";
import { Enemy } from "./Enemy.js";
import { moveAabb } from "../../physics/collision.js";
import { Sprites } from "../../render/Sprites.js";

export class Roller extends Enemy {
  constructor({ x, y, props = {} }) {
    super({
      x,
      y: y - CONFIG.enemy.rollerHeight,
      width: CONFIG.enemy.rollerWidth,
      height: CONFIG.enemy.rollerHeight,
      type: "Roller",
      props,
    });
    this.direction = props.direction === -1 ? -1 : 1;
    this.startX = this.x;
    this.range = props.range ? props.range * CONFIG.physics.tileSize : CONFIG.enemy.rollerRange;
  }

  update(dt, level, player, bus) {
    if (this.dead) return;
    this.vx = this.direction * CONFIG.enemy.rollerSpeed;
    const next = moveAabb(this, this.vx * dt, CONFIG.physics.gravity * dt * 0.1, level);
    this.x = next.x;
    this.y = next.y;
    this.vy = next.vy;
    if (next.wallLeft || next.wallRight) this.direction *= -1;
    if (this.x <= this.startX - this.range / 2 || this.x >= this.startX + this.range / 2) {
      this.direction *= -1;
    }

    if (this.overlapsPlayer(player)) {
      if (player.mode === "orb" && Math.hypot(player.vx, player.vy) >= CONFIG.orb.attackSpeedThreshold) {
        this.defeat(bus, player);
      } else if (player.mode === "biped") {
        bus.emit("player:died", { cause: "enemy", respawned: false, enemy: this });
      }
    }
  }

  render(ctx) {
    const sprite = Sprites.get(this.dead ? "roller_dead" : "roller_active");
    if (sprite) {
      ctx.drawImage(sprite, Math.round(this.x), Math.round(this.y));
      return;
    }
    super.render(ctx);
    ctx.fillStyle = this.dead ? "#9bab96" : "#ffb36b";
    ctx.beginPath();
    ctx.arc(this.x + this.width / 2, this.y + this.height / 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}
