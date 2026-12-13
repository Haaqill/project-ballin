// TLDR Spring pad: launches Biped upward and bounces a falling Orb.
import { CONFIG } from "./settings.js";
import { PALETTE } from "./palette.js";
import { Entity } from "./Entity.js";
import { aabbOverlap, circleHitsRect, orbCenter } from "./geometry.js";
import { blit, fillBox } from "./draw.js";

export class JumpPad extends Entity {
  // y = floor, x = left edge. props: power (launch multiplier, default 1)
  constructor({ id, x, y, props = {} }) {
    const o = CONFIG.objects;
    super({ x, y: y - o.jumpPadHeight, width: o.jumpPadWidth, height: o.jumpPadHeight, tag: "pad" });
    this.id = id;
    this.power = props.power ?? 1;
    this.cooldown = 0;
    this.squash = 0;
  }

  touches(player) {
    if (player.mode === "orb") {
      const c = orbCenter(player);
      return circleHitsRect(c.x, c.y, player.radius, this);
    }
    return aabbOverlap(player, this);
  }

  launch(player) {
    const o = CONFIG.objects;
    if (player.mode === "orb") {
      player.vy = -o.jumpPadOrbSpeed * this.power;
      player.resting = false;
      player.restCounter = 0;
    } else {
      player.vy = -o.jumpPadSpeed * this.power;
      player.ground = false;
      player.coyote = 0;
      player.jumpBuffer = 0;
    }
  }

  update(dt, player, bus) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.squash = Math.max(0, this.squash - dt);
    if (this.cooldown > 0 || player.vy < 0 || !this.touches(player)) return;
    this.launch(player);
    this.cooldown = CONFIG.objects.jumpPadCooldown;
    this.squash = CONFIG.objects.jumpPadSquashTime;
    bus.emit("pad:bounced", { id: this.id });
  }

  render(ctx) {
    if (blit(ctx, "jump_pad", this.x, this.y, { frame: this.squash > 0 ? 1 : 0 })) return;
    fillBox(ctx, this, PALETTE.neon);
  }
}
