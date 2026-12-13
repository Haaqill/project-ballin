// TLDR Sloped ground, drawn with the game's own wall tile.
import { CONFIG } from "./settings.js";
import { Entity } from "./Entity.js";
import { PALETTE } from "./palette.js";
import { Sprites } from "./Sprites.js";

export class Terrain extends Entity {
  constructor({ id, props }) {
    const xs = props.points.map((p) => p[0]);
    super({ x: xs[0], y: 0, width: xs.at(-1) - xs[0], height: 384 });
    this.id = id;
    this.points = props.points;
    this.on = false;
  }

  update(dt, player) {
    const cx = player.x + player.width / 2;
    const i = this.points.findIndex((p, k) => k > 0 && cx >= this.points[k - 1][0] && cx < p[0]);
    if (i < 0) { this.on = false; return; }
    const [x0, y0] = this.points[i - 1];
    const [x1, y1] = this.points[i];
    const m = (y1 - y0) / (x1 - x0);
    const surface = y0 + m * (cx - x0);
    const depth = player.y + player.height - surface;
    const follow = this.on && depth > -6 && player.vy >= 0;
    if (depth > 14 || (depth < 0 && !follow) || (player.vy < 0 && depth <= 0)) { this.on = false; return; }
    player.y = surface - player.height;
    this.on = true;
    if (player.mode !== "orb") {
      player.vy = 0;
      player.ground = true;
      player.state = Math.abs(player.vx) > 0 ? "run" : "idle";
      return;
    }
    const len = Math.hypot(m, 1);
    const nx = m / len;
    const ny = -1 / len;
    const into = player.vx * nx + player.vy * ny;
    if (into < 0) {
      const bounce = into < -120 ? 1.55 : 1;
      player.vx -= bounce * into * nx;
      player.vy -= bounce * into * ny;
    }
    player.vx += (CONFIG.orb.gravity * m * dt) / (1 + m * m);
    player.vx *= 1 - 0.6 * dt;
    player.ground = true;
    player.resting = Math.abs(m) < 0.05 && Math.hypot(player.vx, player.vy) < 12;
    if (player.resting) player.vx = player.vy = 0;
  }

  render(ctx) {
    const trace = () => { for (const [x, y] of this.points) ctx.lineTo(x, y); };
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(this.x, 384); trace(); ctx.lineTo(this.x + this.width, 384);
    ctx.clip();
    const sprite = Sprites.get("tile_solid");
    const top = Math.min(...this.points.map((p) => p[1]));
    ctx.fillStyle = PALETTE.steelTile;
    ctx.fillRect(this.x, top, this.width, 384 - top);
    if (sprite) for (let x = this.x; x < this.x + this.width; x += 16) for (let y = top - (top % 16); y < 384; y += 16) ctx.drawImage(sprite, x, y);
    ctx.restore();
    ctx.beginPath(); trace();
    ctx.lineWidth = 2; ctx.strokeStyle = PALETTE.cyan; ctx.stroke();
    ctx.lineWidth = 1;
  }
}

