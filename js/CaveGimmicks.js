// TLDR Cave gimmicks: fake wall, conveyor, blink block, sling crystal, rising lava.
import { CONFIG } from "./settings.js";
import { Entity } from "./Entity.js";
import { aabbOverlap } from "./geometry.js";
import { moveAabb } from "./collision.js";
import { Sprites } from "./Sprites.js";

const T = 16;
const box = (x, y, p) => ({ x, y, width: (p.widthTiles ?? 1) * T, height: (p.heightTiles ?? 1) * T });
const paint = (ctx, e, color, alpha = 1) => {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(e.x, e.y, e.width, e.height);
  ctx.restore();
};

// Looks like rock, is not. Fades once entered.
export class FakeWall extends Entity {
  constructor({ id, x, y, props = {} }) { super(box(x, y, props)); this.id = id; this.found = false; }
  update(dt, player) { if (aabbOverlap(player, this)) this.found = true; }
  render(ctx) {
    const sprite = Sprites.get("tile_solid");
    ctx.save();
    ctx.globalAlpha = this.found ? 0.25 : 0.96;
    for (let dy = 0; dy < this.height; dy += T) {
      for (let dx = 0; dx < this.width; dx += T) {
        if (sprite) ctx.drawImage(sprite, this.x + dx, this.y + dy);
        else { ctx.fillStyle = "#4a5260"; ctx.fillRect(this.x + dx, this.y + dy, T, T); }
      }
    }
    ctx.restore();
  }
}

export class Conveyor extends Entity {
  constructor({ id, x, y, props = {} }) { super(box(x, y, props)); this.id = id; this.speed = props.speed ?? -55; this.clock = 0; }
  update(dt, player, level) {
    this.clock += dt;
    const onTop = Math.abs(player.y + player.height - this.y) <= 2;
    if (!onTop || player.x + player.width <= this.x || player.x >= this.x + this.width) return;
    player.x = moveAabb(player, this.speed * dt, 0, level).x;
  }
  render(ctx) {
    const shift = (((this.clock * this.speed) % 8) + 8) % 8;
    for (let dx = shift; dx < this.width - 3; dx += 8) paint(ctx, { x: this.x + dx, y: this.y, width: 4, height: 3 }, "#ffd23f");
  }
}

// Solid on and off. Never appears inside the player.
export class BlinkBlock extends Entity {
  constructor({ id, x, y, props = {} }) { super(box(x, y, props)); this.id = id; this.phase = props.phase ?? 0; this.reset(); }
  reset() { this.clock = this.phase; this.solid = this.clock % 3 < 1.8; }
  isSolid() { return this.solid; }
  update(dt, player) {
    this.clock += dt;
    const want = this.clock % 3 < 1.8;
    if (!want || !aabbOverlap(player, this)) this.solid = want;
  }
  render(ctx) { paint(ctx, this, "#35d0ff", this.solid ? 0.9 : 0.15); }
}

export class Crystal extends Entity {
  constructor({ id, x, y }) { super({ x, y, width: 10, height: 10 }); this.id = id; this.wait = 0; }
  update(dt, player) {
    this.wait = Math.max(0, this.wait - dt);
    if (this.wait > 0 || !aabbOverlap(player, this)) return;
    player.refillNow();
    player.dashReady = true;
    this.wait = 3;
  }
  render(ctx) { paint(ctx, this, "#7dffb0", this.wait > 0 ? 0.2 : 1); }
}

export class Lava extends Entity {
  constructor({ id, x, y, props = {} }) {
    super({ x, y, width: (props.widthTiles ?? 1) * T, height: 2000 });
    this.id = id; this.startY = y; this.speed = props.speed ?? 8; this.delay = props.delay ?? 5;
    this.reset();
  }
  reset(checkpoint) {
    this.y = checkpoint ? Math.min(this.startY, checkpoint.y + 80) : this.startY;
    this.wait = this.delay;
  }
  update(dt, player, bus) {
    this.wait -= dt;
    if (this.wait <= 0) this.y -= this.speed * dt;
    if (player.y + player.height > this.y + 3) bus.emit("player:died", { cause: "hazard", hazard: "lava", respawned: false });
  }
  render(ctx) { paint(ctx, this, "#ff5a1f", 0.75); }
}
