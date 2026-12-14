// TLDR Timed laser hazard.
import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { Entity } from "./Entity.js";
import { aabbOverlap } from "./geometry.js";

export class LaserGrid extends Entity {
  constructor({ id, x, y, props = {} }) {
    const size = CONFIG.physics.tileSize;
    super({
      x,
      y,
      width: (props.widthTiles ?? 1) * size,
      height: (props.heightTiles ?? 1) * size,
      tag: "laser",
    });
    this.id = id;
    this.onTime = props.onTime ?? CONFIG.objects.laserDefaultOnTime;
    this.offTime = props.offTime ?? CONFIG.objects.laserDefaultOffTime;
    this.timer = 0;
    this.active = props.active ?? true;
  }

  update(dt, player, bus) {
    this.timer += dt;
    this.active = (this.timer % (this.onTime + this.offTime)) < this.onTime;
    this.touch(player, bus);
  }

  // TLDR Contact test alone, so the scene can also run it at in-between player positions.
  touch(player, bus) {
    if (this.active && aabbOverlap(player, this)) {
      bus.emit("player:died", { cause: "hazard", respawned: false, hazard: "laser" });
    }
  }

  // TLDR Beam follows the long side; a faint line shows where it will fire.
  render(ctx) {
    const t = CONFIG.objects.laserBeamThickness;
    ctx.save();
    ctx.globalAlpha = this.active ? 1 : 0.2;
    ctx.fillStyle = PALETTE.laser;
    if (this.height > this.width) ctx.fillRect(this.x + this.width / 2 - t / 2, this.y, t, this.height);
    else ctx.fillRect(this.x, this.y + this.height / 2 - t / 2, this.width, t);
    ctx.restore();
  }
}
