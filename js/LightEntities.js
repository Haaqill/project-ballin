// TLDR Light gimmick: DarkZone marks an unlit area, Lamp stays on once touched.
import { CONFIG } from "./settings.js";
import { Entity } from "./Entity.js";
import { aabbOverlap } from "./geometry.js";

export class DarkZone extends Entity {
  // x, y = top-left px. props: widthTiles, heightTiles
  constructor({ id, x, y, props = {} }) {
    const size = CONFIG.physics.tileSize;
    super({ x, y, width: (props.widthTiles ?? 1) * size, height: (props.heightTiles ?? 1) * size, tag: "zone" });
    this.id = id;
  }
}

export class Lamp extends Entity {
  // x = left, y = floor
  constructor({ id, x, y }) {
    super({ x, y: y - 24, width: 10, height: 24, tag: "lamp" });
    this.id = id;
    this.lit = false;
  }

  update(dt, player) {
    if (aabbOverlap(player, this)) this.lit = true;
  }

  render(ctx) {
    ctx.fillStyle = "#5a6072";
    ctx.fillRect(this.x + 4, this.y + 6, 2, this.height - 6);
    ctx.fillStyle = this.lit ? "#ffe9a0" : "#39415a";
    ctx.fillRect(this.x + 1, this.y, 8, 7);
  }
}
