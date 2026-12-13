// TLDR Time scale and hit-stop.
import { CONFIG } from "./settings.js";

export class Time {
  constructor() {
    this.timeScale = CONFIG.time.defaultTimeScale;
    this.hitStopRemaining = 0;
  }

  setTimeScale(value) {
    this.timeScale = Math.max(0, value);
  }

  triggerHitStop(duration) {
    this.hitStopRemaining = Math.max(this.hitStopRemaining, duration);
  }

  step(dt) {
    if (this.hitStopRemaining > 0) {
      this.hitStopRemaining = Math.max(0, this.hitStopRemaining - dt);
      return 0;
    }
    return dt * this.timeScale;
  }

  reset() {
    this.timeScale = CONFIG.time.defaultTimeScale;
    this.hitStopRemaining = 0;
  }
}
