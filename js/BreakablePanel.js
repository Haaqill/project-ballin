// TLDR Panel the fast Orb can smash.
import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { Entity } from "./Entity.js";
import { circleHitsRect, orbCenter } from "./geometry.js";
import { blit, fillBox } from "./draw.js";

export class BreakablePanel extends Entity {
  constructor({ id, x, y, props = {} }) {
    const height = (props.heightTiles ?? 1) * CONFIG.objects.breakableHeight;
    super({
      x,
      y: y - height,
      width: CONFIG.objects.breakableWidth,
      height,
      tag: "breakable-panel",
    });
    this.id = id;
    this.type = "BreakablePanel";
    this.broken = false;
  }

  update(dt, player, bus) {
    if (this.broken || player.mode !== "orb") return;
    // TLDR Judge by pre-bounce speed, since the solid panel already slowed the Orb.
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
    // TLDR Repeat the one-tile sprite down tall panels instead of stretching it.
    const step = CONFIG.objects.breakableHeight;
    for (let dy = 0; dy < this.height; dy += step) {
      if (blit(ctx, "breakable_panel", this.x, this.y + dy)) continue;
      fillBox(ctx, this, PALETTE.steelPanel);
      return;
    }
  }
}
