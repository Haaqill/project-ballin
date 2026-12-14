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
    this.reset();
  }

  reset() {
    this.fireTimer = this.props.initialDelay ?? CONFIG.enemy.turretInterval;
  }

  // TLDR True only when the player is on screen with this turret and no block is in between.
  canSee(level, player) {
    const x = this.x + this.width / 2;
    const y = this.y + this.height / 2;
    const dx = player.x + player.width / 2 - x;
    const dy = player.y + player.height / 2 - y;
    if (Math.abs(dx) > CONFIG.enemy.turretRangeX || Math.abs(dy) > CONFIG.enemy.turretRangeY) return false;
    const size = CONFIG.physics.tileSize;
    const steps = Math.ceil(Math.hypot(dx, dy) / 4);
    for (let i = 1; i < steps; i += 1) {
      const tx = Math.floor((x + dx * i / steps) / size);
      const ty = Math.floor((y + dy * i / steps) / size);
      if (level.getTile(tx, ty) === "solid") return false;
    }
    return true;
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
    // Out of sight keeps a short wind-up, so it never fires the instant it appears.
    if (this.canSee(level, player)) {
      this.fireTimer -= dt;
      if (this.fireTimer <= 0) this.fire(player, scene);
    } else {
      this.fireTimer = Math.max(this.fireTimer, CONFIG.enemy.turretWindup);
    }
    this.resolvePlayerContact(player, bus);
  }
}
