// TLDR Solid platform that crumbles shortly after being stood on, then returns.
import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { Entity } from "./Entity.js";
import { aabbOverlap } from "./geometry.js";
import { blit } from "./draw.js";

export class CrumblePlatform extends Entity {
  // x, y = top-left px; one tile thick. props: widthTiles, delay (s), respawn (s)
  constructor({ id, x, y, props = {} }) {
    const size = CONFIG.physics.tileSize;
    const o = CONFIG.objects;
    super({ x, y, width: (props.widthTiles ?? o.crumbleDefaultWidthTiles) * size, height: size, tag: "platform" });
    this.id = id;
    this.delay = props.delay ?? o.crumbleDelay;
    this.respawn = props.respawn ?? o.crumbleRespawn;
    this.state = "idle";
    this.timer = 0;
    this.clock = 0;
  }

  // TLDR Read by Level.getTile: solid unless fallen.
  isSolid() {
    return this.state !== "gone";
  }

  isStoodOn(player) {
    const feet = player.y + player.height;
    return (
      player.x + player.width > this.x &&
      player.x < this.x + this.width &&
      Math.abs(feet - this.y) <= CONFIG.objects.crumbleStandTolerance &&
      player.vy >= 0
    );
  }

  update(dt, player, bus) {
    this.clock += dt;
    if (this.state === "idle") {
      if (!this.isStoodOn(player)) return;
      this.state = "crumbling";
      this.timer = this.delay;
      bus.emit("crumble:started", { id: this.id });
    } else if (this.state === "crumbling") {
      this.timer -= dt;
      if (this.timer > 0) return;
      this.state = "gone";
      this.timer = this.respawn;
      bus.emit("crumble:fell", { id: this.id, at: { x: this.x + this.width / 2, y: this.y + this.height / 2 } });
    } else {
      this.timer -= dt;
      if (this.timer <= 0 && !aabbOverlap(player, this)) this.state = "idle";
    }
  }

  render(ctx) {
    const size = CONFIG.physics.tileSize;
    if (this.state === "gone") {
      ctx.fillStyle = PALETTE.steelGhost;
      ctx.fillRect(this.x, this.y, this.width, this.height);
      return;
    }
    const o = CONFIG.objects;
    const shake = this.state === "crumbling" ? Math.sin(this.clock * o.crumbleShakeRate) * o.crumbleShake : 0;
    for (let x = 0; x < this.width; x += size) {
      if (!blit(ctx, "crumble_tile", this.x + x + shake, this.y, { frame: this.state === "crumbling" ? 1 : 0 })) {
        ctx.fillStyle = PALETTE.woodFallback;
        ctx.fillRect(this.x + x + shake, this.y, size, size);
      }
    }
  }
}
