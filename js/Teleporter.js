// TLDR Paired portal: stepping in moves the player to the partner (props.target), velocity kept.
import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { Entity } from "./Entity.js";
import { aabbOverlap } from "./geometry.js";
import { blit, fillBox } from "./draw.js";

export class Teleporter extends Entity {
  // y = floor, x = left edge. props.target = id of the partner Teleporter (validated by Level)
  constructor({ id, x, y, props = {} }) {
    const o = CONFIG.objects;
    super({ x, y: y - o.teleporterHeight, width: o.teleporterWidth, height: o.teleporterHeight, tag: "teleporter" });
    this.id = id;
    this.target = props.target;
    this.armed = true;
    this.clock = 0;
  }

  // TLDR Re-arms only after the player leaves, so arrival never bounces straight back.
  update(dt, player, bus, level) {
    this.clock += dt;
    if (!aabbOverlap(player, this)) {
      this.armed = true;
      return;
    }
    const exit = this.armed ? level.findById(this.target) : null;
    if (!exit || exit === this) return;
    player.x = exit.x + (exit.width - player.width) / 2;
    player.y = exit.y + exit.height - player.height;
    player.prevX = player.x;
    player.prevY = player.y;
    player.resting = false;
    player.restCounter = 0;
    this.armed = false;
    exit.armed = false;
    bus.emit("teleport:used", { id: this.id, target: this.target });
  }

  render(ctx) {
    const frame = Math.floor(this.clock * CONFIG.objects.teleporterFrameRate) % 2;
    if (blit(ctx, "teleporter", this.x, this.y, { frame })) return;
    fillBox(ctx, this, PALETTE.portal);
  }
}
