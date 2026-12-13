// TLDR Follow camera with level clamping and shake.
import { CONFIG } from "./settings.js";

export class Camera {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.x = 0;
    this.y = 0;
    this.shakeRemaining = 0;
    this.magnitude = CONFIG.camera.shakeMagnitude;
  }

  follow(target, dt) {
    const lookAhead = Math.max(
      -CONFIG.camera.lookAheadMax,
      Math.min(CONFIG.camera.lookAheadMax, (target.vx ?? 0) * CONFIG.camera.lookAheadSpeed),
    );
    const targetX = target.x - this.width / 2 + lookAhead;
    const targetY = target.y - this.height / 2;
    const smoothing = 1 - Math.exp(-CONFIG.camera.followSpeed * dt);
    this.x += (targetX - this.x) * smoothing;
    this.y += (targetY - this.y) * smoothing;
  }

  shake(duration = CONFIG.camera.shakeDuration, magnitude = CONFIG.camera.shakeMagnitude) {
    this.shakeRemaining = Math.max(this.shakeRemaining, duration);
    this.magnitude = magnitude;
  }

  update(dt, rng) {
    if (this.shakeRemaining > 0) {
      this.shakeRemaining = Math.max(0, this.shakeRemaining - dt);
    }
  }

  getOffset(rng) {
    if (this.shakeRemaining <= 0) {
      return { x: 0, y: 0 };
    }
    const magnitude = this.magnitude ?? CONFIG.camera.shakeMagnitude;
    return {
      x: (rng.next() * 2 - 1) * magnitude,
      y: (rng.next() * 2 - 1) * magnitude,
    };
  }
}
