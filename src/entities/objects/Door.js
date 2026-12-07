import { CONFIG } from "../../config.js";
import { Entity } from "../Entity.js";
import { Sprites } from "../../render/Sprites.js";

export class Door extends Entity {
  constructor({ id, x, y, props = {} }) {
    super({
      x,
      y: y - (props.heightTiles ?? 2) * CONFIG.physics.tileSize,
      width: (props.widthTiles ?? 1) * CONFIG.physics.tileSize,
      height: (props.heightTiles ?? 2) * CONFIG.physics.tileSize,
      tag: "door",
    });
    this.id = id;
    this.type = "Door";
    this.open = props.open ?? false;
  }

  render(ctx) {
    const sprite = Sprites.get(this.open ? "door_open" : "door_closed");
    if (sprite) {
      ctx.drawImage(sprite, Math.round(this.x), Math.round(this.y), this.width, this.height);
      return;
    }
    if (this.open) {
      ctx.fillStyle = "rgba(112, 182, 210, 0.25)";
    } else {
      ctx.fillStyle = "#647985";
    }
    ctx.fillRect(this.x, this.y, this.width, this.height);
  }
}
