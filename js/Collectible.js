// TLDR Data Chip pickup.
import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { Entity } from "./Entity.js";
import { blit, fillBox } from "./draw.js";

export class Collectible extends Entity {
  constructor({ id, x, y }) {
    const r = CONFIG.objects.collectibleRadius;
    super({ x: x - r, y: y - r, width: r * 2, height: r * 2, tag: "collectible" });
    this.id = id;
    this.collected = false;
  }

  update(dt, player, bus) {
    if (this.collected) return;
    const r = CONFIG.objects.collectibleRadius;
    const orb = player.mode === "orb";
    const cx = orb ? player.x + player.radius : player.x + player.width / 2;
    const cy = orb ? player.y + player.radius : player.y + player.height / 2;
    if (Math.hypot(cx - (this.x + r), cy - (this.y + r)) < r + CONFIG.objects.collectiblePickupPad) {
      this.collected = true;
      bus.emit("collectible:collected", { id: this.id });
    }
  }

  render(ctx) {
    if (this.collected) return;
    if (blit(ctx, "collectible", this.x, this.y, { offset: 1 })) return;
    fillBox(ctx, this, PALETTE.cyan);
  }
}
