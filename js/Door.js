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
    const size = { w: this.width, h: this.height };
    if (blit(ctx, this.open ? "door_open" : "door_closed", this.x, this.y, { size })) return;
    fillBox(ctx, this, this.open ? PALETTE.cyanGhost : PALETTE.steelDoor);
  }
}
