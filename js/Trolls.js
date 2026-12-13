// TLDR Rage-bait traps. All deterministic and reset on respawn, so memory beats them.
import { Entity } from "./Entity.js";
import { Goal } from "./Goal.js";
import { aabbOverlap } from "./geometry.js";
import { Sprites } from "./Sprites.js";

const kill = (bus) => bus.emit("player:died", { cause: "hazard", hazard: "troll", respawned: false });
const mid = (e) => e.x + e.width / 2;
function tile(ctx, x, y, color = "#6b5a45") {
  const sprite = Sprites.get("tile_solid");
  if (sprite) ctx.drawImage(sprite, x, y);
  else { ctx.fillStyle = color; ctx.fillRect(x, y, 16, 16); }
}
function spikes(ctx, x, y, w, h) {
  ctx.fillStyle = "#ff7a30";
  ctx.beginPath();
  for (let i = 0; i < w; i += 8) { ctx.moveTo(x + i, y + h); ctx.lineTo(x + i + 4, y); ctx.lineTo(x + i + 8, y + h); }
  ctx.fill();
}

// Invisible until your head hits it from below.
export class HiddenBlock extends Entity {
  constructor({ id, x, y }) { super({ x, y, width: 16, height: 16 }); this.id = id; this.reset(); }
  reset() { this.shown = false; }
  isSolid() { return this.shown; }
  update(dt, p) {
    const head = p.y - (this.y + this.height);
    if (this.shown || p.vy >= 0 || p.x + p.width <= this.x || p.x >= this.x + 16 || head > 3 || head < -8) return;
    this.shown = true;
    p.y = this.y + this.height;
    p.vy = 30;
  }
  render(ctx) { if (this.shown) return tile(ctx, this.x, this.y, "#c98b2e");
    ctx.save(); ctx.globalAlpha = 0.35; ctx.strokeStyle = "#fff"; ctx.setLineDash([2, 3]);
    ctx.strokeRect(this.x + 0.5, this.y + 0.5, 15, 15); ctx.restore();
  }
}

// Spikes that pop out of clean floor.
export class PopSpike extends Entity {
  constructor({ id, x, y }) { super({ x, y: y - 10, width: 32, height: 10 }); this.id = id; this.reset(); }
  reset() { this.timer = -1; }
  update(dt, p, bus) {
    if (this.timer < 0 && Math.abs(mid(p) - mid(this)) < 42 && p.y + p.height > this.y - 24) this.timer = 0;
    if (this.timer < 0) return;
    this.timer += dt;
    if (this.timer > 0.12 && aabbOverlap(p, this)) kill(bus);
  }
  render(ctx) { const up = this.timer > 0.12;
    spikes(ctx, this.x, up ? this.y : this.y + 7, this.width, up ? this.height : 3);
  }
}

// Ordinary looking block that drops on your head.
export class Dropper extends Entity {
  constructor({ id, x, y }) { super({ x, y, width: 16, height: 16 }); this.id = id; this.homeY = y; this.reset(); }
  reset() { this.y = this.homeY; this.vy = 0; this.falling = false; this.shake = 0; }
  update(dt, p, bus) {
    if (!this.falling && p.x + p.width > this.x - 24 && p.x < this.x + 16 && p.y > this.y && p.y - this.y < 130) this.falling = true;
    if (!this.falling || this.y > this.homeY + 300) return;
    this.shake += dt;
    if (this.shake < 0.2) return;
    this.vy += 2200 * dt;
    this.y += this.vy * dt;
    if (aabbOverlap(p, this)) kill(bus);
  }
  render(ctx) {
    const jitter = this.falling && this.shake < 0.2 ? Math.sin(this.shake * 90) * 2 : 0;
    tile(ctx, this.x + jitter, this.y);
    ctx.fillStyle = "#ff5040"; ctx.fillRect(this.x + 7 + jitter, this.y + 12, 2, 3);
  }
}

