// TLDR Solid door opened by levers or buttons.
import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { Entity } from "./Entity.js";
import { blit, fillBox } from "./draw.js";

export class Door extends Entity {
  constructor({ id, x, y, props = {} }) {
    const size = CONFIG.physics.tileSize;
    const heightTiles = props.heightTiles ?? CONFIG.objects.doorDefaultHeightTiles;
    const widthTiles = props.widthTiles ?? CONFIG.objects.doorDefaultWidthTiles;
    super({ x, y: y - heightTiles * size, width: widthTiles * size, height: heightTiles * size, tag: "door" });
    this.id = id;
    this.type = "Door";
    this.open = props.open ?? false;
  }

  render(ctx) {
    // TLDR Repeat the door art and clip the last piece, instead of stretching it.
    const tile = CONFIG.physics.tileSize;
    const stepX = tile * CONFIG.objects.doorDefaultWidthTiles;
    const stepY = tile * CONFIG.objects.doorDefaultHeightTiles;
    const name = this.open ? "door_open" : "door_closed";
    ctx.save();
    ctx.beginPath();
    ctx.rect(Math.round(this.x), Math.round(this.y), this.width, this.height);
    ctx.clip();
    for (let dy = 0; dy < this.height; dy += stepY) {
      for (let dx = 0; dx < this.width; dx += stepX) {
        if (!blit(ctx, name, this.x + dx, this.y + dy)) fillBox(ctx, this, this.open ? PALETTE.cyanGhost : PALETTE.steelDoor);
      }
    }
    ctx.restore();
  }
}
