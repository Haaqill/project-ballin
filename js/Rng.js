import { CONFIG } from "./settings.js";

const UINT32_RANGE = 2 ** 32;

// TLDR Seeded mulberry32 PRNG: deterministic, returns [0,1).
export class Rng {
  constructor(seed = CONFIG.rng.seed) {
    this.seed = seed >>> 0;
  }

  setSeed(seed) {
    this.seed = seed >>> 0;
  }

  next() {
    let t = (this.seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / UINT32_RANGE;
  }

  range(min, max) {
    return min + (this.next() * (max - min));
  }
}
