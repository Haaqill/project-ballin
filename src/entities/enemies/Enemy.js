import { Entity } from "../Entity.js";

export class Enemy extends Entity {
  constructor({ x, y, width, height, type = "Enemy", props = {} }) {
    super({ x, y, width, height, tag: "enemy" });
    this.type = type;
    this.props = props;
    this.dead = false;
  }

  overlapsPlayer(player) {
    if (this.dead) return false;
    if (player.mode === "orb") {
      const cx = player.x + player.radius;
      const cy = player.y + player.radius;
      const closestX = Math.max(this.x, Math.min(cx, this.x + this.width));
      const closestY = Math.max(this.y, Math.min(cy, this.y + this.height));
      const dx = cx - closestX;
      const dy = cy - closestY;
      return dx * dx + dy * dy <= player.radius * player.radius;
    }
    return (
      player.x < this.x + this.width &&
      player.x + player.width > this.x &&
      player.y < this.y + this.height &&
      player.y + player.height > this.y
    );
  }

  defeat(bus, player) {
    if (this.dead) return;
    this.dead = true;
    if (player?.mode === "orb") {
      player.combo = (player.combo ?? 0) + 1;
    }
    bus.emit("enemy:defeated", { type: this.type, enemy: this });
  }

  update() {}

  render(ctx) {
    ctx.fillStyle = this.dead ? "#70866f" : "#d85a52";
    ctx.fillRect(this.x, this.y, this.width, this.height);
  }
}
