// TLDR Lazy sprite cache; pixel art lives in spriteDefs.js.
import { SPRITE_DEFS } from "./spriteDefs.js";

function createCanvas(width, height) {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(width, height);
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  return null;
}

// Frames pre-baked at init (run cycle); everything else builds on first use.
const WARM_FRAMES = Object.freeze({ biped_run: 4 });

class SpriteCache {
  constructor() {
    this.cache = new Map();
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    this.initialized = true;
    for (const name of Object.keys(SPRITE_DEFS)) {
      for (let frame = 0; frame < (WARM_FRAMES[name] ?? 1); frame += 1) this.get(name, frame);
    }
  }

  get(name, frame = 0) {
    const key = `${name}:${frame}`;
    if (!this.cache.has(key)) this.cache.set(key, this.build(name, frame));
    return this.cache.get(key);
  }

  build(name, frame = 0) {
    const def = SPRITE_DEFS[name];
    if (!def) return null;
    const [w, h] = def.size();
    const canvas = createCanvas(w, h);
    if (!canvas) return null;
    def.paint(canvas.getContext("2d"), w, h, frame);
    return canvas;
  }
}

export const Sprites = new SpriteCache();
