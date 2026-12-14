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
    this.dynamic = true;
    this.lookX = 0;
    this.lookY = 0;
    this.dip = 0;
    this.facing = 1;
    this.zoom = 1;
    this.punchZ = 0;
    this.trauma = 0;
    this.roll = 0;
    this.deathRoll = 0;
  }

  // TLDR Cinematic follow: velocity look-ahead, look down when falling, a soft pull toward the goal,
  // a dead zone so small moves do not jitter the view, and a small dip when landing.
  // dynamic=false falls back to the plain rigid follow.
  follow(target, dt, goal = null) {
    const c = CONFIG.camera;
    const vx = target.vx ?? 0;
    const vy = target.vy ?? 0;
    const cx = target.x + (target.width ?? 0) / 2;
    const cy = target.y + (target.height ?? 0) / 2;
    if (!this.dynamic) {
      this.zoom = 1;
      const lookAhead = Math.max(-c.lookAheadMax, Math.min(c.lookAheadMax, vx * c.lookAheadSpeed));
      const smoothing = 1 - Math.exp(-c.followSpeed * dt);
      this.x += (target.x - this.width / 2 + lookAhead - this.x) * smoothing;
      this.y += (target.y - this.height / 2 - this.y) * smoothing;
      return;
    }
    // Limbo-style framing: the camera always leads the way the character faces (even when standing),
    // so the player sits behind centre and sees what is coming. It turns slowly, never snaps.
    if (Math.abs(vx) > 20) this.facing = Math.sign(vx);
    const wantX = this.facing * (c.leadBase + Math.min(c.leadSpeed, Math.abs(vx) * 0.25));
    this.lookX += (wantX - this.lookX) * (1 - Math.exp(-c.lookEase * dt));
    // Falling shows what is below, rising shows what is above.
    const wantY = vy > c.fallLookStart ? Math.min(c.fallLookMax, (vy - c.fallLookStart) * 0.12) : vy < -c.riseLookStart ? Math.max(-c.riseLookMax, (vy + c.riseLookStart) * 0.08) : 0;
    this.lookY += (wantY - this.lookY) * (1 - Math.exp(-c.lookEase * dt));
    // Gentle pull toward the goal: the player always sees a little of where they are heading.
    let pullX = 0;
    let pullY = 0;
    if (goal) {
      pullX = Math.max(-c.goalPullMax, Math.min(c.goalPullMax, (goal.x - cx) * c.goalPull));
      pullY = Math.max(-c.goalPullMax * 0.6, Math.min(c.goalPullMax * 0.6, (goal.y - cy) * c.goalPull));
    }
    const desiredX = cx - this.width / 2 + this.lookX + pullX;
    const desiredY = cy - this.height / 2 + this.lookY + pullY - this.dip;
    // Dead zone: ignore movement inside a small box around the current view centre.
    const dz = (err, zone) => (Math.abs(err) <= zone ? 0 : err - Math.sign(err) * zone);
    const errX = dz(desiredX - this.x, c.deadZoneX);
    const errY = dz(desiredY - this.y, c.deadZoneY);
    // Faster movement tightens the follow so the player never drifts off screen.
    const speed = Math.hypot(vx, vy);
    const follow = c.dynFollow + Math.min(c.speedBoost, speed / 110);
    const kx = 1 - Math.exp(-follow * dt);
    const ky = 1 - Math.exp(-(vy > c.fallLookStart ? follow * 1.5 : follow * 0.75) * dt);
    this.x += errX * kx;
    this.y += errY * ky;
    this.dip *= Math.exp(-9 * dt);
    // FOV: close and intimate when slow or still, widening as speed rises; falling opens it fully.
    const t = Math.min(1, speed / c.zoomSpeed);
    const open = Math.max(t * t * (3 - 2 * t), vy > c.fallLookStart ? Math.min(1, (vy - c.fallLookStart) / 260) : 0);
    const targetZoom = 1 + c.zoomRest * (1 - open) + this.punchZ;
    this.zoom += (targetZoom - this.zoom) * (1 - Math.exp(-c.zoomEase * dt));
    this.zoom = Math.max(1, Math.min(c.zoomMax, this.zoom));
  }

  // TLDR Small downward dip (px) that settles back, used on hard landings.
  kick(amount) {
    if (this.dynamic) this.dip = -amount;
  }

  shake(duration = CONFIG.camera.shakeDuration, magnitude = CONFIG.camera.shakeMagnitude) {
    this.shakeRemaining = Math.max(this.shakeRemaining, duration);
    this.magnitude = magnitude;
    this.addTrauma(0.3);
  }

  // TLDR Trauma 0..1: shake strength grows with its square, so small hits are subtle and big ones violent.
  addTrauma(amount) {
    if (this.dynamic) this.trauma = Math.min(1, this.trauma + amount);
  }

  // TLDR Quick zoom pop that settles back (positive = zoom in, negative = pull out).
  punch(amount) {
    if (this.dynamic) this.punchZ = Math.max(-0.08, Math.min(0.14, this.punchZ + amount));
  }

  update(dt, rng) {
    if (this.shakeRemaining > 0) {
      this.shakeRemaining = Math.max(0, this.shakeRemaining - dt);
    }
    const c = CONFIG.camera;
    this.trauma = Math.max(0, this.trauma - c.traumaDecay * dt);
    this.punchZ *= Math.exp(-c.punchDecay * dt);
    if (Math.abs(this.punchZ) < 0.0005) this.punchZ = 0;
    this.roll = (this.dynamic && rng ? (rng.next() * 2 - 1) * this.trauma * this.trauma * c.maxRoll : 0) + (this.deathRoll ?? 0);
  }

  // TLDR Apply zoom and roll about the screen centre. Use for everything that lives in the world.
  applyView(ctx) {
    if (this.zoom === 1 && this.roll === 0) return;
    ctx.translate(this.width / 2, this.height / 2);
    if (this.roll) ctx.rotate(this.roll);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.width / 2, -this.height / 2);
  }

  // TLDR World point -> screen point under the current zoom (for HUD bubbles that follow the player).
  toScreen(wx, wy) {
    return {
      x: (wx - this.x - this.width / 2) * this.zoom + this.width / 2,
      y: (wy - this.y - this.height / 2) * this.zoom + this.height / 2,
    };
  }

  getOffset(rng) {
    const shaking = this.shakeRemaining > 0;
    const trauma2 = this.trauma * this.trauma;
    if (!shaking && trauma2 <= 0) return { x: 0, y: 0 };
    const magnitude = (shaking ? (this.magnitude ?? CONFIG.camera.shakeMagnitude) : 0) + trauma2 * CONFIG.camera.maxShake;
    return {
      x: (rng.next() * 2 - 1) * magnitude,
      y: (rng.next() * 2 - 1) * magnitude,
    };
  }
}
