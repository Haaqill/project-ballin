// TLDR Levels 11-20 gimmicks: Piston (timed crusher), Orbiter (spinning balls), Seeker (homing flyer), Meteor (telegraphed falling rock).
import { Entity } from "./Entity.js";
import { Enemy } from "./Enemy.js";
import { aabbOverlap } from "./geometry.js";
import { blit } from "./draw.js";

const T = 16;
const die = (bus, hazard) => bus.emit("player:died", { cause: "hazard", hazard, respawned: false });
const rect = (ctx, x, y, w, h, color, alpha = 1) => {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  ctx.restore();
};

// Hangs from a rail. Warns (shakes, red light), slams down, holds, retracts. Safe while retracted.
export class Piston extends Entity {
  // x, y = top-left of the rail block. props: widthTiles, drop (tiles), period (s), phase (0..1)
  constructor({ id, x, y, props = {} }) {
    super({ x, y, width: (props.widthTiles ?? 2) * T, height: T, tag: "hazard" });
    this.id = id;
    this.homeY = y;
    this.drop = (props.drop ?? 5) * T;
    this.period = props.period ?? 3;
    this.phase = props.phase ?? 0;
    this.warn = 0.6;
    this.reset();
  }

  reset() {
    this.clock = this.phase * this.period;
    this.extension = 0;
    this.warning = false;
  }

  update(dt, player, bus) {
    this.clock += dt;
    const t = this.clock % this.period;
    const slamAt = this.period - 1.25; // warning, slam, hold, retract all fit in the last 1.25 s
    this.warning = t >= slamAt - this.warn && t < slamAt;
    if (t < slamAt) this.extension = 0;
    else if (t < slamAt + 0.12) this.extension = (t - slamAt) / 0.12;
    else if (t < slamAt + 0.6) this.extension = 1;
    else this.extension = Math.max(0, 1 - (t - slamAt - 0.6) / 0.35);
    this.hitbox = { x: this.x, y: this.homeY, width: this.width, height: this.extension * this.drop + T };
    if (this.extension > 0.05 && aabbOverlap(player, this.hitbox)) die(bus, "troll");
  }

  render(ctx) {
    const shake = this.warning ? Math.sin(this.clock * 70) * 1.2 : 0;
    const len = this.extension * this.drop;
    rect(ctx, this.x + this.width / 2 - 2 + shake, this.homeY, 4, len + T / 2, "#59606e");
    rect(ctx, this.x + shake, this.homeY + len, this.width, T, "#8b94a6");
    rect(ctx, this.x + shake, this.homeY + len + T - 4, this.width, 4, this.extension > 0.5 ? "#ff4a3a" : "#c0392b");
    rect(ctx, this.x, this.homeY - 2, this.width, 3, this.warning ? "#ff4a3a" : "#3b4150");
  }
}

// Balls on arms around a pivot. props: radius (tiles), speed (rad/s), count, direction
export class Orbiter extends Entity {
  // x, y = pivot center (px)
  constructor({ id, x, y, props = {} }) {
    super({ x: x - 6, y: y - 6, width: 12, height: 12, tag: "hazard" });
    this.id = id;
    this.cx = x;
    this.cy = y;
    this.radius = (props.radius ?? 2.5) * T;
    this.speed = (props.speed ?? 1.5) * (props.direction === -1 ? -1 : 1);
    this.count = props.count ?? 2;
    this.phase = props.phase ?? 0;
    this.angle = this.phase * Math.PI * 2;
  }

  reset() { this.angle = this.phase * Math.PI * 2; }

  balls() {
    return Array.from({ length: this.count }, (_, i) => {
      const a = this.angle + (i * Math.PI * 2) / this.count;
      return { x: this.cx + Math.cos(a) * this.radius - 5, y: this.cy + Math.sin(a) * this.radius - 5, width: 10, height: 10 };
    });
  }

  update(dt, player, bus) {
    this.angle += this.speed * dt;
    if (this.balls().some((b) => aabbOverlap(player, b))) die(bus, "saw");
  }

