import { CONFIG } from "./settings.js";
import { Enemy } from "./Enemy.js";
import { Projectile } from "./Projectile.js";

export class Turret extends Enemy {
  constructor({ x, y, props = {} }) {
    super({
      x,
      y: y - CONFIG.enemy.turretHeight,
      width: CONFIG.enemy.turretWidth,
      height: CONFIG.enemy.turretHeight,
      type: "Turret",
      spriteBase: "turret",
      props,
    });
    this.fireTimer = props.initialDelay ?? CONFIG.enemy.turretInterval;
  }

  // TLDR Fire a projectile at the player's center, normalized * speed.
  fire(player, scene) {
    const r = CONFIG.enemy.projectileRadius;
    const cx = this.x + this.width / 2;
    const cy = this.y + this.height / 2;
    const dx = player.x + player.width / 2 - cx;
    const dy = player.y + player.height / 2 - cy;
    const distance = Math.hypot(dx, dy) || 1;
    scene.projectiles.push(new Projectile({
      x: cx - r,
      y: cy - r,
      vx: dx / distance * CONFIG.enemy.projectileSpeed,
      vy: dy / distance * CONFIG.enemy.projectileSpeed,
    }));
    this.fireTimer = this.props.interval ?? CONFIG.enemy.turretInterval;
  }

  update(dt, level, player, bus, scene) {
    if (this.dead) return;
    this.fireTimer -= dt;
    if (this.fireTimer <= 0) this.fire(player, scene);
    this.resolvePlayerContact(player, bus);
  }
}
