// TLDR Spinning saw sliding along a rail; kills Biped and Orb, cannot be defeated.
import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { Entity } from "./Entity.js";
import { Sprites } from "./Sprites.js";
import { circleHitsPlayer } from "./geometry.js";

export class SawBlade extends Entity {
  // x, y = rail start (center). props: axis "x"|"y", range (tiles), speed (px/s), phase (0..1 of cycle), radius
  constructor({ id, x, y, props = {} }) {
    const o = CONFIG.objects;
    const r = props.radius ?? o.sawRadius;
    super({ x: x - r, y: y - r, width: r * 2, height: r * 2, tag: "hazard" });
    this.id = id;
    this.radius = r;
    this.originX = x;
    this.originY = y;
    this.axis = props.axis === "x" ? "x" : "y";
    this.range = (props.range ?? o.sawDefaultRangeTiles) * CONFIG.physics.tileSize;
    this.speed = props.speed ?? o.sawSpeed;
    this.phase = props.phase ?? 0;
    this.time = 0;
    this.angle = 0;
    this.cx = x;
    this.cy = y;
    this.place();
  }

  // TLDR Triangle wave along the rail: 0 -> range -> 0.
  place() {
    const cycle = this.range * 2;
    const p = (this.time * this.speed + this.phase * cycle) % cycle;
    const offset = p < this.range ? p : cycle - p;
    this.cx = this.originX + (this.axis === "x" ? offset : 0);
    this.cy = this.originY + (this.axis === "y" ? offset : 0);
    this.x = this.cx - this.radius;
    this.y = this.cy - this.radius;
  }

  update(dt, player, bus) {
    this.time += dt;
    this.angle += CONFIG.objects.sawSpin * dt;
    this.place();
    this.touch(player, bus);
  }

  // TLDR Contact test alone, so the scene can also run it at in-between player positions.
  touch(player, bus) {
    if (circleHitsPlayer(this.cx, this.cy, this.radius * CONFIG.objects.sawHitScale, player)) {
      bus.emit("player:died", { cause: "hazard", respawned: false, hazard: "saw" });
    }
  }

  render(ctx) {
    ctx.strokeStyle = PALETTE.steelMid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(this.originX, this.originY);
    ctx.lineTo(this.originX + (this.axis === "x" ? this.range : 0), this.originY + (this.axis === "y" ? this.range : 0));
    ctx.stroke();
    const sprite = Sprites.get("saw");
    ctx.save();
    ctx.translate(Math.round(this.cx), Math.round(this.cy));
    ctx.rotate(this.angle);
    if (sprite) ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
    else {
      ctx.fillStyle = PALETTE.laser;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