  render(ctx) {
    ctx.save();
    ctx.strokeStyle = "#59606e";
    ctx.lineWidth = 2;
    for (const b of this.balls()) {
      ctx.beginPath();
      ctx.moveTo(this.cx, this.cy);
      ctx.lineTo(b.x + 5, b.y + 5);
      ctx.stroke();
      ctx.fillStyle = "#ff7a30";
      ctx.beginPath();
      ctx.arc(b.x + 5, b.y + 5, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#8b94a6";
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Idles at home. Drifts toward the player when close, slowly, and gives up when far. Orb hit or slam kills it.
export class Seeker extends Enemy {
  // x, y = home center. props: sight (tiles), speed (px/s)
  constructor({ x, y, props = {} }) {
    super({ x: x - 7, y: y - 5, width: 14, height: 10, type: "Seeker", spriteBase: "drone", props });
    this.homeX = this.x;
    this.homeY = this.y;
    this.sight = (props.sight ?? 7) * T;
    this.speed = props.speed ?? 34;
    this.clock = 0;
  }

  reset() {
    this.x = this.homeX;
    this.y = this.homeY;
    this.dead = false;
  }

  update(dt, level, player, bus) {
    if (this.dead) return;
    this.clock += dt;
    const px = player.x + player.width / 2;
    const py = player.y + player.height / 2;
    const dx = px - (this.x + this.width / 2);
    const dy = py - (this.y + this.height / 2);
    const dist = Math.hypot(dx, dy);
    let tx = this.homeX;
    let ty = this.homeY + Math.sin(this.clock * 3) * 3;
    if (dist < this.sight) { tx = px - this.width / 2; ty = py - this.height / 2; }
    const ex = tx - this.x;
    const ey = ty - this.y;
    const len = Math.hypot(ex, ey) || 1;
    const step = Math.min(len, this.speed * dt);
    this.x += (ex / len) * step;
    this.y += (ey / len) * step;
    this.resolvePlayerContact(player, bus);
  }

  render(ctx) {
    super.render(ctx);
    if (this.dead) return;
    ctx.save();
    ctx.fillStyle = "#ff3a3a";
    ctx.fillRect(Math.round(this.x + 5), Math.round(this.y + 3), 4, 2);
    ctx.restore();
  }
}

// Red line flashes on the floor, then a rock falls down that column. Fixed rhythm, learnable.
export class Meteor extends Entity {
  // x = column left, y = spawn height (px). props: fall (px to travel), period (s), phase (0..1), warn (s)
  constructor({ id, x, y, props = {} }) {
    super({ x, y, width: 12, height: 12, tag: "hazard" });
    this.id = id;
    this.homeY = y;
    this.fall = props.fall ?? 7 * T;
    this.period = props.period ?? 3.2;
    this.phase = props.phase ?? 0;
    this.warn = props.warn ?? 0.9;
    this.reset();
  }

  reset() {
    this.clock = this.phase * this.period;
    this.y = this.homeY;
    this.falling = false;
    this.warning = false;
  }

  update(dt, player, bus) {
    this.clock += dt;
    const t = this.clock % this.period;
    const start = this.period - 0.7;
    this.warning = t >= start - this.warn && t < start;
    const f = (t - start) / 0.45;
    this.falling = f >= 0 && f <= 1;
    this.y = this.homeY + (this.falling ? f * f * this.fall : 0);
    if (this.falling && aabbOverlap(player, this)) die(bus, "lava");
  }

  render(ctx) {
    if (this.warning) {
      const blink = Math.floor(this.clock * 10) % 2 === 0;
      rect(ctx, this.x + 4, this.homeY, 4, this.fall + 12, "#ff4a3a", blink ? 0.55 : 0.2);
    }
    if (!this.falling) return;
    ctx.save();
    ctx.fillStyle = "#ff7a30";
    ctx.beginPath();
    ctx.arc(this.x + 6, this.y + 6, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd23f";
    ctx.beginPath();
    ctx.arc(this.x + 6, this.y + 6, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