// Floor that is not there once touched.
export class FakeFloor extends Entity {
  constructor({ id, x, y, props = {} }) { super({ x, y, width: (props.widthTiles ?? 1) * 16, height: 16 }); this.id = id; this.reset(); }
  reset() { this.gone = false; }
  isSolid() { return !this.gone; }
  update(dt, p) {
    if (p.x + p.width > this.x + 3 && p.x < this.x + this.width - 3 && Math.abs(p.y + p.height - this.y) < 2) this.gone = true;
  }
  render(ctx) { if (this.gone) return;
    ctx.strokeStyle = "#111";
    for (let dx = 0; dx < this.width; dx += 16) {
      tile(ctx, this.x + dx, this.y);
      ctx.beginPath(); ctx.moveTo(this.x + dx + 4, this.y); ctx.lineTo(this.x + dx + 9, this.y + 7); ctx.lineTo(this.x + dx + 6, this.y + 13); ctx.stroke();
    }
  }
}

// A chip, or a checkpoint, that bites.
class Bait extends Entity {
  constructor(id, x, y, w, h) { super({ x, y, width: w, height: h }); this.id = id; this.reset(); }
  reset() { this.sprung = false; }
  update(dt, p, bus) {
    if (!aabbOverlap(p, this)) return;
    this.sprung = true;
    kill(bus);
  }
}
export class FakeChip extends Bait {
  constructor({ id, x, y }) { super(id, x, y - 12, 10, 10); }
  render(ctx) {
    ctx.fillStyle = this.sprung || Date.now() % 1400 < 180 ? "#ff3030" : "#ffd23f";
    ctx.beginPath(); ctx.arc(this.x + 5, this.y + 5, 5, 0, Math.PI * 2); ctx.fill();
  }
}
export class FakeCheckpoint extends Bait {
  constructor({ id, x, y }) { super(id, x, y - 24, 14, 24); }
  render(ctx) {
    const sprite = Sprites.get("checkpoint_off");
    if (sprite && !this.sprung) ctx.drawImage(sprite, this.x, this.y);
    else spikes(ctx, this.x - 1, this.y + 8, 16, 16);
    ctx.fillStyle = "#ff3030"; ctx.fillRect(this.x + 6, this.y, 3, 3);
  }
}
export class FakeGoal extends Bait {
  constructor({ id, x, y }) { super(id, x, y - 32, 18, 32); }
  render(ctx) {
    const sprite = Sprites.get("goal");
    if (sprite && !this.sprung) ctx.drawImage(sprite, this.x, this.y + (Date.now() % 1600 < 120 ? 2 : 0));
    else spikes(ctx, this.x, this.y + 16, 16, 16);
  }
}

// The exit runs away once, over a surprise spike.
export class RunGoal extends Goal {
  constructor(data) { super(data); this.homeX = this.x; this.reset(); }
  reset() { this.x = this.homeX; this.moving = false; }
  update(dt, p, bus) {
    if (mid(this) - mid(p) < 48) this.moving = true;
    if (this.moving) this.x = Math.min(this.homeX + 96, this.x + 190 * dt);
    super.update(dt, p, bus);
  }
}

// Wall of blades that hunts you from behind.
export class Chaser extends Entity {
  constructor({ id, x, y, props = {} }) { super({ x, y, width: 24, height: 384 }); this.id = id; this.startX = x; this.speed = props.speed ?? 50; this.reset(); }
  reset(checkpoint) { this.x = checkpoint ? checkpoint.x - 180 : this.startX; this.wait = 2; }
  update(dt, p, bus) {
    this.wait -= dt;
    if (this.wait <= 0) this.x += this.speed * dt;
    if (p.x < this.x + this.width) kill(bus);
  }
  render(ctx) {
    ctx.fillStyle = "#b01030";
    ctx.fillRect(this.x - 400, this.y, 416, this.height);
    for (let y = 0; y < this.height; y += 16) spikes(ctx, this.x + 16, this.y + y, 8, 16);
  }
}
