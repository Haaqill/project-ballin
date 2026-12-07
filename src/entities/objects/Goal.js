import { CONFIG } from "../../config.js";
import { Entity } from "../Entity.js";

export class Goal extends Entity {
  constructor({ id, x, y, props = {} }) {
    super({
      x,
      y: y - CONFIG.objects.goalHeight,
      width: CONFIG.objects.goalWidth,
      height: CONFIG.objects.goalHeight,
      tag: "goal",
    });
    this.id = id;
    this.reached = false;
  }

  update(dt, player, bus) {
    if (this.reached) return;
    const hit = (
      player.x < this.x + this.width &&
      player.x + player.width > this.x &&
      player.y < this.y + this.height &&
      player.y + player.height > this.y
    );
    if (hit) {
      this.reached = true;
      bus.emit("goal:reached", { id: this.id });
    }
  }

  render(ctx) {
    ctx.fillStyle = this.reached ? "#70d68c" : "#ff9d42";
    ctx.fillRect(this.x + 2, this.y, 3, this.height);
    ctx.fillRect(this.x + 5, this.y + 4, 10, 8);
  }
}
