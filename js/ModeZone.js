// TLDR Area that forces one player mode and blocks switching out of it.
import { CONFIG } from "./settings.js";
import { TEXT } from "./strings.js";
import { Entity } from "./Entity.js";
import { aabbOverlap } from "./geometry.js";

export class ModeZone extends Entity {
  // x, y = top-left px. props: mode "orb"|"biped", widthTiles, heightTiles
  constructor({ id, x, y, props = {} }) {
    const size = CONFIG.physics.tileSize;
    super({ x, y, width: (props.widthTiles ?? 1) * size, height: (props.heightTiles ?? 1) * size, tag: "zone" });
    this.id = id;
    this.mode = props.mode === "orb" ? "orb" : "biped";
  }

  update(dt, player, level) {
    if (!aabbOverlap(player, this)) return;
    if (player.mode !== this.mode) {
      // returning to biped needs a standstill
      if (this.mode === "biped") {
        player.vx = 0;
        player.vy = 0;
      }
      player.zoneMode = null;
      player.transformDelay = 0;
      player.tryTransform(level);
    }
    player.zoneMode = this.mode;
  }

  render(ctx) {
    const style = CONFIG.zones;
    ctx.save();
    ctx.fillStyle = style.colors[this.mode];
    ctx.globalAlpha = style.fillAlpha;
    ctx.fillRect(this.x, this.y, this.width, this.height);
    ctx.globalAlpha = style.textAlpha;
    ctx.font = style.font;
    ctx.textAlign = "center";
    ctx.fillText(TEXT.zone[this.mode], this.x + this.width / 2, this.y + this.height - style.labelLift);
    ctx.restore();
  }
}
