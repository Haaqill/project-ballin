import { CONFIG } from "../../config.js";
import { Entity } from "../Entity.js";

export class LaserGrid extends Entity {
  constructor({ id, x, y, props = {} }) {
    super({
      x,
      y,
      width: (props.widthTiles ?? 1) * CONFIG.physics.tileSize,
      height: (props.heightTiles ?? 1) * CONFIG.physics.tileSize,
      tag: "laser",
    });
    this.id = id;
    this.onTime = props.onTime ?? 1;
    this.offTime = props.offTime ?? 1;
    this.timer = 0;
    this.active = props.active ?? true;
  }

  update(dt, player, bus) {
    this.timer += dt;
    const cycle = this.onTime + this.offTime;
    this.active = (this.timer % cycle) < this.onTime;
    if (!this.active) return;
    const hit = (
      player.x < this.x + this.width &&
      player.x + player.width > this.x &&
      player.y < this.y + this.height &&
      player.y + player.height > this.y
    );
    if (hit) bus.emit("player:died", { cause: "hazard", respawned: false, hazard: "laser" });
  }

  render(ctx) {
    if (!this.active) return;
    ctx.fillStyle = "#ff6b6b";
    ctx.fillRect(this.x, this.y + this.height / 2 - 1, this.width, 2);
  }
}
