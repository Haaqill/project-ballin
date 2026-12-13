// TLDR Show/hide animator for one HUD element: fade, slide and pop.
import { REVEAL } from "./uiConfig.js";

export class Reveal {
  constructor() {
    this.value = 0;
    this.hold = 0;
  }

  // keep visible for some seconds after an event
  ping(seconds) {
    this.hold = Math.max(this.hold, seconds);
  }

  update(dt, condition = false) {
    this.hold = Math.max(0, this.hold - dt);
    const target = condition || this.hold > 0 ? 1 : 0;
    this.value += (target - this.value) * Math.min(1, REVEAL.speed * dt);
  }

  // draws around pivot (x, y) with the current animation
  draw(ctx, x, y, paint) {
    if (this.value < 0.02) return;
    const scale = 1 + Math.sin(this.value * Math.PI) * REVEAL.popScale;
    ctx.save();
    ctx.globalAlpha *= this.value;
    ctx.translate(x, y - (1 - this.value) * REVEAL.slide);
    ctx.scale(scale, scale);
    ctx.translate(-x, -y);
    paint();
    ctx.restore();
  }
}
