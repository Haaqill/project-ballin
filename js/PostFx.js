// TLDR Screen-space effects applied to the finished world, before the HUD.
// Each effect is switched on or off in fxConfig.js; a disabled effect allocates nothing.
import { CONFIG } from "./settings.js";
import { FX } from "./fxConfig.js";

function buffer(width, height) {
  if (!globalThis.document) return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext("2d") };
}

export class PostFx {
  constructor() {
    this.buffers = {};
    this.primed = false;
  }

  reset() {
    this.primed = false;
  }

  // TLDR Create a buffer the first time an enabled effect needs it.
  buffer(name, width, height) {
    if (!(name in this.buffers)) this.buffers[name] = buffer(width, height);
    return this.buffers[name];
  }

  apply(ctx, { speed = 0 } = {}) {
    const source = ctx.canvas;
    const { width, height } = CONFIG.display;
    if (!source || !globalThis.document) return;
    this.motionBlur(ctx, source, width, height, speed);
    this.bloom(ctx, source, width, height);
    this.vignette(ctx, width, height);
  }

  motionBlur(ctx, source, width, height, speed) {
    const m = FX.motionBlur;
    if (!m.enabled) return;
    const amount = Math.max(0, Math.min(1, (speed - m.minSpeed) / (m.maxSpeed - m.minSpeed)));
    const previous = this.buffer("previous", width, height);
    if (this.primed && amount > 0) {
      ctx.save();
      ctx.globalAlpha = amount * m.maxAlpha;
      ctx.drawImage(previous.canvas, 0, 0, width, height);
      ctx.restore();
    }
    previous.ctx.drawImage(source, 0, 0, width, height);
    this.primed = true;
  }

  bloom(ctx, source, width, height) {
    const b = FX.bloom;
    if (!b.enabled) return;
    const { canvas, ctx: glow } = this.buffer("glow", Math.round(width * b.scale), Math.round(height * b.scale));
    glow.clearRect(0, 0, canvas.width, canvas.height);
    glow.filter = `${b.threshold} blur(${b.blur}px)`;
    glow.drawImage(source, 0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = b.alpha;
    ctx.drawImage(canvas, 0, 0, width, height);
    ctx.restore();
  }

  vignette(ctx, width, height) {
    const v = FX.vignette;
    if (!v.enabled) return;
    const gradient = ctx.createRadialGradient(width / 2, height / 2, height * v.inner, width / 2, height / 2, width * 0.62);
    gradient.addColorStop(0, "rgba(0,0,0,0)");
    gradient.addColorStop(1, `rgba(0,0,0,${v.alpha})`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }
}
