import { CONFIG } from "../../config.js";
import { Entity } from "../Entity.js";
import { Sprites } from "../../render/Sprites.js";

export class Checkpoint extends Entity {
  constructor({ id, x, y, props = {} }) {
    super({
      x,
      y: y - CONFIG.objects.checkpointHeight,
      width: CONFIG.objects.checkpointWidth,
      height: CONFIG.objects.checkpointHeight,
      tag: "checkpoint",
    });
    this.id = id;
    this.active = false;
  }

  update(dt, player, bus) {
    if (this.active) return;
    const hit = (
      player.x < this.x + this.width &&
      player.x + player.width > this.x &&
      player.y < this.y + this.height &&
      player.y + player.height > this.y
    );
    if (hit) {
      this.active = true;
      player.checkpoint = {
        x: this.x,
        y: this.y + this.height,
        mode: player.mode,
        orbX: player.x,
        orbY: player.y,
      };
      bus.emit("checkpoint:activated", { id: this.id, mode: player.mode });
    }
  }

  render(ctx) {
    const sprite = Sprites.get(this.active ? "checkpoint_on" : "checkpoint_off");
    if (sprite) {
      ctx.drawImage(sprite, Math.round(this.x), Math.round(this.y));
      return;
    }
    ctx.fillStyle = this.active ? "#70d68c" : "#d8dfe5";
    ctx.fillRect(this.x, this.y, 3, this.height);
    ctx.fillStyle = this.active ? "#70d68c" : "#ff9d42";
    ctx.fillRect(this.x + 3, this.y, 9, 6);
  }
}
