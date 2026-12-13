import { CONFIG } from "./settings.js";

// TLDR Distance-based footsteps for the Biped, rolling for the Orb; sound picked from the surface underfoot.
export class Footsteps {
  constructor(audio) {
    this.audio = audio;
    this.travel = 0;
    this.foot = 0;
  }

  reset() {
    this.travel = 0;
    this.foot = 0;
  }

  // TLDR Surface name: entity under the feet wins, else the level theme, else the default.
  surfaceUnder(player, level) {
    const cfg = CONFIG.audio.steps;
    const orb = player.mode === "orb";
    const width = orb ? player.radius * 2 : player.width;
    const feetY = player.y + (orb ? player.radius * 2 : player.height);
    for (const entity of level.dynamicEntities) {
      const surface = cfg.entitySurface[entity.type];
      if (!surface) continue;
      const overlapsX = entity.x < player.x + width && entity.x + entity.width > player.x;
      if (overlapsX && Math.abs(entity.y - feetY) <= cfg.feetTolerance) return surface;
    }
    return cfg.themeSurface[level.meta?.theme] ?? cfg.defaultSurface;
  }

  update(player, level) {
    const cfg = CONFIG.audio.steps;
    const orb = player.mode === "orb";
    const speed = orb ? Math.hypot(player.vx, player.vy) : Math.abs(player.vx);
    const rolling = orb ? player.ground && !player.resting && !player.isAiming : player.ground && player.state === "run";
    if (!rolling || speed < cfg.minSpeed) return;
    const dx = player.x - player.prevX;
    const dy = player.y - player.prevY;
    this.travel += orb ? Math.hypot(dx, dy) : Math.abs(dx);
    const stride = orb ? cfg.stride.orb : cfg.stride.biped;
    if (this.travel < stride) return;
    this.travel %= stride;
    if (orb) {
      this.audio.play(cfg.orbRollSound);
      return;
    }
    this.foot = (this.foot + 1) % cfg.footRate.length;
    this.audio.play(cfg.sounds[this.surfaceUnder(player, level)], { rate: cfg.footRate[this.foot] });
  }
}
