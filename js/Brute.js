// TLDR Armored slow enemy: needs several fast Orb hits; each hit knocks the Orb back.
import { CONFIG } from "./settings.js";
import { Enemy } from "./Enemy.js";
import { blit } from "./draw.js";
import { orbCenter } from "./geometry.js";
import { stepGrounded, bounceAtLimits, centerOf } from "./EnemyMotion.js";

export class Brute extends Enemy {
  // y = floor, x = left edge. props: hp, range (tiles), direction
  constructor({ x, y, props = {} }) {
    const c = CONFIG.enemy;
    super({ x, y: y - c.bruteHeight, width: c.bruteWidth, height: c.bruteHeight, type: "Brute", spriteBase: "brute", props });
    this.direction = props.direction === -1 ? -1 : 1;
    this.startX = this.x;
    this.range = (props.range ?? c.bruteRangeTiles) * CONFIG.physics.tileSize;
    this.maxHp = props.hp ?? c.bruteHp;
    this.hp = this.maxHp;
    this.hitTimer = 0;
    this.ground = false;
  }

  // TLDR Lose 1 hp and push the Orb away at bruteRecoil of its speed; at 0 hp the Brute falls.
  takeHit(bus, player) {
    this.hp -= 1;
    this.hitTimer = CONFIG.enemy.bruteHitCooldown;
    if (this.hp <= 0) {
      this.defeat(bus, player);
      return;
    }
    const from = centerOf(this);
    const to = orbCenter(player);
    const dist = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const speed = Math.hypot(player.vx, player.vy) * CONFIG.enemy.bruteRecoil;
    player.vx = ((to.x - from.x) / dist) * speed;
    player.vy = ((to.y - from.y) / dist) * speed;
    player.resting = false;
    bus.emit("enemy:hit", { type: this.type, enemy: this, hp: this.hp });
  }

  resolvePlayerContact(player, bus) {
    if (!this.overlapsPlayer(player)) return;
    const fast = Math.hypot(player.vx, player.vy) >= CONFIG.orb.attackSpeedThreshold;
    if (player.mode === "biped" || (!fast && !player.slamming)) {
      bus.emit("player:died", { cause: "enemy", respawned: false, enemy: this });
    } else if (this.hitTimer <= 0 && fast) {
      this.takeHit(bus, player);
    }
  }

  update(dt, level, player, bus) {
    if (this.dead) return;
    this.hitTimer = Math.max(0, this.hitTimer - dt);
    this.vx = this.direction * CONFIG.enemy.bruteSpeed;
    bounceAtLimits(this, stepGrounded(this, dt, level), this.range);
    this.resolvePlayerContact(player, bus);
  }

  render(ctx) {
    if (this.hitTimer > 0 && Math.floor(this.hitTimer * CONFIG.enemy.bruteBlinkRate) % 2 === 0) return;
    const name = this.dead ? "brute_dead" : this.hp < this.maxHp ? "brute_hurt" : "brute_active";
    if (!blit(ctx, name, this.x, this.y)) super.render(ctx);
  }
}
