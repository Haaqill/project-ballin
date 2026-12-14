import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { Entity } from "./Entity.js";
import { aabbOverlap, circleHitsRect, orbCenter } from "./geometry.js";
import { blit } from "./draw.js";

export class Enemy extends Entity {
  // TLDR spriteBase is the sprite prefix.
  // names = <base>_active / <base>_dead
  constructor({ x, y, width, height, type = "Enemy", props = {}, spriteBase = null }) {
    super({ x, y, width, height, tag: "enemy" });
    this.type = type;
    this.props = props;
    this.spriteBase = spriteBase;
    this.dead = false;
  }

  overlapsPlayer(player) {
    if (this.dead) return false;
    if (player.mode === "orb") {
      const c = orbCenter(player);
      return circleHitsRect(c.x, c.y, player.radius, this);
    }
    return aabbOverlap(player, this);
  }

  // TLDR Fast orb defeats enemy; touching as biped kills the player.
  resolvePlayerContact(player, bus) {
    if (!this.overlapsPlayer(player)) return;
    if (player.slamming) {
      this.defeat(bus, player);
    } else if (player.mode === "orb" && Math.hypot(player.vx, player.vy) >= CONFIG.orb.attackSpeedThreshold) {
      this.defeat(bus, player);
    } else {
      // First touch is final, biped or a slow orb.
      bus.emit("player:died", { cause: "enemy", respawned: false, enemy: this });
    }
  }

  defeat(bus, player) {
    if (this.dead) return;
    this.dead = true;
    if (player?.mode === "orb") {
      player.combo = (player.combo ?? 0) + 1;
    }
    bus.emit("enemy:defeated", { type: this.type, enemy: this });
  }

  update() {}

  render(ctx) {
    if (this.spriteBase && blit(ctx, `${this.spriteBase}_${this.dead ? "dead" : "active"}`, this.x, this.y)) return;
    ctx.fillStyle = this.dead ? PALETTE.deadFallback : PALETTE.enemyFallback;
    ctx.fillRect(this.x, this.y, this.width, this.height);
  }
}
