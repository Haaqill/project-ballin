import { CONFIG } from "../../config.js";
import { Enemy } from "./Enemy.js";
import { Projectile } from "./Projectile.js";
import { Sprites } from "../../render/Sprites.js";

export class Turret extends Enemy {
  constructor({ x, y, props = {} }) {
    super({
      x,
      y: y - CONFIG.enemy.turretHeight,
      width: CONFIG.enemy.turretWidth,
      height: CONFIG.enemy.turretHeight,
      type: "Turret",
      props,
    });
    this.fireTimer = props.initialDelay ?? CONFIG.enemy.turretInterval;
  }

  update(dt, level, player, bus, scene) {
    if (this.dead) return;
    this.fireTimer -= dt;
    if (this.fireTimer <= 0) {
      const cx = this.x + this.width / 2;
      const cy = this.y + this.height / 2;
      const playerCx = player.x + player.width / 2;
      const playerCy = player.y + player.height / 2;
      const dx = playerCx - cx;
      const dy = playerCy - cy;
      const distance = Math.hypot(dx, dy) || 1;
      scene.projectiles.push(new Projectile({
        x: cx - CONFIG.enemy.projectileRadius,
        y: cy - CONFIG.enemy.projectileRadius,
        vx: dx / distance * CONFIG.enemy.projectileSpeed,
        vy: dy / distance * CONFIG.enemy.projectileSpeed,
      }));
      this.fireTimer = this.props.interval ?? CONFIG.enemy.turretInterval;
    }

    if (this.overlapsPlayer(player) && player.mode === "orb" &&
      Math.hypot(player.vx, player.vy) >= CONFIG.orb.attackSpeedThreshold) {
      this.defeat(bus, player);
    } else if (this.overlapsPlayer(player) && player.mode === "biped") {
      bus.emit("player:died", { cause: "enemy", respawned: false, enemy: this });
    }
  }

  render(ctx) {
    const sprite = Sprites.get(this.dead ? "turret_dead" : "turret_active");
    if (sprite) {
      ctx.drawImage(sprite, Math.round(this.x), Math.round(this.y));
      return;
    }
    super.render(ctx);
    ctx.fillStyle = this.dead ? "#9bab96" : "#ffb36b";
    ctx.fillRect(this.x + 4, this.y + 4, 6, 6);
  }
}
