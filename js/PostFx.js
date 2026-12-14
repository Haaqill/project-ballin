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
    this.lensDirt(ctx, source, width, height);
    this.chromatic(ctx, source, width, height);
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

  // TLDR Red and blue copies pushed apart, masked so they only show toward the screen edges.
  chromatic(ctx, source, width, height) {
    const c = FX.chromatic;
    if (!c.enabled) return;
    const snap = this.buffer("caSnap", width, height);
    const red = this.buffer("caRed", width, height);
    const blue = this.buffer("caBlue", width, height);
    if (!snap || !red || !blue) return;
    snap.ctx.drawImage(source, 0, 0, width, height);
    const mask = this.edgeMask(ctx, width, height, c.inner);
    for (const [layer, tint] of [[red, "#ff0000"], [blue, "#0000ff"]]) {
      layer.ctx.globalCompositeOperation = "source-over";
      layer.ctx.drawImage(snap.canvas, 0, 0);
      layer.ctx.globalCompositeOperation = "multiply";
      layer.ctx.fillStyle = tint;
      layer.ctx.fillRect(0, 0, width, height);
      layer.ctx.globalCompositeOperation = "destination-in";
      layer.ctx.drawImage(mask, 0, 0);
      layer.ctx.globalCompositeOperation = "source-over";
    }
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = c.alpha;
    ctx.drawImage(red.canvas, -c.offset, 0);
    ctx.drawImage(blue.canvas, c.offset, 0);
    ctx.restore();
  }

  // TLDR Cached alpha mask: clear in the middle, opaque at the corners.
  edgeMask(ctx, width, height, inner) {
    if (this.mask?.inner === inner) return this.mask.canvas;
    const m = buffer(width, height);
    const g = m.ctx.createRadialGradient(width / 2, height / 2, height * inner, width / 2, height / 2, width * 0.62);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,1)");
    m.ctx.fillStyle = g;
    m.ctx.fillRect(0, 0, width, height);
    this.mask = { inner, canvas: m.canvas };
    return m.canvas;
  }

  // TLDR Procedural dirt texture (drawn once): soft smudges, specks, a few hairline scratches.
  dirtTexture(width, height) {
    if (this.dirt) return this.dirt;
    const d = FX.dirt;
    const t = buffer(width, height);
    if (!t) return null;
    let seed = 1337;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    t.ctx.fillStyle = "#000";
    t.ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < d.blobs; i += 1) {
      const x = rnd() * width;
      const y = rnd() * height;
      const r = 6 + rnd() * 26;
      const g = t.ctx.createRadialGradient(x, y, 0, x, y, r);
      const a = 0.25 + rnd() * 0.5;
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      t.ctx.fillStyle = g;
      t.ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < d.specks; i += 1) {
      t.ctx.fillStyle = `rgba(255,255,255,${0.4 + rnd() * 0.6})`;
      const s = 0.6 + rnd() * 1.8;
      t.ctx.fillRect(rnd() * width, rnd() * height, s, s);
    }
    t.ctx.strokeStyle = "rgba(255,255,255,0.45)";
    t.ctx.lineWidth = 0.5;
    for (let i = 0; i < 9; i += 1) {
      const x = rnd() * width;
      const y = rnd() * height;
      t.ctx.beginPath();
      t.ctx.moveTo(x, y);
      t.ctx.quadraticCurveTo(x + (rnd() - 0.5) * 40, y + (rnd() - 0.5) * 40, x + (rnd() - 0.5) * 60, y + (rnd() - 0.5) * 60);
      t.ctx.stroke();
    }
    this.dirt = t.canvas;
    return this.dirt;
  }

  // TLDR Dirt shows only where the picture is bright: bright areas (blurred) x dirt texture, added back on.
  lensDirt(ctx, source, width, height) {
    const d = FX.dirt;
    if (!d.enabled) return;
    const texture = this.dirtTexture(width, height);
    const light = this.buffer("dirtLight", Math.round(width / 8), Math.round(height / 8));
    const out = this.buffer("dirtOut", width, height);
    if (!texture || !light || !out) return;
    light.ctx.filter = "brightness(0.62) contrast(3.5)";
    light.ctx.drawImage(source, 0, 0, light.canvas.width, light.canvas.height);
    light.ctx.filter = "none";
    out.ctx.globalCompositeOperation = "source-over";
    out.ctx.imageSmoothingEnabled = true;
    out.ctx.filter = "blur(7px)";
    out.ctx.drawImage(light.canvas, 0, 0, width, height);
    out.ctx.filter = "none";
    out.ctx.globalCompositeOperation = "multiply";
    out.ctx.drawImage(texture, 0, 0);
    out.ctx.globalCompositeOperation = "source-over";
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = d.alpha;
    ctx.drawImage(out.canvas, 0, 0, width, height);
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
