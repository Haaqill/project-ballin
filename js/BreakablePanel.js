import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { Entity } from "./Entity.js";
import { circleHitsRect, orbCenter } from "./geometry.js";
import { blit, fillBox } from "./draw.js";

export class BreakablePanel extends Entity {
  constructor({ id, x, y }) {
    super({
      x,
      y: y - CONFIG.objects.breakableHeight,
      width: CONFIG.objects.breakableWidth,
      height: CONFIG.objects.breakableHeight,
      tag: "breakable-panel",
    });
    this.id = id;
    this.type = "BreakablePanel";
    this.broken = false;
  }

  update(dt, player, bus) {
    if (this.broken || player.mode !== "orb") return;
    // Solid panel already bounced the Orb (slower, nudged away), so judge by the pre-bounce
    // speed and accept contact within breakContactMargin.
    const speed = Math.max(Math.hypot(player.vx, player.vy), player.lastImpactSpeed ?? 0);
    if (speed < CONFIG.orb.attackSpeedThreshold) return;
    const c = orbCenter(player);
    if (circleHitsRect(c.x, c.y, player.radius + CONFIG.objects.breakContactMargin, this)) {
      this.broken = true;
      bus.emit("panel:broken", { id: this.id });
    }
  }

  render(ctx) {
    if (this.broken) return;
    if (blit(ctx, "breakable_panel", this.x, this.y)) return;
    fillBox(ctx, this, PALETTE.steelPanel);
  }
}
