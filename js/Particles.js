// TLDR Burst and trail particle pool.
import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";

export class Particles {
  constructor(rng) {
    this.rng = rng;
    this.items = [];
  }

  emitBurst(
    x,
    y,
    count = CONFIG.particles.burstDefaultCount,
    color = PALETTE.orange,
    speed = CONFIG.particles.burstSpeed,
    life = CONFIG.particles.burstLife,
    size = CONFIG.particles.burstSize,
  ) {
    for (let i = 0; i < count; i += 1) {
      if (this.items.length >= CONFIG.particles.maxCount) {
        this.items.shift();
      }
      const angle = (this.rng ? this.rng.next() : Math.random()) * Math.PI * 2;
      const mag = (CONFIG.particles.burstSpeedMin + (1 - CONFIG.particles.burstSpeedMin) * (this.rng ? this.rng.next() : Math.random())) * speed;
      this.items.push({
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag - CONFIG.particles.burstLift,
        life,
        maxLife: life,
        color,
        size,
      });
    }
  }

  emitTrail(x, y, color = PALETTE.orange) {
    if (this.items.length >= CONFIG.particles.maxCount) {
      this.items.shift();
    }
    this.items.push({
      x,
      y,
      vx: 0,
      vy: 0,
      life: CONFIG.particles.trailLife,
      maxLife: CONFIG.particles.trailLife,
      color,
      size: CONFIG.particles.trailSize,
    });
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const p = this.items[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.items.splice(i, 1);
        continue;
      }
      p.vy += CONFIG.physics.gravity * CONFIG.particles.gravityFactor * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  clear() {
    this.items.length = 0;
  }

  render(ctx) {
    for (const p of this.items) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
      ctx.restore();
    }
  }
}
