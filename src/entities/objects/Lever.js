import { CONFIG } from "../../config.js";
import { Entity } from "../Entity.js";
import { Sprites } from "../../render/Sprites.js";

export class Lever extends Entity {
  constructor({ id, x, y, props = {} }) {
    super({
      x,
      y: y - CONFIG.objects.leverHeight,
      width: CONFIG.objects.leverWidth,
      height: CONFIG.objects.leverHeight,
      tag: "lever",
    });
    this.id = id;
    this.target = props.target;
    this.active = false;
  }

  interact(player, bus, level) {
    if (player.mode !== "biped") return false;
    this.active = !this.active;
    bus.emit("lever:changed", { id: this.id, target: this.target, active: this.active });
    const door = level.dynamicEntities.find((entity) => entity.id === this.target && entity.type === "Door");
    if (door) door.open = this.active;
    return true;
  }

  render(ctx) {
    const sprite = Sprites.get(this.active ? "lever_on" : "lever_off");
    if (sprite) {
      ctx.drawImage(sprite, Math.round(this.x), Math.round(this.y));
      return;
    }
    ctx.fillStyle = "#d8dfe5";
    ctx.fillRect(this.x, this.y + this.height - 3, this.width, 3);
    ctx.strokeStyle = this.active ? "#70d68c" : "#ff9d42";
    ctx.beginPath();
    ctx.moveTo(this.x + this.width / 2, this.y + this.height);
    ctx.lineTo(this.x + this.width / 2 + (this.active ? 5 : -5), this.y);
    ctx.stroke();
  }
}
