// TLDR Field that shuts the Orb down: no momentum, no sling. Forces the Biped route.
import { CONFIG } from "./settings.js";
import { Entity } from "./Entity.js";
import { aabbOverlap } from "./geometry.js";

export class Jammer extends Entity {
  constructor({ id, x, y, props = {} }) {
    const size = CONFIG.physics.tileSize;
    super({ x, y, width: (props.widthTiles ?? 1) * size, height: (props.heightTiles ?? 1) * size, tag: "jammer" });
    this.id = id;
  }

  update(dt, player) {
    if (player.mode !== "orb" || !aabbOverlap(player, this)) return;
    player.cancelAim();
    player.charges = 0;
    player.vx = 0;
    player.vy = Math.max(0, player.vy);
  }

  render(ctx) {
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = "#c850ff";
    ctx.fillRect(this.x, this.y, this.width, this.height);
    ctx.globalAlpha = 0.8;
    ctx.font = "8px monospace";
    ctx.textAlign = "center";
    ctx.fillText("NO ORB", this.x + this.width / 2, this.y + 10);
    ctx.restore();
  }
}
