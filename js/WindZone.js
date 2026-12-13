// TLDR Rectangular force field: adds acceleration to the player's velocity while inside.
import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { Entity } from "./Entity.js";
import { orbCenter } from "./geometry.js";

export class WindZone extends Entity {
  // x, y = top-left px. props: widthTiles, heightTiles, fx, fy (accel px/s^2; negative fy = updraft)
  constructor({ id, x, y, props = {} }) {
    const size = CONFIG.physics.tileSize;
    super({ x, y, width: (props.widthTiles ?? 1) * size, height: (props.heightTiles ?? 1) * size, tag: "wind" });
    this.id = id;
    this.fx = props.fx ?? 0;
    this.fy = props.fy ?? 0;
    this.time = 0;
  }

  contains(player) {
    const c = player.mode === "orb" ? orbCenter(player) : { x: player.x + player.width / 2, y: player.y + player.height / 2 };
    return c.x >= this.x && c.x <= this.x + this.width && c.y >= this.y && c.y <= this.y + this.height;
  }

  update(dt, player) {
    this.time += dt;
    if (!this.contains(player)) return;
    player.vx += this.fx * dt;
    player.vy += this.fy * dt;
    if (this.fy < 0) player.vy = Math.max(player.vy, -CONFIG.objects.windMaxRise);
    if (player.mode === "orb") {
      player.resting = false;
      player.restCounter = 0;
    }
  }

  // TLDR Streaks drift along the force direction; position = fract(i*golden + t*speed/length).
  render(ctx) {
    const o = CONFIG.objects;
    const mag = Math.hypot(this.fx, this.fy) || 1;
    const ux = this.fx / mag;
    const uy = this.fy / mag;
    const vertical = Math.abs(uy) >= Math.abs(ux);
    const length = vertical ? this.height : this.width;
    const count = Math.max(2, Math.round(this.width * this.height * o.windStreakDensity));
    ctx.fillStyle = PALETTE.cyanGhost;
    ctx.fillRect(this.x, this.y, this.width, this.height);
    ctx.strokeStyle = PALETTE.ice;
    ctx.globalAlpha = o.windStreakAlpha;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < count; i += 1) {
      const lateral = (i * o.windStreakGolden) % 1;
      let along = (i * o.windStreakGolden * 3 + (this.time * o.windStreakSpeed) / length) % 1;
      if ((vertical ? uy : ux) < 0) along = 1 - along;
      const px = vertical ? this.x + lateral * this.width : this.x + along * this.width;
      const py = vertical ? this.y + along * this.height : this.y + lateral * this.height;
      ctx.moveTo(Math.round(px), Math.round(py));
      ctx.lineTo(Math.round(px - ux * o.windStreakLength), Math.round(py - uy * o.windStreakLength));
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}
