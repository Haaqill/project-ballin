import { CONFIG } from "./settings.js";

export class Particles {
  constructor(rng) {
    this.rng = rng;
    this.items = [];
  }

  emitBurst(x, y, count = 8, color = "#ff9d42", speed = 90, life = 0.35, size = 2) {
    for (let i = 0; i < count; i += 1) {
      if (this.items.length >= CONFIG.particles.maxCount) {
        this.items.shift();
      }
      const angle = (this.rng ? this.rng.next() : Math.random()) * Math.PI * 2;
      const mag = (0.3 + 0.7 * (this.rng ? this.rng.next() : Math.random())) * speed;
      this.items.push({
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag - 20,
        life,
        maxLife: life,
        color,
        size,
      });
    }
  }

  emitTrail(x, y, color = "#ff9d42") {
    if (this.items.length >= CONFIG.particles.maxCount) {
      this.items.shift();
    }
    this.items.push({
      x,
      y,
      vx: 0,
      vy: 0,
      life: 0.18,
      maxLife: 0.18,
      color,
      size: 2,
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
      p.vy += CONFIG.physics.gravity * 0.35 * dt;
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
