// TLDR Cat-Mario style moving stage: floors that shift, vanish or flip when you jump or step on them.
// All are deterministic and reset on respawn, so memory beats them.
import { Entity } from "./Entity.js";
import { aabbOverlap } from "./geometry.js";
import { moveAabb } from "./collision.js";
import { Sprites } from "./Sprites.js";
import { Conveyor } from "./CaveGimmicks.js";

const T = 16;
const sameLevel = (p, e) => p.y + p.height > e.y - 6 * T && p.y + p.height < e.y + T;
const standingOn = (p, e) =>
  p.x + p.width > e.x + 1 && p.x < e.x + e.width - 1 && Math.abs(p.y + p.height - e.y) <= 2 && p.vy >= 0;
const jumpingNear = (p, e, range) =>
  !p.ground && p.vy < -80 && sameLevel(p, e) && p.x + p.width > e.x - range * T && p.x < e.x + e.width + range * T;

function drawTiles(ctx, e, dx = 0) {
  const sprite = Sprites.get("tile_solid");
  for (let i = 0; i < e.width; i += T) {
    if (sprite) ctx.drawImage(sprite, Math.round(e.x + i + dx), Math.round(e.y));
    else { ctx.fillStyle = "#4a5260"; ctx.fillRect(Math.round(e.x + i + dx), Math.round(e.y), T, T); }
  }
}

// Solid slab that slides when you jump near it (mode "jump") or stand on it (mode "step").
// props: widthTiles, mode, shift (tiles, signed), speed (px/s), range (tiles), delay (s),
//        then (tiles, second slide), thenDelay (s), rush (speeds up after 40%), carry (default true)
export class SlidePlatform extends Entity {
  constructor({ id, x, y, props = {} }) {
    super({ x, y, width: (props.widthTiles ?? 3) * T, height: T, tag: "platform" });
    this.id = id;
    this.homeX = x;
    this.mode = props.mode === "step" ? "step" : "jump";
    this.shift = (props.shift ?? 2) * T;
    this.then = props.then ? props.then * T : 0;
    this.thenDelay = props.thenDelay ?? 0.8;
    this.speed = props.speed ?? 300;
    this.range = props.range ?? 3.5;
    this.delay = props.delay ?? 0.25;
    this.rush = Boolean(props.rush);
    this.carry = props.carry !== false;
    this.reset();
  }

  reset() {
    this.x = this.homeX;
    this.state = "idle";
    this.timer = 0;
    this.goal = this.homeX;
    this.leg = 0;
    this.clock = 0;
  }

  isSolid() { return true; }

  begin(dx) {
    this.start = this.x;
    this.goal = this.x + dx;
    this.state = "moving";
  }

  update(dt, player, bus, level) {
    this.clock += dt;
    const stand = standingOn(player, this);
    if (this.state === "idle") {
      const go = this.mode === "jump" ? jumpingNear(player, this, this.range) : stand;
      if (!go) return;
      this.state = "armed";
      this.timer = this.mode === "jump" ? 0 : this.delay;
    }
    if (this.state === "armed") {
      this.timer -= dt;
      if (this.timer <= 0) this.begin(this.shift);
      return;
    }
    if (this.state === "pause") {
      this.timer -= dt;
      if (this.timer <= 0) this.begin(this.then);
      return;
    }
    if (this.state !== "moving") return;
    const remaining = this.goal - this.x;
    const total = Math.abs(this.goal - this.start) || 1;
    const progress = Math.abs(this.x - this.start) / total;
    const speed = this.speed * (this.rush && progress > 0.4 ? 2.2 : 1);
    const dx = Math.sign(remaining) * Math.min(Math.abs(remaining), speed * dt);
    const body = { x: this.x + dx, y: this.y, width: this.width, height: this.height };
    if (!stand && aabbOverlap(player, body)) return; // never slide into the player
    if (stand && this.carry) player.x = moveAabb(player, dx, 0, level).x;
    this.x += dx;
    if (Math.abs(this.goal - this.x) > 0.01) return;
    this.x = this.goal;
    if (this.leg === 0 && this.then) {
      this.leg = 1;
      this.state = "pause";
      this.timer = this.thenDelay;
    } else this.state = "done";
  }

  render(ctx) {
    const tell = this.state === "armed" && this.mode === "step" ? Math.sin(this.clock * 80) * 1 : 0;
    drawTiles(ctx, this, tell);
    ctx.save();
    ctx.fillStyle = "#ffb13b";
    for (let i = 0; i < this.width; i += T) ctx.fillRect(Math.round(this.x + i + 2 + tell), Math.round(this.y + T - 3), 2, 2);
    ctx.restore();
  }
}

// Floor that is gone the moment you jump near it (or off it).
export class JumpVanish extends Entity {
  constructor({ id, x, y, props = {} }) {
    super({ x, y, width: (props.widthTiles ?? 2) * T, height: T, tag: "platform" });
    this.id = id;
    this.range = props.range ?? 2.5;
    this.reset();
  }

  reset() { this.gone = false; this.ghost = 0; }
  isSolid() { return !this.gone; }

  update(dt, player) {
    this.ghost = Math.max(0, this.ghost - dt);
    if (this.gone) return;
    if (jumpingNear(player, this, this.range) && !aabbOverlap(player, this)) {
      this.gone = true;
      this.ghost = 0.35;
    }
  }

  render(ctx) {
    if (this.gone) {
      if (this.ghost > 0) { ctx.save(); ctx.globalAlpha = this.ghost; drawTiles(ctx, this); ctx.restore(); }
      return;
    }
    drawTiles(ctx, this);
    ctx.save();
    ctx.fillStyle = "#ffb13b";
    for (let i = 0; i < this.width; i += T) ctx.fillRect(Math.round(this.x + i + 2), Math.round(this.y + T - 3), 2, 2);
    ctx.restore();
  }
}

// Conveyor that reverses whenever you jump off it.
export class FlipBelt extends Conveyor {
  constructor(data) {
    super(data);
    this.homeSpeed = this.speed;
    this.cool = 0;
    this.riding = false;
  }

  reset() { this.speed = this.homeSpeed; this.cool = 0; this.riding = false; }

  update(dt, player, level) {
    this.cool = Math.max(0, this.cool - dt);
    const over = player.x + player.width > this.x && player.x < this.x + this.width;
    if (this.riding && over && !player.ground && player.vy < -80 && this.cool <= 0) {
      this.speed = -this.speed;
      this.cool = 0.4;
    }
    this.riding = over && player.ground;
    super.update(dt, player, level);
  }
}
